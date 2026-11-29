import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/connection.js';
import { ctx, HttpError, requireAuth } from '../http/context.js';
import { asyncHandler, parseListQuery, validate } from '../http/helpers.js';
import { can } from '../permissions/service.js';
import { TEMPLATES } from '../../../shared/roles.js';
import { WILAYAS } from '../data/reference.js';

const router = Router();
router.use(requireAuth);

// --- Reference data for form selects ---------------------------------------
router.get(
  '/lookups',
  asyncHandler(async (req, res) => {
    ctx(req);
    res.json({
      departments: await all(`SELECT id, code, name_fr, name_ar FROM departments WHERE archived_at IS NULL ORDER BY code`),
      employees: await all(`SELECT id, reference, (first_name || ' ' || last_name) AS name, job_title, department_id FROM employees WHERE archived_at IS NULL AND status = 'actif' ORDER BY last_name`),
      productCategories: await all(`SELECT id, name_fr, name_ar FROM product_categories ORDER BY name_fr`),
      cashRegisters: await all(`SELECT id, reference, label FROM cash_registers WHERE archived_at IS NULL`),
      bankAccounts: await all(`SELECT id, reference, label FROM bank_accounts WHERE archived_at IS NULL`),
      templates: TEMPLATES.map((t) => ({ id: t.id, labelFr: t.labelFr, labelAr: t.labelAr, descriptionFr: t.descriptionFr })),
      wilayas: WILAYAS,
    });
  }),
);

// --- Farmer dossier (consolidated detail) ----------------------------------
router.get(
  '/farmer-dossier/:id',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'farmers.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const id = Number(req.params.id);
    const farmer = await get<Record<string, unknown>>(`SELECT * FROM farmers WHERE id = ?`, [id]);
    if (!farmer) throw new HttpError(404, 'not_found', 'Introuvable');

    // Record scope: a worker limited to assigned records can only open his own.
    if (c.user.accountType !== 'ADMIN') {
      const scope = c.perms.get('farmers.view')?.scope ?? 'none';
      if (scope === 'assigned' && farmer.responsible_id !== c.employeeId) throw new HttpError(404, 'not_found', 'Introuvable');
      if (scope === 'department' && farmer.department_id !== c.departmentId) throw new HttpError(404, 'not_found', 'Introuvable');
      if (scope === 'none') throw new HttpError(404, 'not_found', 'Introuvable');
    }
    // Redact protected identity unless permitted.
    if (!can(c.user.accountType, c.perms, 'farmers.identity.view')) farmer.national_id = null;

    res.json({
      farmer,
      farms: await all(`SELECT id, reference, name, wilaya, total_area_m2, water_source FROM farms WHERE farmer_id = ? AND archived_at IS NULL`, [id]),
      contracts: await all(`SELECT id, reference, title, contract_type, status, value_minor, start_date, end_date FROM contracts WHERE farmer_id = ? ORDER BY created_at DESC`, [id]),
      projects: await all(`SELECT id, reference, title, status, progress, planned_end FROM projects WHERE farmer_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [id]),
      visits: await all(`SELECT id, reference, purpose, status, scheduled_at FROM field_visits WHERE farmer_id = ? ORDER BY scheduled_at DESC LIMIT 20`, [id]),
      offers: await all(`SELECT id, reference, label, quantity, unit, proposed_price_minor, status FROM farmer_offers WHERE farmer_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [id]),
      production: await all(`SELECT id, reference, crop_type, expected_yield_kg, actual_yield_kg, status FROM production_cycles WHERE farmer_id = ? ORDER BY created_at DESC LIMIT 20`, [id]),
    });
  }),
);

// --- Audit log --------------------------------------------------------------
router.get(
  '/audit',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'audit.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const lq = parseListQuery(req);
    const where: string[] = [];
    const params: unknown[] = [];
    if (lq.q) {
      where.push('(action LIKE ? OR module LIKE ? OR summary LIKE ? OR actor_name LIKE ?)');
      params.push(`%${lq.q}%`, `%${lq.q}%`, `%${lq.q}%`, `%${lq.q}%`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = await all(`SELECT * FROM audit_log ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`, [...params, lq.pageSize, (lq.page - 1) * lq.pageSize]);
    const total = (await get<{ n: number }>(`SELECT COUNT(*) AS n FROM audit_log ${whereSql}`, params))?.n ?? 0;
    res.json({ rows, total, page: lq.page, pageSize: lq.pageSize });
  }),
);

// --- Notifications ----------------------------------------------------------
router.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    const rows = await all(`SELECT * FROM notifications WHERE user_id = ? OR user_id IS NULL ORDER BY created_at DESC LIMIT 100`, [c.user.id]);
    res.json({ rows });
  }),
);
router.post(
  '/notifications/:id/read',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    await run(`UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id = ? OR user_id IS NULL)`, [Number(req.params.id), c.user.id]);
    res.json({ ok: true });
  }),
);
router.post(
  '/notifications/read-all',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    await run(`UPDATE notifications SET is_read = 1 WHERE user_id = ? OR user_id IS NULL`, [c.user.id]);
    res.json({ ok: true });
  }),
);

// --- Company settings -------------------------------------------------------
router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'settings.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    res.json((await get(`SELECT * FROM company_settings WHERE id = 1`)) ?? {});
  }),
);
router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'settings.update')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const body = validate(
      z.object({
        name: z.string().trim().optional(),
        address: z.string().trim().optional(),
        phone: z.string().trim().optional(),
        email: z.string().trim().optional(),
        tax_id: z.string().trim().optional(),
        default_tax_rate: z.coerce.number().optional(),
        primary_color: z.string().trim().optional(),
      }),
      req.body,
    );
    const keys = Object.keys(body);
    if (keys.length) {
      await run(`UPDATE company_settings SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = 1`, keys.map((k) => (body as Record<string, unknown>)[k]));
    }
    res.json((await get(`SELECT * FROM company_settings WHERE id = 1`)) ?? {});
  }),
);

export default router;

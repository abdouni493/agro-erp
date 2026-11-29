import { z } from 'zod';
import { Router } from 'express';
import { all, get, run, transaction } from '../db/connection.js';
import { crudRouter } from '../http/crud.js';
import { ctx, HttpError } from '../http/context.js';
import { asyncHandler, validate } from '../http/helpers.js';
import { can } from '../permissions/service.js';
import { audit } from '../domain/audit.js';
import { hashPassword } from '../auth/password.js';
import { isValidPermissionKey, SCOPES } from '../../../shared/permissions.js';
import { getTemplate } from '../../../shared/roles.js';

const os = z.string().trim().optional();
const oi = z.coerce.number().int().optional();

// Keys only an ADMIN may grant to others (prevents privilege escalation).
const ADMIN_ONLY_KEYS = new Set(['employees.permissions.manage', 'users.create', 'users.update', 'users.activate', 'settings.update']);

const base = crudRouter({
  module: 'employees',
  table: 'employees',
  referencePrefix: 'EMP',
  searchColumns: ['reference', 'first_name', 'last_name', 'job_title', 'email'],
  sortable: ['reference', 'last_name', 'status', 'created_at'],
  defaultSort: 'last_name',
  sensitiveFields: [{ field: 'salary_minor', permKey: 'employees.salary.view' }],
  createSchema: z.object({
    first_name: z.string().trim(),
    last_name: z.string().trim(),
    job_title: os,
    department_id: oi,
    phone: os,
    email: os,
    address: os,
    hire_date: os,
    employment_type: os,
    salary_minor: z.coerce.number().int().optional(),
    status: os,
  }),
  updateSchema: z
    .object({
      first_name: os,
      last_name: os,
      job_title: os,
      department_id: oi,
      phone: os,
      email: os,
      address: os,
      hire_date: os,
      employment_type: os,
      salary_minor: z.coerce.number().int().optional(),
      status: os,
    })
    .partial(),
  transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'actif' }),
});

const router: Router = base;

interface EmpUserRow {
  user_id: number | null;
  email: string | null;
  account_type: string | null;
  is_active: number | null;
  template_id: string | null;
  full_name: string | null;
}

async function employeeUser(employeeId: number): Promise<EmpUserRow | undefined> {
  return get<EmpUserRow>(
    `SELECT u.id AS user_id, u.email, u.account_type, u.is_active, u.template_id, u.full_name
     FROM users u WHERE u.employee_id = ?`,
    [employeeId],
  );
}

// --- GET effective permissions for an employee's linked user ---------------
router.get(
  '/:id/permissions',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'employees.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const employeeId = Number(req.params.id);
    const emp = await get<Record<string, unknown>>(`SELECT * FROM employees WHERE id = ?`, [employeeId]);
    if (!emp) throw new HttpError(404, 'not_found', 'Employé introuvable');
    const u = await employeeUser(employeeId);
    const grants = u?.user_id
      ? await all<{ perm_key: string; scope: string; effect: string; threshold_minor: number | null; expires_at: string | null }>(
          `SELECT perm_key, scope, effect, threshold_minor, expires_at FROM user_permissions WHERE user_id = ?`,
          [u.user_id],
        )
      : [];
    res.json({
      employee: emp,
      hasAccount: Boolean(u?.user_id),
      userId: u?.user_id ?? null,
      email: u?.email ?? null,
      isActive: u ? Boolean(u.is_active) : false,
      templateId: u?.template_id ?? null,
      grants,
    });
  }),
);

// --- SAVE permissions (replace grant set) ----------------------------------
const grantSchema = z.object({
  key: z.string(),
  scope: z.enum(SCOPES),
  effect: z.enum(['allow', 'deny']).default('allow'),
  threshold_minor: z.coerce.number().int().nullable().optional(),
  expires_at: z.string().nullable().optional(),
});
const savePermsSchema = z.object({
  templateId: z.string().nullable().optional(),
  grants: z.array(grantSchema),
});

router.put(
  '/:id/permissions',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'employees.permissions.manage')) {
      throw new HttpError(403, 'forbidden', 'Accès refusé');
    }
    const employeeId = Number(req.params.id);
    const u = await employeeUser(employeeId);
    if (!u?.user_id) throw new HttpError(400, 'no_account', "L'employé n'a pas de compte utilisateur.");

    // Self-escalation guard: a non-admin cannot edit their own permissions.
    if (c.user.accountType !== 'ADMIN' && u.user_id === c.user.id) {
      throw new HttpError(403, 'forbidden', 'Vous ne pouvez pas modifier vos propres permissions.');
    }
    if (u.account_type === 'ADMIN') {
      throw new HttpError(400, 'admin_account', 'Les permissions administrateur ne sont pas limitables.');
    }

    const body = validate(savePermsSchema, req.body);

    // Validate keys and privilege-escalation boundary.
    for (const g of body.grants) {
      if (!isValidPermissionKey(g.key)) throw new HttpError(422, 'invalid_key', `Permission inconnue: ${g.key}`);
      if (g.effect === 'allow' && c.user.accountType !== 'ADMIN' && ADMIN_ONLY_KEYS.has(g.key)) {
        throw new HttpError(403, 'forbidden', `Seul un administrateur peut accorder: ${g.key}`);
      }
    }

    await transaction(async () => {
      await run(`DELETE FROM user_permissions WHERE user_id = ?`, [u.user_id]);
      for (const g of body.grants) {
        await run(
          `INSERT INTO user_permissions (user_id, perm_key, scope, effect, source, threshold_minor, expires_at)
           VALUES (?,?,?,?, 'override', ?, ?)`,
          [u.user_id, g.key, g.scope, g.effect, g.threshold_minor ?? null, g.expires_at ?? null],
        );
      }
      await run(`UPDATE users SET template_id = ? WHERE id = ?`, [body.templateId ?? null, u.user_id]);
    });

    await audit({
      actorId: c.user.id,
      actorName: c.user.fullName,
      action: 'permissions_update',
      module: 'employees',
      entity: 'user',
      entityId: u.user_id,
      summary: `Mise à jour des permissions (${body.grants.filter((g) => g.effect === 'allow').length} accordées)`,
      metadata: { templateId: body.templateId, count: body.grants.length },
    });
    res.json({ ok: true, count: body.grants.length });
  }),
);

// --- Create a login account for an employee --------------------------------
const createAccountSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).optional(),
  templateId: z.string().optional(),
});
router.post(
  '/:id/account',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'employees.permissions.manage')) {
      throw new HttpError(403, 'forbidden', 'Accès refusé');
    }
    const employeeId = Number(req.params.id);
    const emp = await get<{ first_name: string; last_name: string }>(`SELECT first_name, last_name FROM employees WHERE id = ?`, [employeeId]);
    if (!emp) throw new HttpError(404, 'not_found', 'Employé introuvable');
    if ((await employeeUser(employeeId))?.user_id) throw new HttpError(409, 'exists', 'Compte déjà existant.');

    const body = validate(createAccountSchema, req.body);
    const tempPassword = body.password ?? `Temp-${Math.random().toString(36).slice(2, 10)}!`;
    const fullName = `${emp.first_name} ${emp.last_name}`;

    const userId = await transaction(async () => {
      const info = await run(
        `INSERT INTO users (email, password_hash, account_type, full_name, employee_id, template_id)
         VALUES (?,?, 'WORKER', ?, ?, ?)`,
        [body.email.toLowerCase(), hashPassword(tempPassword), fullName, employeeId, body.templateId ?? null],
      );
      const uid = info.lastInsertRowid;
      if (body.templateId) {
        const tpl = getTemplate(body.templateId);
        if (tpl) {
          for (const grant of tpl.grants) {
            await run(
              `INSERT OR IGNORE INTO user_permissions (user_id, perm_key, scope, effect, source) VALUES (?,?,?, 'allow', 'template')`,
              [uid, grant.key, grant.scope],
            );
          }
        }
      }
      return uid;
    });

    await audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'account_create', module: 'employees', entity: 'user', entityId: userId, summary: `Création compte pour ${fullName}` });
    res.status(201).json({ ok: true, userId, email: body.email, temporaryPassword: body.password ? undefined : tempPassword });
  }),
);

// --- Reset password (admin-driven; returns temp password in demo) ----------
router.post(
  '/:id/reset-password',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'employees.reset_password')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const employeeId = Number(req.params.id);
    const u = await employeeUser(employeeId);
    if (!u?.user_id) throw new HttpError(400, 'no_account', "L'employé n'a pas de compte.");
    const tempPassword = `Temp-${Math.random().toString(36).slice(2, 10)}!`;
    await run(`UPDATE users SET password_hash = ?, failed_logins = 0, locked_until = NULL WHERE id = ?`, [hashPassword(tempPassword), u.user_id]);
    await audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'password_reset', module: 'employees', entity: 'user', entityId: u.user_id });
    res.json({ ok: true, temporaryPassword: tempPassword });
  }),
);

export default router;

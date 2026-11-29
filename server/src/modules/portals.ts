import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/connection.js';
import { ctx, HttpError, requireAccountType } from '../http/context.js';
import { asyncHandler, validate } from '../http/helpers.js';
import { nextRef } from '../domain/sequences.js';
import { audit } from '../domain/audit.js';

const router = Router();

async function n(sql: string, params: unknown[]): Promise<number> {
  return (await get<{ n: number }>(sql, params))?.n ?? 0;
}

// ===========================================================================
// FARMER PORTAL — every query is hard-filtered by the session's own farmer_id.
// ===========================================================================
const farmer = Router();
farmer.use(requireAccountType('FARMER'));

function farmerId(req: Parameters<typeof ctx>[0]): number {
  const c = ctx(req);
  if (!c.user.farmerId) throw new HttpError(403, 'no_profile', 'Aucun profil agriculteur lié à ce compte.');
  return c.user.farmerId;
}

farmer.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const id = farmerId(req);
    res.json({
      profile: await get(`SELECT reference, first_name, last_name, status, wilaya, commune FROM farmers WHERE id = ?`, [id]),
      kpis: {
        contracts_active: await n(`SELECT COUNT(*) AS n FROM contracts WHERE farmer_id = ? AND status = 'actif'`, [id]),
        projects: await n(`SELECT COUNT(*) AS n FROM projects WHERE farmer_id = ? AND archived_at IS NULL`, [id]),
        visits_upcoming: await n(`SELECT COUNT(*) AS n FROM field_visits WHERE farmer_id = ? AND status = 'planifiee'`, [id]),
        offers: await n(`SELECT COUNT(*) AS n FROM farmer_offers WHERE farmer_id = ? AND archived_at IS NULL`, [id]),
        expected_production_kg: await n(`SELECT COALESCE(SUM(expected_yield_kg),0) AS n FROM production_cycles WHERE farmer_id = ?`, [id]),
      },
      balances: {
        pending_settlement_minor: await n(`SELECT COALESCE(SUM(net_payable_minor - paid_minor),0) AS n FROM farmer_settlements WHERE farmer_id = ? AND status IN ('approuve','partiellement_paye')`, [id]),
        paid_total_minor: await n(`SELECT COALESCE(SUM(paid_minor),0) AS n FROM farmer_settlements WHERE farmer_id = ?`, [id]),
      },
    });
  }),
);

farmer.get('/farms', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT * FROM farms WHERE farmer_id = ? AND archived_at IS NULL ORDER BY name`, [farmerId(req)]) })));
farmer.get('/contracts', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT id, reference, title, contract_type, status, start_date, end_date, value_minor FROM contracts WHERE farmer_id = ? ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/projects', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT id, reference, title, status, progress, planned_end FROM projects WHERE farmer_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/visits', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT id, reference, purpose, status, scheduled_at, recommendations FROM field_visits WHERE farmer_id = ? ORDER BY scheduled_at DESC`, [farmerId(req)]) })));
farmer.get('/production', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT * FROM production_cycles WHERE farmer_id = ? ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/offers', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT * FROM farmer_offers WHERE farmer_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/settlements', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT id, reference, gross_minor, commission_minor, net_payable_minor, paid_minor, status, created_at FROM farmer_settlements WHERE farmer_id = ? ORDER BY created_at DESC`, [farmerId(req)]) })));

farmer.post(
  '/offers',
  asyncHandler(async (req, res) => {
    const id = farmerId(req);
    const body = validate(
      z.object({
        label: z.string().trim().min(1),
        product_id: z.coerce.number().int().optional(),
        quantity: z.coerce.number().optional(),
        unit: z.string().trim().optional(),
        proposed_price_minor: z.coerce.number().int().optional(),
        quality: z.string().trim().optional(),
        wilaya: z.string().trim().optional(),
        available_from: z.string().optional(),
        expires_at: z.string().optional(),
      }),
      req.body,
    );
    const reference = await nextRef('OFR');
    const info = await run(
      `INSERT INTO farmer_offers (reference, farmer_id, product_id, label, quantity, unit, proposed_price_minor, quality, wilaya, available_from, expires_at, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'brouillon')`,
      [reference, id, body.product_id ?? null, body.label, body.quantity ?? 0, body.unit ?? 'kg', body.proposed_price_minor ?? 0, body.quality ?? null, body.wilaya ?? null, body.available_from ?? null, body.expires_at ?? null],
    );
    await audit({ actorId: ctx(req).user.id, action: 'create', module: 'portal_farmer', entity: 'farmer_offer', entityId: info.lastInsertRowid, reference });
    res.status(201).json({ ok: true, id: info.lastInsertRowid, reference });
  }),
);

router.use('/farmer', farmer);

// ===========================================================================
// CLIENT PORTAL — hard-filtered by the session's own client_id.
// ===========================================================================
const client = Router();
client.use(requireAccountType('CLIENT'));

function clientId(req: Parameters<typeof ctx>[0]): number {
  const c = ctx(req);
  if (!c.user.clientId) throw new HttpError(403, 'no_profile', 'Aucun profil client lié à ce compte.');
  return c.user.clientId;
}

client.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const id = clientId(req);
    res.json({
      profile: await get(`SELECT reference, name, status, wilaya FROM clients WHERE id = ?`, [id]),
      kpis: {
        orders: await n(`SELECT COUNT(*) AS n FROM sales_orders WHERE client_id = ? AND archived_at IS NULL`, [id]),
        demands: await n(`SELECT COUNT(*) AS n FROM customer_demands WHERE client_id = ? AND archived_at IS NULL`, [id]),
        invoices_unpaid: await n(`SELECT COUNT(*) AS n FROM invoices WHERE client_id = ? AND status IN ('emise','partiellement_payee','en_retard')`, [id]),
      },
      balances: {
        outstanding_minor: await n(`SELECT COALESCE(SUM(total_minor - paid_minor),0) AS n FROM invoices WHERE client_id = ? AND status IN ('emise','partiellement_payee','en_retard')`, [id]),
      },
    });
  }),
);

client.get('/catalog', asyncHandler(async (_req, res) => res.json({ rows: await all(`SELECT id, reference, name_fr, name_ar, unit, selling_price_minor, kind FROM products WHERE is_published = 1 AND archived_at IS NULL ORDER BY name_fr`) })));
client.get('/orders', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT id, reference, order_date, total_minor, deposit_minor, status FROM sales_orders WHERE client_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [clientId(req)]) })));
client.get('/demands', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT * FROM customer_demands WHERE client_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [clientId(req)]) })));
client.get('/invoices', asyncHandler(async (req, res) => res.json({ rows: await all(`SELECT id, reference, issue_date, due_date, total_minor, paid_minor, status FROM invoices WHERE client_id = ? ORDER BY created_at DESC`, [clientId(req)]) })));

client.post(
  '/demands',
  asyncHandler(async (req, res) => {
    const id = clientId(req);
    const body = validate(
      z.object({
        label: z.string().trim().min(1),
        product_id: z.coerce.number().int().optional(),
        quantity: z.coerce.number().optional(),
        unit: z.string().trim().optional(),
        target_price_minor: z.coerce.number().int().optional(),
        quality: z.string().trim().optional(),
        wilaya: z.string().trim().optional(),
        delivery_date: z.string().optional(),
        urgency: z.string().trim().optional(),
      }),
      req.body,
    );
    const reference = await nextRef('BES');
    const info = await run(
      `INSERT INTO customer_demands (reference, client_id, product_id, label, quantity, unit, target_price_minor, quality, wilaya, delivery_date, urgency, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'nouvelle')`,
      [reference, id, body.product_id ?? null, body.label, body.quantity ?? 0, body.unit ?? 'kg', body.target_price_minor ?? 0, body.quality ?? null, body.wilaya ?? null, body.delivery_date ?? null, body.urgency ?? 'normale'],
    );
    await audit({ actorId: ctx(req).user.id, action: 'create', module: 'portal_client', entity: 'customer_demand', entityId: info.lastInsertRowid, reference });
    res.status(201).json({ ok: true, id: info.lastInsertRowid, reference });
  }),
);

router.use('/client', client);

export default router;

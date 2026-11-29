import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/connection.js';
import { ctx, HttpError, requireAccountType } from '../http/context.js';
import { asyncHandler, validate } from '../http/helpers.js';
import { nextRef } from '../domain/sequences.js';
import { audit } from '../domain/audit.js';

const router = Router();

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
  asyncHandler((req, res) => {
    const id = farmerId(req);
    const profile = get(`SELECT reference, first_name, last_name, status, wilaya, commune FROM farmers WHERE id = ?`, [id]);
    res.json({
      profile,
      kpis: {
        contracts_active: get<{ n: number }>(`SELECT COUNT(*) AS n FROM contracts WHERE farmer_id = ? AND status = 'actif'`, [id])?.n ?? 0,
        projects: get<{ n: number }>(`SELECT COUNT(*) AS n FROM projects WHERE farmer_id = ? AND archived_at IS NULL`, [id])?.n ?? 0,
        visits_upcoming: get<{ n: number }>(`SELECT COUNT(*) AS n FROM field_visits WHERE farmer_id = ? AND status = 'planifiee'`, [id])?.n ?? 0,
        offers: get<{ n: number }>(`SELECT COUNT(*) AS n FROM farmer_offers WHERE farmer_id = ? AND archived_at IS NULL`, [id])?.n ?? 0,
        expected_production_kg: get<{ n: number }>(`SELECT COALESCE(SUM(expected_yield_kg),0) AS n FROM production_cycles WHERE farmer_id = ?`, [id])?.n ?? 0,
      },
      balances: {
        pending_settlement_minor: get<{ n: number }>(`SELECT COALESCE(SUM(net_payable_minor - paid_minor),0) AS n FROM farmer_settlements WHERE farmer_id = ? AND status IN ('approuve','partiellement_paye')`, [id])?.n ?? 0,
        paid_total_minor: get<{ n: number }>(`SELECT COALESCE(SUM(paid_minor),0) AS n FROM farmer_settlements WHERE farmer_id = ?`, [id])?.n ?? 0,
      },
    });
  }),
);

farmer.get('/farms', asyncHandler((req, res) => res.json({ rows: all(`SELECT * FROM farms WHERE farmer_id = ? AND archived_at IS NULL ORDER BY name`, [farmerId(req)]) })));
farmer.get('/contracts', asyncHandler((req, res) => res.json({ rows: all(`SELECT id, reference, title, contract_type, status, start_date, end_date, value_minor FROM contracts WHERE farmer_id = ? ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/projects', asyncHandler((req, res) => res.json({ rows: all(`SELECT id, reference, title, status, progress, planned_end FROM projects WHERE farmer_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/visits', asyncHandler((req, res) => res.json({ rows: all(`SELECT id, reference, purpose, status, scheduled_at, recommendations FROM field_visits WHERE farmer_id = ? ORDER BY scheduled_at DESC`, [farmerId(req)]) })));
farmer.get('/production', asyncHandler((req, res) => res.json({ rows: all(`SELECT * FROM production_cycles WHERE farmer_id = ? ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/offers', asyncHandler((req, res) => res.json({ rows: all(`SELECT * FROM farmer_offers WHERE farmer_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [farmerId(req)]) })));
farmer.get('/settlements', asyncHandler((req, res) => res.json({ rows: all(`SELECT id, reference, gross_minor, commission_minor, net_payable_minor, paid_minor, status, created_at FROM farmer_settlements WHERE farmer_id = ? ORDER BY created_at DESC`, [farmerId(req)]) })));

// Farmer creates a DRAFT offer (company must approve before it is published).
farmer.post(
  '/offers',
  asyncHandler((req, res) => {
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
    const reference = nextRef('OFR');
    const info = run(
      `INSERT INTO farmer_offers (reference, farmer_id, product_id, label, quantity, unit, proposed_price_minor, quality, wilaya, available_from, expires_at, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'brouillon')`,
      [reference, id, body.product_id ?? null, body.label, body.quantity ?? 0, body.unit ?? 'kg', body.proposed_price_minor ?? 0, body.quality ?? null, body.wilaya ?? null, body.available_from ?? null, body.expires_at ?? null],
    );
    audit({ actorId: ctx(req).user.id, action: 'create', module: 'portal_farmer', entity: 'farmer_offer', entityId: info.lastInsertRowid, reference });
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
  asyncHandler((req, res) => {
    const id = clientId(req);
    res.json({
      profile: get(`SELECT reference, name, status, wilaya FROM clients WHERE id = ?`, [id]),
      kpis: {
        orders: get<{ n: number }>(`SELECT COUNT(*) AS n FROM sales_orders WHERE client_id = ? AND archived_at IS NULL`, [id])?.n ?? 0,
        demands: get<{ n: number }>(`SELECT COUNT(*) AS n FROM customer_demands WHERE client_id = ? AND archived_at IS NULL`, [id])?.n ?? 0,
        invoices_unpaid: get<{ n: number }>(`SELECT COUNT(*) AS n FROM invoices WHERE client_id = ? AND status IN ('emise','partiellement_payee','en_retard')`, [id])?.n ?? 0,
      },
      balances: {
        outstanding_minor: get<{ n: number }>(`SELECT COALESCE(SUM(total_minor - paid_minor),0) AS n FROM invoices WHERE client_id = ? AND status IN ('emise','partiellement_payee','en_retard')`, [id])?.n ?? 0,
      },
    });
  }),
);

client.get('/catalog', asyncHandler((_req, res) => res.json({ rows: all(`SELECT id, reference, name_fr, name_ar, unit, selling_price_minor, kind FROM products WHERE is_published = 1 AND archived_at IS NULL ORDER BY name_fr`) })));
client.get('/orders', asyncHandler((req, res) => res.json({ rows: all(`SELECT id, reference, order_date, total_minor, deposit_minor, status FROM sales_orders WHERE client_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [clientId(req)]) })));
client.get('/demands', asyncHandler((req, res) => res.json({ rows: all(`SELECT * FROM customer_demands WHERE client_id = ? AND archived_at IS NULL ORDER BY created_at DESC`, [clientId(req)]) })));
client.get('/invoices', asyncHandler((req, res) => res.json({ rows: all(`SELECT id, reference, issue_date, due_date, total_minor, paid_minor, status FROM invoices WHERE client_id = ? ORDER BY created_at DESC`, [clientId(req)]) })));

client.post(
  '/demands',
  asyncHandler((req, res) => {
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
    const reference = nextRef('BES');
    const info = run(
      `INSERT INTO customer_demands (reference, client_id, product_id, label, quantity, unit, target_price_minor, quality, wilaya, delivery_date, urgency, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'nouvelle')`,
      [reference, id, body.product_id ?? null, body.label, body.quantity ?? 0, body.unit ?? 'kg', body.target_price_minor ?? 0, body.quality ?? null, body.wilaya ?? null, body.delivery_date ?? null, body.urgency ?? 'normale'],
    );
    audit({ actorId: ctx(req).user.id, action: 'create', module: 'portal_client', entity: 'customer_demand', entityId: info.lastInsertRowid, reference });
    res.status(201).json({ ok: true, id: info.lastInsertRowid, reference });
  }),
);

router.use('/client', client);

export default router;

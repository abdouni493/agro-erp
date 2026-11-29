import { Router } from 'express';
import { all, scalar } from '../db/connection.js';
import { ctx, HttpError } from '../http/context.js';
import { asyncHandler } from '../http/helpers.js';
import { can } from '../permissions/service.js';
import { accountBalanceByCode, accountBalanceMinor, accountFlowMinor, accountIdByCode } from '../domain/ledger.js';
import type { RequestContext } from '../http/context.js';

const router = Router();

async function count(sql: string, params: unknown[] = []): Promise<number> {
  return (await scalar<number>(sql, params)) ?? 0;
}

function monthStart(offset: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - offset);
  return d.toISOString().slice(0, 10);
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'dashboard.access')) throw new HttpError(403, 'forbidden', 'Accès refusé');

    const isAdmin = c.user.accountType === 'ADMIN';
    const emp = c.employeeId;
    const wideView = isAdmin || (can(c.user.accountType, c.perms, 'farmers.view') && c.perms.get('farmers.view')?.scope === 'all');

    const farmerScope = wideView ? '' : `AND responsible_id = ${Number(emp) || 0}`;
    const projectScope = wideView ? '' : `AND (manager_id = ${Number(emp) || 0} OR id IN (SELECT project_id FROM project_members WHERE employee_id = ${Number(emp) || 0}))`;
    const taskScope = isAdmin ? '' : `AND assignee_id = ${Number(emp) || 0}`;
    const visitScope = isAdmin ? '' : `AND specialist_id = ${Number(emp) || 0}`;

    const kpis = {
      farmers_total: await count(`SELECT COUNT(*) FROM farmers WHERE archived_at IS NULL ${farmerScope}`),
      farmers_active: await count(`SELECT COUNT(*) FROM farmers WHERE archived_at IS NULL AND status = 'actif' ${farmerScope}`),
      farmers_new_30d: await count(`SELECT COUNT(*) FROM farmers WHERE archived_at IS NULL AND created_at >= date('now','-30 days') ${farmerScope}`),
      clients_total: await count(`SELECT COUNT(*) FROM clients WHERE archived_at IS NULL`),
      contracts_active: await count(`SELECT COUNT(*) FROM contracts WHERE status = 'actif'`),
      contracts_pending_signature: await count(`SELECT COUNT(*) FROM contracts WHERE status = 'attente_signature'`),
      projects_active: await count(`SELECT COUNT(*) FROM projects WHERE archived_at IS NULL AND status = 'en_cours' ${projectScope}`),
      projects_delayed: await count(`SELECT COUNT(*) FROM projects WHERE archived_at IS NULL AND status = 'en_retard' ${projectScope}`),
      projects_completed: await count(`SELECT COUNT(*) FROM projects WHERE status = 'termine' ${projectScope}`),
      visits_scheduled: await count(`SELECT COUNT(*) FROM field_visits WHERE status = 'planifiee' ${visitScope}`),
      tasks_pending: await count(`SELECT COUNT(*) FROM tasks WHERE status IN ('a_faire','en_cours','en_attente') ${taskScope}`),
      tasks_overdue: await count(`SELECT COUNT(*) FROM tasks WHERE status NOT IN ('terminee','annulee') AND due_date IS NOT NULL AND due_date < date('now') ${taskScope}`),
      orders_open: await count(`SELECT COUNT(*) FROM sales_orders WHERE status NOT IN ('cloturee','annulee')`),
      invoices_unpaid: await count(`SELECT COUNT(*) FROM invoices WHERE status IN ('emise','partiellement_payee','en_retard')`),
    };

    let finance: Record<string, number> | null = null;
    if (isAdmin || can(c.user.accountType, c.perms, 'finance_overview.view_balance')) {
      const registers = await all<{ account_id: number }>(`SELECT account_id FROM cash_registers WHERE archived_at IS NULL`);
      const banks = await all<{ account_id: number }>(`SELECT account_id FROM bank_accounts WHERE archived_at IS NULL`);
      const from = monthStart(0);
      const to = new Date().toISOString().slice(0, 10);
      let cash = 0;
      for (const r of registers) cash += await accountBalanceMinor(r.account_id);
      let bank = 0;
      for (const b of banks) bank += await accountBalanceMinor(b.account_id);
      finance = {
        cash,
        bank,
        receivables: await accountBalanceByCode('AR'),
        farmer_payables: await accountBalanceByCode('FARMER_PAYABLE'),
        supplier_payables: await accountBalanceByCode('AP'),
        revenue_month: -(await accountFlowMinor(await accountIdByCode('COMMISSION_INCOME'), from, to)) - (await accountFlowMinor(await accountIdByCode('SALES_INCOME'), from, to)) - (await accountFlowMinor(await accountIdByCode('SERVICE_INCOME'), from, to)),
        expense_month: (await accountFlowMinor(await accountIdByCode('OPERATING_EXPENSE'), from, to)) + (await accountFlowMinor(await accountIdByCode('COGS'), from, to)),
      };
    }

    const revExp = isAdmin || finance !== null ? await monthlyRevenueExpense() : [];
    const projectsByDept = await all<{ name: string; value: number }>(
      `SELECT d.name_fr AS name, COUNT(p.id) AS value FROM departments d LEFT JOIN projects p ON p.department_id = d.id AND p.archived_at IS NULL GROUP BY d.id ORDER BY value DESC LIMIT 8`,
    );
    const productionByCrop = await all<{ name: string; value: number }>(`SELECT crop_type AS name, SUM(expected_yield_kg) AS value FROM production_cycles GROUP BY crop_type ORDER BY value DESC LIMIT 6`);
    const alerts = await buildAlerts(c, isAdmin);

    res.json({ kpis, finance, charts: { revExp, projectsByDept, productionByCrop }, alerts });
  }),
);

async function monthlyRevenueExpense(): Promise<{ month: string; revenue: number; expense: number }[]> {
  const rows = await all<{ m: string; type: string; d: number; c: number }>(
    `SELECT substr(t.posting_date,1,7) AS m, a.type AS type, COALESCE(SUM(l.debit_minor),0) AS d, COALESCE(SUM(l.credit_minor),0) AS c
     FROM ledger_entry_lines l
     JOIN financial_transactions t ON t.id = l.transaction_id AND t.status != 'annulee'
     JOIN financial_accounts a ON a.id = l.account_id
     WHERE a.type IN ('income','expense') AND t.posting_date >= date('now','-6 months')
     GROUP BY m, a.type ORDER BY m`,
  );
  const byMonth = new Map<string, { revenue: number; expense: number }>();
  for (const r of rows) {
    const entry = byMonth.get(r.m) ?? { revenue: 0, expense: 0 };
    if (r.type === 'income') entry.revenue += r.c - r.d;
    else entry.expense += r.d - r.c;
    byMonth.set(r.m, entry);
  }
  return [...byMonth.entries()].map(([month, v]) => ({ month, ...v }));
}

async function buildAlerts(c: RequestContext, isAdmin: boolean): Promise<{ type: string; label: string; count: number; severity: string; link: string }[]> {
  const alerts: { type: string; label: string; count: number; severity: string; link: string }[] = [];
  const expiring = await count(`SELECT COUNT(*) FROM contracts WHERE status = 'actif' AND end_date IS NOT NULL AND end_date <= date('now','+30 days')`);
  if (expiring) alerts.push({ type: 'contracts_expiring', label: 'Contrats arrivant à échéance', count: expiring, severity: 'warning', link: '/contracts' });
  const overdue = await count(`SELECT COUNT(*) FROM tasks WHERE status NOT IN ('terminee','annulee') AND due_date < date('now')`);
  if (overdue) alerts.push({ type: 'tasks_overdue', label: 'Tâches en retard', count: overdue, severity: 'danger', link: '/tasks' });
  if (isAdmin || can(c.user.accountType, c.perms, 'finance_settlements.view')) {
    const pendingSettle = await count(`SELECT COUNT(DISTINCT farmer_id) FROM farmer_allocations WHERE confirmed = 1 AND settled = 0 AND id NOT IN (SELECT allocation_id FROM farmer_settlement_items)`);
    if (pendingSettle) alerts.push({ type: 'settlements_pending', label: 'Agriculteurs à régler', count: pendingSettle, severity: 'info', link: '/finance/settlements' });
  }
  const unpaid = await count(`SELECT COUNT(*) FROM invoices WHERE status IN ('emise','partiellement_payee','en_retard')`);
  if (unpaid) alerts.push({ type: 'invoices_unpaid', label: 'Factures impayées', count: unpaid, severity: 'warning', link: '/finance/invoices' });
  const lowStock = await count(`SELECT COUNT(*) FROM inventory_items i WHERE i.archived_at IS NULL AND i.min_stock > 0 AND (SELECT COALESCE(SUM(CASE WHEN movement_type IN ('entry','transfer_in','return') THEN quantity WHEN movement_type IN ('exit','transfer_out','writeoff') THEN -quantity ELSE 0 END),0) FROM stock_movements m WHERE m.item_id = i.id) < i.min_stock`);
  if (lowStock) alerts.push({ type: 'low_stock', label: 'Articles en stock faible', count: lowStock, severity: 'warning', link: '/inventory' });
  return alerts;
}

export default router;

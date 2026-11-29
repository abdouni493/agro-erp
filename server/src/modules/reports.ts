import { Router } from 'express';
import { all } from '../db/connection.js';
import { ctx, HttpError } from '../http/context.js';
import { asyncHandler } from '../http/helpers.js';
import { can } from '../permissions/service.js';

const router = Router();

interface ReportColumn {
  key: string;
  label: string;
  type?: 'text' | 'money' | 'number' | 'date';
}
interface ReportDef {
  id: string;
  label: string;
  category: string;
  columns: ReportColumn[];
  requiresFinance?: boolean;
  query: (from: string, to: string) => Promise<Record<string, unknown>[]>;
}

const dateFilter = (col: string, from: string, to: string): { clause: string; params: unknown[] } => {
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (from) {
    clauses.push(`${col} >= ?`);
    params.push(from);
  }
  if (to) {
    clauses.push(`${col} <= ?`);
    params.push(to);
  }
  return { clause: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
};

const REPORTS: ReportDef[] = [
  {
    id: 'farmers',
    label: 'Liste des agriculteurs',
    category: 'farmers',
    columns: [
      { key: 'reference', label: 'Référence' },
      { key: 'name', label: 'Nom' },
      { key: 'wilaya', label: 'Wilaya' },
      { key: 'status', label: 'Statut' },
      { key: 'responsible', label: 'Responsable' },
      { key: 'created_at', label: 'Inscrit le', type: 'date' },
    ],
    query: (from, to) => {
      const f = dateFilter('fa.created_at', from, to);
      return all(
        `SELECT fa.reference, (fa.first_name || ' ' || fa.last_name) AS name, fa.wilaya, fa.status,
                COALESCE(e.first_name || ' ' || e.last_name, '—') AS responsible, substr(fa.created_at,1,10) AS created_at
         FROM farmers fa LEFT JOIN employees e ON e.id = fa.responsible_id
         ${f.clause ? f.clause + ' AND' : 'WHERE'} fa.archived_at IS NULL ORDER BY fa.created_at DESC`,
        f.params,
      );
    },
  },
  {
    id: 'projects',
    label: 'Suivi des projets',
    category: 'projects',
    columns: [
      { key: 'reference', label: 'Référence' },
      { key: 'title', label: 'Projet' },
      { key: 'status', label: 'Statut' },
      { key: 'progress', label: 'Avancement %', type: 'number' },
      { key: 'planned_budget_minor', label: 'Budget', type: 'money' },
      { key: 'actual_expense_minor', label: 'Dépenses', type: 'money' },
      { key: 'planned_end', label: 'Échéance', type: 'date' },
    ],
    query: (from, to) => {
      const f = dateFilter('created_at', from, to);
      return all(`SELECT reference, title, status, progress, planned_budget_minor, actual_expense_minor, planned_end FROM projects ${f.clause ? f.clause + ' AND' : 'WHERE'} archived_at IS NULL ORDER BY created_at DESC`, f.params);
    },
  },
  {
    id: 'finance_journal',
    label: 'Journal financier',
    category: 'financial',
    requiresFinance: true,
    columns: [
      { key: 'reference', label: 'Référence' },
      { key: 'posting_date', label: 'Date', type: 'date' },
      { key: 'origin', label: 'Origine' },
      { key: 'description', label: 'Libellé' },
      { key: 'amount_minor', label: 'Montant', type: 'money' },
      { key: 'status', label: 'Statut' },
    ],
    query: (from, to) => {
      const f = dateFilter('posting_date', from, to);
      return all(`SELECT reference, posting_date, origin, description, amount_minor, status FROM financial_transactions ${f.clause} ORDER BY posting_date DESC, id DESC`, f.params);
    },
  },
  {
    id: 'invoices_aging',
    label: 'Créances clients (impayées)',
    category: 'financial',
    requiresFinance: true,
    columns: [
      { key: 'reference', label: 'Facture' },
      { key: 'client', label: 'Client' },
      { key: 'issue_date', label: 'Émise le', type: 'date' },
      { key: 'due_date', label: 'Échéance', type: 'date' },
      { key: 'total_minor', label: 'Total', type: 'money' },
      { key: 'paid_minor', label: 'Payé', type: 'money' },
      { key: 'outstanding_minor', label: 'Reste dû', type: 'money' },
      { key: 'status', label: 'Statut' },
    ],
    query: (from, to) => {
      const f = dateFilter('i.issue_date', from, to);
      return all(
        `SELECT i.reference, COALESCE(c.name,'—') AS client, i.issue_date, i.due_date, i.total_minor, i.paid_minor,
                (i.total_minor - i.paid_minor) AS outstanding_minor, i.status
         FROM invoices i LEFT JOIN clients c ON c.id = i.client_id
         ${f.clause ? f.clause + ' AND' : 'WHERE'} i.status IN ('emise','partiellement_payee','en_retard') ORDER BY i.due_date`,
        f.params,
      );
    },
  },
  {
    id: 'settlements',
    label: 'Règlements agriculteurs',
    category: 'financial',
    requiresFinance: true,
    columns: [
      { key: 'reference', label: 'Référence' },
      { key: 'farmer', label: 'Agriculteur' },
      { key: 'gross_minor', label: 'Brut', type: 'money' },
      { key: 'commission_minor', label: 'Commission', type: 'money' },
      { key: 'net_payable_minor', label: 'Net à payer', type: 'money' },
      { key: 'paid_minor', label: 'Payé', type: 'money' },
      { key: 'status', label: 'Statut' },
    ],
    query: (from, to) => {
      const f = dateFilter('s.created_at', from, to);
      return all(
        `SELECT s.reference, (fa.first_name || ' ' || fa.last_name) AS farmer, s.gross_minor, s.commission_minor, s.net_payable_minor, s.paid_minor, s.status
         FROM farmer_settlements s JOIN farmers fa ON fa.id = s.farmer_id ${f.clause} ORDER BY s.created_at DESC`,
        f.params,
      );
    },
  },
];

function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  // CSV formula-injection prevention.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

router.get(
  '/catalog',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'reports.access')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const canFinance = c.user.accountType === 'ADMIN' || can(c.user.accountType, c.perms, 'finance_overview.view_balance');
    res.json({ reports: REPORTS.filter((r) => !r.requiresFinance || canFinance).map((r) => ({ id: r.id, label: r.label, category: r.category, columns: r.columns })) });
  }),
);

router.get(
  '/:type',
  asyncHandler(async (req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'reports.access')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const def = REPORTS.find((r) => r.id === req.params.type);
    if (!def) throw new HttpError(404, 'not_found', 'Rapport inconnu');
    if (def.requiresFinance && c.user.accountType !== 'ADMIN' && !can(c.user.accountType, c.perms, 'finance_overview.view_balance')) {
      throw new HttpError(403, 'forbidden', 'Accès refusé');
    }
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const rows = await def.query(from, to);
    const format = req.query.format;

    if (format === 'csv') {
      if (!can(c.user.accountType, c.perms, 'reports.export')) throw new HttpError(403, 'forbidden', "Export non autorisé");
      const header = def.columns.map((col) => csvCell(col.label)).join(',');
      const body = rows
        .map((row) => def.columns.map((col) => csvCell(col.type === 'money' ? ((Number(row[col.key]) || 0) / 100).toFixed(2) : row[col.key])).join(','))
        .join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${def.id}_${from || 'all'}_${to || 'all'}.csv"`);
      res.send('﻿' + header + '\n' + body);
      return;
    }

    // JSON preview + totals for money columns.
    const totals: Record<string, number> = {};
    for (const col of def.columns) {
      if (col.type === 'money') totals[col.key] = rows.reduce((a, r) => a + (Number(r[col.key]) || 0), 0);
    }
    res.json({ report: { id: def.id, label: def.label, columns: def.columns }, period: { from, to }, total: rows.length, totals, rows: rows.slice(0, 200) });
  }),
);

export default router;

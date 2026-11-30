/**
 * Client-side mock backend.
 *
 * Replaces every `/api/*` call to the Express/libSQL server. All responses are
 * served from the constant data in `seed.ts`, with a small in-memory mutable
 * store so that creates/edits/archives are reflected while testing (state
 * resets on a full page reload). No database, no network — the app runs
 * entirely standalone for demos and UI tests.
 */

import * as seed from './seed';
import type { Row } from './seed';
import type { SessionUser, Locale, Theme } from '@shared/types';
import { getTemplate } from '@shared/roles';

export interface MockError {
  __mockError: true;
  status: number;
  code: string;
  message: string;
  fields?: Record<string, string>;
}

function fail(status: number, code: string, message: string, fields?: Record<string, string>): never {
  const err: MockError = { __mockError: true, status, code, message, fields };
  throw err;
}

const delay = (ms = 120) => new Promise((r) => setTimeout(r, ms));

// --- Session ---------------------------------------------------------------

const SESSION_KEY = 'agro.session.user';

function currentUser(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}
function setCurrentUser(u: SessionUser | null) {
  try {
    if (u) localStorage.setItem(SESSION_KEY, JSON.stringify(u));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore private-mode storage errors */
  }
}

// --- Mutable in-memory state ----------------------------------------------

const store = seed.buildStore();
let nextId = 100000;
const cashState: Row[] = seed.cashRegisters.map((r) => ({ ...r }));
const bankState: Row[] = seed.bankAccounts.map((r) => ({ ...r }));
const settlementsState: Row[] = seed.settlements.map((r) => ({ ...r }));
const invoicesState: Row[] = seed.invoices.map((r) => ({ ...r, lines: [...(r.lines as unknown[] ?? [])], payments: [...(r.payments as unknown[] ?? [])] }));
const notificationsState: Row[] = seed.notifications.map((r) => ({ ...r }));
let settingsState = { ...seed.settings };

// --- Helpers ---------------------------------------------------------------

function parse(path: string): { segments: string[]; query: URLSearchParams } {
  const [pPart, qs] = path.split('?');
  const segments = (pPart ?? '').split('/').filter(Boolean);
  return { segments, query: new URLSearchParams(qs ?? '') };
}

function paginate(rows: Row[], query: URLSearchParams) {
  const page = Number(query.get('page') ?? '1') || 1;
  const pageSize = Number(query.get('pageSize') ?? '25') || 25;
  const q = (query.get('q') ?? '').trim().toLowerCase();
  const status = query.get('status') ?? '';
  const includeArchived = query.get('includeArchived') === '1';

  let filtered = rows.filter((r) => (includeArchived ? true : !r.archived_at));
  if (status) filtered = filtered.filter((r) => String(r.status ?? '') === status);
  if (q) {
    filtered = filtered.filter((r) =>
      Object.values(r).some((v) => v != null && String(v).toLowerCase().includes(q)),
    );
  }
  const total = filtered.length;
  const start = (page - 1) * pageSize;
  return { rows: filtered.slice(start, start + pageSize), total, page, pageSize };
}

function financeVisible(user: SessionUser): boolean {
  if (user.accountType === 'ADMIN') return true;
  const perms = new Set(user.permissions ?? []);
  return perms.has('finance_overview.access') || perms.has('finance_overview.view_balance');
}

function permResponse(id: number) {
  const emp = (seed.employees.find((e) => e.id === id) ?? seed.employees[0])!;
  const templateId = seed.employeeTemplate[id] ?? null;
  const tpl = templateId ? getTemplate(templateId) : null;
  const grants = tpl ? tpl.grants.map((g) => ({ perm_key: g.key, scope: g.scope, effect: 'allow' })) : [];
  return {
    employee: {
      id: emp.id as number,
      first_name: emp.first_name as string,
      last_name: emp.last_name as string,
      job_title: (emp.job_title as string) ?? '',
      reference: emp.reference as string,
    },
    hasAccount: true,
    templateId,
    grants,
  };
}

function farmerDossier(id: number) {
  const farmersRows = store.farmers ?? [];
  const farmer = (farmersRows.find((f) => f.id === id) ?? farmersRows[0])!;
  const fid = farmer.id as number;
  const byFarmer = (key: string) => (store[key] ?? []).filter((x) => x.farmer_id === fid);
  return {
    farmer,
    farms: byFarmer('farms'),
    contracts: byFarmer('contracts'),
    projects: byFarmer('projects'),
    visits: byFarmer('visits'),
    offers: byFarmer('offers'),
    production: byFarmer('crops'),
  };
}

function toCsv(columns: { key: string; label: string }[], rows: Record<string, unknown>[]): string {
  const esc = (v: unknown) => {
    const s = v == null ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = columns.map((c) => esc(c.label)).join(';');
  const body = rows.map((r) => columns.map((c) => esc(r[c.key])).join(';')).join('\n');
  return `${head}\n${body}`;
}

// --- Main router -----------------------------------------------------------

export async function handle(method: string, path: string, body?: unknown): Promise<unknown> {
  await delay();
  const m = method.toUpperCase();
  const { segments, query } = parse(path);
  const b = (body ?? {}) as Record<string, unknown>;
  const seg = (i: number) => segments[i];

  // ---- Auth ----
  if (seg(0) === 'auth') {
    const action = seg(1);
    if (action === 'me') return { user: currentUser() };
    if (action === 'demo-accounts') return { demoMode: true, accounts: seed.demoAccountList };
    if (action === 'login' && m === 'POST') {
      const email = String(b.email ?? '').toLowerCase();
      const password = String(b.password ?? '');
      const acct = seed.demoAccounts.find((a) => a.email.toLowerCase() === email);
      if (!acct || password !== acct.password) fail(401, 'invalid_credentials', 'Email ou mot de passe incorrect.');
      const stored = currentUser();
      // Preserve the viewer's current locale/theme if one was already chosen.
      const user: SessionUser = { ...acct.user, locale: stored?.locale ?? acct.user.locale, theme: stored?.theme ?? acct.user.theme };
      setCurrentUser(user);
      return { user };
    }
    if (action === 'logout' && m === 'POST') {
      setCurrentUser(null);
      return { ok: true };
    }
    if (action === 'preferences' && m === 'PATCH') {
      const user = currentUser();
      if (!user) return { user: null };
      if (b.locale) user.locale = b.locale as Locale;
      if (b.theme) user.theme = b.theme as Theme;
      setCurrentUser(user);
      return { user };
    }
  }

  // ---- Lookups ----
  if (seg(0) === 'lookups') return seed.lookups;

  // ---- Dashboard ----
  if (seg(0) === 'dashboard') {
    const user = currentUser();
    const finance = user && financeVisible(user) ? seed.dashboard.finance : null;
    return { ...seed.dashboard, finance };
  }

  // ---- Finance ----
  if (seg(0) === 'finance') {
    const sub = seg(1);
    if (sub === 'overview') return seed.financeOverview;
    if (sub === 'bank') return { rows: bankState };
    if (sub === 'settlements') {
      if (seg(2) === 'build' && m === 'POST') {
        const farmerId = Number(b.farmer_id);
        const rate = Number(b.commission_rate ?? 0.08);
        const farmer = (store.farmers ?? []).find((f) => f.id === farmerId);
        if (!farmer) fail(400, 'invalid', 'Agriculteur introuvable pour ce règlement.');
        const gross = 1_500_000_00;
        const commission = Math.round(gross * rate);
        settlementsState.unshift({
          id: ++nextId,
          reference: `REG-${String(settlementsState.length + 1).padStart(4, '0')}`,
          farmer_id: farmerId,
          farmer_name: `${farmer!.first_name} ${farmer!.last_name}`,
          farmer_ref: farmer!.reference,
          gross_minor: gross,
          commission_minor: commission,
          net_payable_minor: gross - commission,
          paid_minor: 0,
          status: 'brouillon',
        });
        return { ok: true };
      }
      if (seg(2) && m === 'POST') {
        const sid = Number(seg(2));
        const s = settlementsState.find((x) => x.id === sid);
        if (!s) fail(404, 'not_found', 'Règlement introuvable.');
        if (seg(3) === 'approve') { s!.status = 'approuve'; return { ok: true }; }
        if (seg(3) === 'pay') { s!.status = 'paye'; s!.paid_minor = s!.net_payable_minor; return { ok: true }; }
      }
      return { rows: settlementsState };
    }
    if (sub === 'invoices') {
      const idSeg = seg(2);
      // Create a new invoice: totals are computed server-side from the lines.
      if (!idSeg && m === 'POST') {
        const counterparty = String(b.counterparty ?? '').trim();
        const rawLines = Array.isArray(b.lines) ? (b.lines as Record<string, unknown>[]) : [];
        const lines = rawLines
          .map((l) => {
            const quantity = Number(l.quantity ?? 0);
            const unitPrice = Math.round(Number(l.unit_price_minor ?? 0));
            return {
              label: String(l.label ?? '').trim(),
              quantity,
              unit: String(l.unit ?? 'u'),
              unit_price_minor: unitPrice,
              line_total_minor: Math.round(quantity * unitPrice),
            };
          })
          .filter((l) => l.label && l.quantity > 0 && l.unit_price_minor > 0);
        const fields: Record<string, string> = {};
        if (!counterparty) fields.counterparty = 'Le tiers est requis.';
        if (lines.length === 0) fields.lines = 'Ajoutez au moins une ligne valide (libellé, quantité et prix).';
        if (Object.keys(fields).length) fail(422, 'validation', 'Facture invalide.', fields);
        const subtotal = lines.reduce((s, l) => s + l.line_total_minor, 0);
        const taxRate = Math.max(0, Number(b.tax_rate ?? 0));
        const tax = Math.round(subtotal * taxRate);
        const total = subtotal + tax;
        const inv: Row = {
          id: ++nextId,
          reference: `FAC-${String(invoicesState.length + 1).padStart(4, '0')}`,
          counterparty,
          issue_date: String(b.issue_date ?? new Date().toISOString().slice(0, 10)),
          due_date: String(b.due_date ?? ''),
          subtotal_minor: subtotal,
          tax_rate: taxRate,
          tax_minor: tax,
          total_minor: total,
          paid_minor: 0,
          outstanding_minor: total,
          status: 'emise',
          lines,
          payments: [],
        };
        invoicesState.unshift(inv);
        return inv;
      }
      if (!idSeg) return { rows: invoicesState };
      const inv = invoicesState.find((x) => x.id === Number(idSeg));
      if (!inv) fail(404, 'not_found', 'Facture introuvable.');
      // Record a payment against the invoice — never over-allocate.
      if (seg(3) === 'payment' && m === 'POST') {
        const amount = Math.round(Number(b.amount_minor ?? 0));
        const outstanding = Number(inv!.outstanding_minor);
        if (amount <= 0) fail(422, 'validation', 'Le montant doit être positif.', { amount_minor: 'Montant invalide.' });
        if (amount > outstanding) {
          fail(422, 'over_allocation', `Le paiement dépasse le reste dû (${(outstanding / 100).toLocaleString('fr-DZ')} DZD).`, { amount_minor: 'Supérieur au reste dû.' });
        }
        inv!.paid_minor = Number(inv!.paid_minor) + amount;
        inv!.outstanding_minor = Number(inv!.total_minor) - Number(inv!.paid_minor);
        inv!.status = inv!.outstanding_minor === 0 ? 'payee' : 'partiellement_payee';
        (inv!.payments as unknown[]).push({ date: new Date().toISOString().slice(0, 10), amount_minor: amount, method: String(b.method ?? 'especes') });
        return inv;
      }
      return inv; // detail
    }
    if (sub === 'expenses') return { rows: seed.expenses };
    if (sub === 'budgets') return { rows: seed.budgets };
    if (sub === 'transfer' && m === 'POST') {
      const amount = Number(b.amount_minor ?? 0);
      const fee = Number(b.fee_minor ?? 0);
      const src = (b.from_type === 'bank' ? bankState : cashState).find((x) => x.id === Number(b.from_id));
      const dst = (b.to_type === 'bank' ? bankState : cashState).find((x) => x.id === Number(b.to_id));
      if (!src || !dst) fail(400, 'invalid', 'Compte source ou destination invalide.');
      const srcKey = b.from_type === 'bank' ? 'book_balance_minor' : 'balance_minor';
      const dstKey = b.to_type === 'bank' ? 'book_balance_minor' : 'balance_minor';
      src![srcKey] = Number(src![srcKey]) - amount - fee;
      dst![dstKey] = Number(dst![dstKey]) + amount;
      return { ok: true };
    }
    if (sub === 'cash') {
      const idSeg = seg(2);
      if (!idSeg) return { rows: cashState };
      const id = Number(idSeg);
      const reg = cashState.find((x) => x.id === id);
      if (!reg) fail(404, 'not_found', 'Caisse introuvable.');
      const action = seg(3);
      if (action && m === 'POST') {
        const amount = Number(b.amount_minor ?? 0);
        if (action === 'receipt') reg!.balance_minor = Number(reg!.balance_minor) + amount;
        else if (action === 'expense') reg!.balance_minor = Number(reg!.balance_minor) - amount;
        return { ok: true };
      }
      const detail = seed.cashJournal(id);
      detail.register.balance_minor = Number(reg!.balance_minor);
      return detail;
    }
  }

  // ---- Control center (aggregated approvals + alerts, deep links) ----
  if (seg(0) === 'control-center') {
    const q2 = (store.quotations ?? []);
    const st = (store.studies ?? []);
    const ct = (store.contracts ?? []);
    const pu = (store.purchases ?? []);
    const hr = (store.hr_attendance ?? []);
    const approvals = [
      ...q2.filter((r) => r.status === 'envoye').map((r) => ({ kind: 'Devis', label: `${r.reference} — ${r.counterparty}`, link: '/quotations' })),
      ...st.filter((r) => r.status === 'en_validation' || r.status === 'brouillon').map((r) => ({ kind: 'Étude', label: `${r.reference}`, link: '/studies' })),
      ...ct.filter((r) => r.status === 'en_validation' || r.status === 'attente_signature').map((r) => ({ kind: 'Contrat', label: `${r.reference}`, link: '/contracts' })),
      ...pu.filter((r) => r.status === 'demande').map((r) => ({ kind: 'Achat', label: `${r.reference} — ${r.supplier_name}`, link: '/purchases' })),
      ...hr.filter((r) => r.status === 'en_validation').map((r) => ({ kind: 'Congé', label: `${r.reference}`, link: '/hr/attendance' })),
      ...settlementsState.filter((r) => r.status === 'approuve').map((r) => ({ kind: 'Règlement', label: `${r.reference} — ${r.farmer_name}`, link: '/finance/settlements' })),
    ];
    return { alerts: seed.dashboard.alerts, approvals };
  }

  // ---- Calendar (dated events across modules) ----
  if (seg(0) === 'calendar') {
    const ev: { date: string; type: string; label: string; link: string }[] = [];
    for (const v of store.visits ?? []) if (v.scheduled_at) ev.push({ date: String(v.scheduled_at), type: 'visite', label: `${v.reference} — ${v.purpose}`, link: '/visits' });
    for (const c of store.consultations ?? []) if (c.scheduled_at) ev.push({ date: String(c.scheduled_at), type: 'consultation', label: `${c.reference} — ${c.subject}`, link: '/consultations' });
    for (const d of store.deliveries ?? []) if (d.planned_at) ev.push({ date: String(d.planned_at), type: 'livraison', label: `${d.reference} — ${d.destination}`, link: '/deliveries' });
    for (const o of store.orders ?? []) if (o.delivery_date) ev.push({ date: String(o.delivery_date), type: 'commande', label: `${o.reference} — ${o.client_name}`, link: '/orders' });
    for (const q2 of store.quotations ?? []) if (q2.validity_date) ev.push({ date: String(q2.validity_date), type: 'devis', label: `${q2.reference} — validité`, link: '/quotations' });
    for (const h of store.hr_attendance ?? []) if (h.type === 'conge' && h.start_date) ev.push({ date: String(h.start_date), type: 'conge', label: `${h.reference} — congé`, link: '/hr/attendance' });
    for (const inv of invoicesState) if (inv.due_date && inv.outstanding_minor && Number(inv.outstanding_minor) > 0) ev.push({ date: String(inv.due_date), type: 'echeance', label: `${inv.reference} — échéance`, link: '/finance/invoices' });
    ev.sort((a, b) => a.date.localeCompare(b.date));
    return { events: ev };
  }

  // ---- Matching workspace (farmer offers vs client demands) ----
  if (seg(0) === 'matching') {
    const offers = (store.offers ?? []).filter((o) => !o.archived_at);
    const demands = (store.demands ?? []).filter((d) => !d.archived_at);
    const farmerName = (id: unknown) => { const f = (store.farmers ?? []).find((x) => x.id === Number(id)); return f ? `${f.first_name} ${f.last_name}` : '—'; };
    const clientName = (id: unknown) => (store.clients ?? []).find((x) => x.id === Number(id))?.name ?? '—';
    const norm = (s: unknown) => String(s ?? '').toLowerCase();
    // Suggest matches when the demand label shares a keyword with an offer label.
    const suggestions = demands.flatMap((d) => {
      const dl = norm(d.label);
      const key = dl.split(/\s+/)[0] ?? '';
      return offers
        .filter((o) => (key !== '' && norm(o.label).includes(key)) || dl.includes(norm(o.label).split(/\s+/)[0] ?? '\u0000'))
        .map((o) => ({
          demand_ref: d.reference, demand_label: d.label, client: clientName(d.client_id), demand_qty: d.quantity, target_price_minor: d.target_price_minor,
          offer_ref: o.reference, offer_label: o.label, farmer: farmerName(o.farmer_id), offer_qty: o.quantity, offer_price_minor: o.proposed_price_minor, wilaya: o.wilaya,
          margin_minor: Number(d.target_price_minor ?? 0) - Number(o.proposed_price_minor ?? 0),
        }));
    });
    return {
      offers: offers.map((o) => ({ ...o, farmer_name: farmerName(o.farmer_id) })),
      demands: demands.map((d) => ({ ...d, client_name: clientName(d.client_id) })),
      suggestions,
    };
  }

  // ---- Reports ----
  if (seg(0) === 'reports') {
    if (seg(1) === 'catalog') return { reports: seed.reportsCatalog };
    const type = seg(1);
    if (type) {
      const result = seed.reportResult(type);
      if (query.get('format') === 'csv') {
        return { __csv: toCsv(result.report.columns, result.rows) };
      }
      return result;
    }
  }

  // ---- Portals ----
  if (seg(0) === 'portal') {
    const who = seg(1);
    const section = seg(2) ?? '';
    if (who === 'farmer') {
      if (section === 'overview') return seed.farmerPortal.overview;
      return { rows: (seed.farmerPortal as Record<string, unknown>)[section] ?? [] };
    }
    if (who === 'client') {
      if (section === 'overview') return seed.clientPortal.overview;
      return { rows: (seed.clientPortal as Record<string, unknown>)[section] ?? [] };
    }
  }

  // ---- Farmer dossier ----
  if (seg(0) === 'farmer-dossier' && seg(1)) return farmerDossier(Number(seg(1)));

  // ---- Settings ----
  if (seg(0) === 'settings') {
    if (m === 'PUT') { settingsState = { ...settingsState, ...(b as typeof settingsState) }; return { ok: true }; }
    return settingsState;
  }

  // ---- Audit ----
  if (seg(0) === 'audit') {
    const page = Number(query.get('page') ?? '1') || 1;
    const q = (query.get('q') ?? '').trim().toLowerCase();
    let rows = seed.auditLog;
    if (q) rows = rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)));
    const total = rows.length;
    return { rows: rows.slice((page - 1) * 25, page * 25), total };
  }

  // ---- Notifications ----
  if (seg(0) === 'notifications') {
    if (seg(1) === 'read-all' && m === 'POST') { notificationsState.forEach((n) => (n.is_read = 1)); return { ok: true }; }
    return { rows: notificationsState };
  }

  // ---- Employees: permissions + reset password ----
  if (seg(0) === 'employees' && seg(1)) {
    const id = Number(seg(1));
    if (seg(2) === 'permissions') {
      if (m === 'PUT') return { ok: true };
      return permResponse(id);
    }
    if (seg(2) === 'reset-password' && m === 'POST') {
      const tmp = `Temp-${Math.random().toString(36).slice(2, 8)}`;
      return { temporaryPassword: tmp };
    }
  }

  // ---- Generic CRUD over the master-data store ----
  const module = seg(0);
  const rows = module ? store[module] : undefined;
  if (rows && module) {
    const id = seg(1) ? Number(seg(1)) : null;
    const action = seg(2);

    if (m === 'GET' && id == null) return paginate(rows, query);
    if (m === 'GET' && id != null) {
      const row = rows.find((r) => r.id === id);
      if (!row) fail(404, 'not_found', 'Enregistrement introuvable.');
      return row;
    }
    if (m === 'POST' && id == null) {
      const row: Row = { id: ++nextId, reference: autoRef(module, rows.length + 1), status: defaultStatus(module), ...b };
      rows.unshift(row);
      return row;
    }
    if (m === 'PATCH' && id != null) {
      const row = rows.find((r) => r.id === id);
      if (!row) fail(404, 'not_found', 'Enregistrement introuvable.');
      Object.assign(row!, b);
      return row;
    }
    if (m === 'POST' && id != null && action === 'archive') {
      const row = rows.find((r) => r.id === id);
      if (row) row.archived_at = new Date().toISOString();
      return { ok: true };
    }
    if (m === 'POST' && id != null && action === 'restore') {
      const row = rows.find((r) => r.id === id);
      if (row) delete row.archived_at;
      return { ok: true };
    }
  }

  fail(404, 'not_found', `Ressource « ${path} » introuvable (mode démo).`);
}

function autoRef(module: string, n: number): string {
  const prefix = module.slice(0, 3).toUpperCase();
  return `${prefix}-${String(n).padStart(4, '0')}`;
}
function defaultStatus(module: string): string | undefined {
  const withStatus = ['farmers', 'clients', 'requests', 'visits', 'studies', 'contracts', 'projects', 'tasks', 'interventions', 'crops', 'harvests', 'offers', 'demands', 'deliveries'];
  if (module === 'contracts' || module === 'studies') return 'brouillon';
  if (withStatus.includes(module)) return 'nouvelle';
  return undefined;
}

/** CSV download helper used by `downloadFile`. */
export async function mockDownload(path: string): Promise<Blob> {
  const result = (await handle('GET', path)) as { __csv?: string };
  const csv = result.__csv ?? '';
  return new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8;' });
}

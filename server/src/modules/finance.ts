import { Router } from 'express';
import { z } from 'zod';
import { all, get } from '../db/connection.js';
import { ctx, HttpError } from '../http/context.js';
import { asyncHandler, validate } from '../http/helpers.js';
import { can } from '../permissions/service.js';
import { audit } from '../domain/audit.js';
import {
  accountBalanceByCode,
  accountBalanceMinor,
  accountFlowMinor,
  accountIdByCode,
  reverseTransaction,
} from '../domain/ledger.js';
import {
  bankBookBalanceMinor,
  cashBalanceMinor,
  recordCashExpense,
  recordCashReceipt,
  recordCashOpeningBalance,
  recordTransfer,
} from '../domain/cash.js';
import { buildSettlement, approveSettlement, paySettlement, eligibleAllocations } from '../domain/settlement.js';
import type { RequestContext } from '../http/context.js';

const router = Router();

function todayAlg(): string {
  // Africa/Algiers is UTC+1 year-round (no DST).
  return new Date(Date.now() + 3600_000).toISOString().slice(0, 10);
}

/** A worker may operate a register if scope is all, or the register is granted. */
function assertCanOperateRegister(c: RequestContext, registerId: number, permKey: string): void {
  if (!can(c.user.accountType, c.perms, permKey)) throw new HttpError(403, 'forbidden', 'Accès refusé');
  if (c.user.accountType === 'ADMIN') return;
  const scope = c.perms.get(permKey)?.scope ?? 'none';
  if (scope === 'all') return;
  const granted = get<{ x: number }>(
    `SELECT 1 AS x FROM cash_register_access WHERE user_id = ? AND cash_register_id = ?`,
    [c.user.id, registerId],
  );
  if (!granted) throw new HttpError(403, 'forbidden', 'Caisse non autorisée');
}

function assertFinanceView(c: RequestContext): void {
  if (!can(c.user.accountType, c.perms, 'finance_overview.view_balance') && !can(c.user.accountType, c.perms, 'finance_cash.view_balance')) {
    throw new HttpError(403, 'forbidden', 'Accès refusé');
  }
}

// --- Treasury overview ------------------------------------------------------
router.get(
  '/overview',
  asyncHandler((req, res) => {
    const c = ctx(req);
    assertFinanceView(c);
    const asOf = typeof req.query.asOf === 'string' ? req.query.asOf : todayAlg();
    const from = typeof req.query.from === 'string' ? req.query.from : `${asOf.slice(0, 4)}-01-01`;
    const to = typeof req.query.to === 'string' ? req.query.to : asOf;

    const registers = all<{ id: number; account_id: number }>(`SELECT id, account_id FROM cash_registers WHERE archived_at IS NULL`);
    const banks = all<{ id: number; account_id: number }>(`SELECT id, account_id FROM bank_accounts WHERE archived_at IS NULL`);
    const cashTotal = registers.reduce((a, r) => a + accountBalanceMinor(r.account_id, asOf), 0);
    const bankTotal = banks.reduce((a, b) => a + accountBalanceMinor(b.account_id, asOf), 0);

    const incomeId = (code: string) => accountIdByCode(code);
    const commissionIncome = -accountFlowMinor(incomeId('COMMISSION_INCOME'), from, to);
    const salesIncome = -accountFlowMinor(incomeId('SALES_INCOME'), from, to);
    const serviceIncome = -accountFlowMinor(incomeId('SERVICE_INCOME'), from, to);
    const operatingExpense = accountFlowMinor(incomeId('OPERATING_EXPENSE'), from, to);
    const cogs = accountFlowMinor(incomeId('COGS'), from, to);
    const bankFees = accountFlowMinor(incomeId('BANK_FEES'), from, to);

    res.json({
      asOf,
      period: { from, to },
      treasury: {
        cash: cashTotal,
        bank: bankTotal,
        total: cashTotal + bankTotal,
      },
      receivables: accountBalanceByCode('AR', asOf),
      supplierPayables: accountBalanceByCode('AP', asOf),
      farmerPayables: accountBalanceByCode('FARMER_PAYABLE', asOf),
      customerDeposits: accountBalanceByCode('CUSTOMER_DEPOSIT', asOf),
      periodFlows: {
        commissionIncome,
        salesIncome,
        serviceIncome,
        totalIncome: commissionIncome + salesIncome + serviceIncome,
        operatingExpense,
        cogs,
        bankFees,
        totalExpense: operatingExpense + cogs + bankFees,
      },
    });
  }),
);

// --- Cash registers ---------------------------------------------------------
router.get(
  '/cash',
  asyncHandler((req, res) => {
    const c = ctx(req);
    assertFinanceView(c);
    const asOf = todayAlg();
    const registers = all<Record<string, unknown>>(`SELECT * FROM cash_registers WHERE archived_at IS NULL ORDER BY reference`);
    res.json({
      rows: registers.map((r) => ({ ...r, balance_minor: cashBalanceMinor(r.id as number, asOf) })),
    });
  }),
);

router.get(
  '/cash/:id',
  asyncHandler((req, res) => {
    const c = ctx(req);
    assertFinanceView(c);
    const id = Number(req.params.id);
    const reg = get<Record<string, unknown>>(`SELECT * FROM cash_registers WHERE id = ?`, [id]);
    if (!reg) throw new HttpError(404, 'not_found', 'Caisse introuvable');
    const accountId = reg.account_id as number;
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const journal = accountJournal(accountId, from, to);
    res.json({ register: { ...reg, balance_minor: cashBalanceMinor(id) }, journal });
  }),
);

const amountSchema = z.object({
  amount_minor: z.coerce.number().int().positive(),
  description: z.string().trim().optional(),
  category: z.string().trim().optional(),
  counter_account: z.string().trim().optional(),
  expense_account: z.string().trim().optional(),
  farmer_id: z.coerce.number().int().optional(),
  client_id: z.coerce.number().int().optional(),
  idempotency_key: z.string().optional(),
});

router.post(
  '/cash/:id/receipt',
  asyncHandler((req, res) => {
    const c = ctx(req);
    const id = Number(req.params.id);
    assertCanOperateRegister(c, id, 'finance_cash.create');
    const body = validate(amountSchema, req.body);
    const txId = recordCashReceipt({
      cashRegisterId: id,
      amountMinor: body.amount_minor,
      counterAccountCode: body.counter_account ?? 'SALES_INCOME',
      postingDate: todayAlg(),
      description: body.description,
      category: body.category,
      farmerId: body.farmer_id ?? null,
      clientId: body.client_id ?? null,
      createdBy: c.user.id,
      idempotencyKey: body.idempotency_key ?? null,
    });
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'cash_receipt', module: 'finance_cash', entity: 'financial_transaction', entityId: txId, summary: 'Encaissement' });
    res.status(201).json({ ok: true, transactionId: txId, balance_minor: cashBalanceMinor(id) });
  }),
);

router.post(
  '/cash/:id/expense',
  asyncHandler((req, res) => {
    const c = ctx(req);
    const id = Number(req.params.id);
    assertCanOperateRegister(c, id, 'finance_cash.create');
    const body = validate(amountSchema, req.body);
    const txId = recordCashExpense({
      cashRegisterId: id,
      amountMinor: body.amount_minor,
      expenseAccountCode: body.expense_account ?? 'OPERATING_EXPENSE',
      postingDate: todayAlg(),
      description: body.description,
      category: body.category,
      createdBy: c.user.id,
      idempotencyKey: body.idempotency_key ?? null,
    });
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'cash_expense', module: 'finance_cash', entity: 'financial_transaction', entityId: txId, summary: 'Décaissement' });
    res.status(201).json({ ok: true, transactionId: txId, balance_minor: cashBalanceMinor(id) });
  }),
);

router.post(
  '/cash/:id/open-balance',
  asyncHandler((req, res) => {
    const c = ctx(req);
    const id = Number(req.params.id);
    assertCanOperateRegister(c, id, 'finance_cash.create');
    const body = validate(z.object({ amount_minor: z.coerce.number().int().positive() }), req.body);
    const txId = recordCashOpeningBalance(id, body.amount_minor, todayAlg(), c.user.id);
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'cash_opening', module: 'finance_cash', entity: 'financial_transaction', entityId: txId });
    res.status(201).json({ ok: true, transactionId: txId, balance_minor: cashBalanceMinor(id) });
  }),
);

// --- Internal transfer ------------------------------------------------------
const transferSchema = z.object({
  from_type: z.enum(['cash', 'bank']),
  from_id: z.coerce.number().int(),
  to_type: z.enum(['cash', 'bank']),
  to_id: z.coerce.number().int(),
  amount_minor: z.coerce.number().int().positive(),
  fee_minor: z.coerce.number().int().nonnegative().optional(),
  idempotency_key: z.string().optional(),
});
router.post(
  '/transfer',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_cash.create') && !can(c.user.accountType, c.perms, 'finance_bank.create')) {
      throw new HttpError(403, 'forbidden', 'Accès refusé');
    }
    const body = validate(transferSchema, req.body);
    const result = recordTransfer({
      fromType: body.from_type,
      fromId: body.from_id,
      toType: body.to_type,
      toId: body.to_id,
      amountMinor: body.amount_minor,
      feeMinor: body.fee_minor ?? 0,
      transferDate: todayAlg(),
      createdBy: c.user.id,
      idempotencyKey: body.idempotency_key ?? null,
    });
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'transfer', module: 'finance_cash', entity: 'internal_transfer', entityId: result.transferId, summary: 'Transfert interne' });
    res.status(201).json({ ok: true, ...result });
  }),
);

router.post(
  '/transactions/:id/reverse',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_cash.reverse')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const id = Number(req.params.id);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : 'Correction';
    const reversalId = reverseTransaction(id, c.user.id, reason);
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'reverse', module: 'finance_cash', entity: 'financial_transaction', entityId: id, summary: `Contre-passation -> ${reversalId}` });
    res.json({ ok: true, reversalId });
  }),
);

// --- Bank accounts ----------------------------------------------------------
router.get(
  '/bank',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_bank.view_balance')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const asOf = todayAlg();
    const banks = all<Record<string, unknown>>(`SELECT id, reference, label, bank_name, account_id, statement_balance_minor, status FROM bank_accounts WHERE archived_at IS NULL`);
    res.json({
      rows: banks.map((b) => ({ ...b, book_balance_minor: bankBookBalanceMinor(b.id as number, asOf) })),
    });
  }),
);

router.get(
  '/bank/:id',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_bank.view_balance')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const id = Number(req.params.id);
    const bank = get<Record<string, unknown>>(`SELECT id, reference, label, bank_name, account_id, statement_balance_minor, status FROM bank_accounts WHERE id = ?`, [id]);
    if (!bank) throw new HttpError(404, 'not_found', 'Compte introuvable');
    const journal = accountJournal(bank.account_id as number, '', '');
    res.json({ account: { ...bank, book_balance_minor: bankBookBalanceMinor(id) }, journal });
  }),
);

// --- Farmer settlements -----------------------------------------------------
router.get(
  '/settlements',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_settlements.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const rows = all<Record<string, unknown>>(
      `SELECT s.*, (f.first_name || ' ' || f.last_name) AS farmer_name, f.reference AS farmer_ref
       FROM farmer_settlements s JOIN farmers f ON f.id = s.farmer_id ORDER BY s.created_at DESC LIMIT 200`,
    );
    res.json({ rows });
  }),
);

router.get(
  '/settlements/eligible/:farmerId',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_settlements.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    res.json({ allocations: eligibleAllocations(Number(req.params.farmerId)) });
  }),
);

router.post(
  '/settlements/build',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_settlements.create')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const body = validate(z.object({ farmer_id: z.coerce.number().int(), commission_rate: z.coerce.number().optional() }), req.body);
    const id = buildSettlement(body.farmer_id, { commissionRate: body.commission_rate, createdBy: c.user.id });
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'settlement_build', module: 'finance_settlements', entity: 'farmer_settlement', entityId: id });
    res.status(201).json({ ok: true, settlementId: id });
  }),
);

router.post(
  '/settlements/:id/approve',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_settlements.approve')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    approveSettlement(Number(req.params.id), c.user.id);
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'settlement_approve', module: 'finance_settlements', entity: 'farmer_settlement', entityId: Number(req.params.id) });
    res.json({ ok: true });
  }),
);

router.post(
  '/settlements/:id/pay',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_settlements.approve')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const body = validate(
      z.object({
        account_type: z.enum(['cash', 'bank']),
        cash_register_id: z.coerce.number().int().optional(),
        bank_account_id: z.coerce.number().int().optional(),
        idempotency_key: z.string().optional(),
      }),
      req.body,
    );
    const txId = paySettlement({
      settlementId: Number(req.params.id),
      accountType: body.account_type,
      cashRegisterId: body.cash_register_id,
      bankAccountId: body.bank_account_id,
      postedBy: c.user.id,
      idempotencyKey: body.idempotency_key ?? null,
    });
    audit({ actorId: c.user.id, actorName: c.user.fullName, action: 'settlement_pay', module: 'finance_settlements', entity: 'farmer_settlement', entityId: Number(req.params.id), summary: `Paiement règlement` });
    res.json({ ok: true, transactionId: txId });
  }),
);

// --- Read-only lists for invoices / expenses / budgets ----------------------
router.get(
  '/invoices',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_invoices.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    const rows = all<Record<string, unknown>>(
      `SELECT i.id, i.reference, i.invoice_type, COALESCE(cl.name, su.name, '—') AS counterparty,
              i.issue_date, i.due_date, i.total_minor, i.paid_minor, (i.total_minor - i.paid_minor) AS outstanding_minor, i.status
       FROM invoices i LEFT JOIN clients cl ON cl.id = i.client_id LEFT JOIN suppliers su ON su.id = i.supplier_id
       WHERE i.archived_at IS NULL ORDER BY i.created_at DESC LIMIT 300`,
    );
    res.json({ rows });
  }),
);
router.get(
  '/expenses',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_expenses.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    res.json({ rows: all(`SELECT * FROM expenses WHERE archived_at IS NULL ORDER BY created_at DESC LIMIT 300`) });
  }),
);
router.get(
  '/budgets',
  asyncHandler((req, res) => {
    const c = ctx(req);
    if (!can(c.user.accountType, c.perms, 'finance_budgets.view')) throw new HttpError(403, 'forbidden', 'Accès refusé');
    res.json({
      rows: all(`SELECT b.*, (b.planned_minor - b.actual_minor) AS remaining_minor, d.name_fr AS department FROM budgets b LEFT JOIN departments d ON d.id = b.department_id WHERE b.archived_at IS NULL ORDER BY b.created_at DESC`),
    });
  }),
);

// --- Transactions journal ---------------------------------------------------
router.get(
  '/transactions',
  asyncHandler((req, res) => {
    const c = ctx(req);
    assertFinanceView(c);
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    const where: string[] = [];
    const params: unknown[] = [];
    if (from) {
      where.push('posting_date >= ?');
      params.push(from);
    }
    if (to) {
      where.push('posting_date <= ?');
      params.push(to);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const rows = all<Record<string, unknown>>(
      `SELECT id, reference, origin, posting_date, description, amount_minor, status, category FROM financial_transactions ${whereSql} ORDER BY posting_date DESC, id DESC LIMIT 300`,
      params,
    );
    res.json({ rows });
  }),
);

/** Journal lines for a ledger account with running balance. */
function accountJournal(accountId: number, from: string, to: string): Record<string, unknown>[] {
  const where: string[] = ['l.account_id = ?', "t.status != 'annulee'"];
  const params: unknown[] = [accountId];
  if (from) {
    where.push('t.posting_date >= ?');
    params.push(from);
  }
  if (to) {
    where.push('t.posting_date <= ?');
    params.push(to);
  }
  const lines = all<{ id: number; reference: string; posting_date: string; description: string; debit_minor: number; credit_minor: number; category: string }>(
    `SELECT t.id, t.reference, t.posting_date, t.description, l.debit_minor, l.credit_minor, t.category
     FROM ledger_entry_lines l JOIN financial_transactions t ON t.id = l.transaction_id
     WHERE ${where.join(' AND ')}
     ORDER BY t.posting_date ASC, t.id ASC
     LIMIT 500`,
    params,
  );
  let running = 0;
  return lines.map((l) => {
    running += l.debit_minor - l.credit_minor;
    return { ...l, running_balance_minor: running };
  });
}

export default router;

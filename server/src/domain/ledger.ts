import { all, get, run, scalar, transaction } from '../db/connection.js';
import { nextRef } from './sequences.js';

/**
 * Double-entry ledger core (async over libSQL).
 *
 * Every money movement is a balanced `financial_transaction` made of
 * `ledger_entry_lines` where SUM(debit) === SUM(credit). Balances are always
 * DERIVED from posted lines — there are no mutable balance fields.
 *
 * Account natural signs:
 *   asset, expense   -> normal DEBIT  (balance = debit - credit)
 *   liability, income, equity -> normal CREDIT (balance = credit - debit)
 */

export interface LedgerLineInput {
  accountCode?: string;
  accountId?: number;
  debitMinor?: number;
  creditMinor?: number;
  memo?: string;
}

export interface PostTxInput {
  reference?: string;
  origin: string;
  postingDate: string;
  documentDate?: string;
  description?: string;
  lines: LedgerLineInput[];
  cashRegisterId?: number | null;
  bankAccountId?: number | null;
  farmerId?: number | null;
  clientId?: number | null;
  supplierId?: number | null;
  projectId?: number | null;
  invoiceId?: number | null;
  settlementId?: number | null;
  transferId?: number | null;
  category?: string | null;
  paymentMethod?: string | null;
  createdBy?: number | null;
  approvedBy?: number | null;
  postedBy?: number | null;
  status?: string;
  idempotencyKey?: string | null;
}

const accountCache = new Map<string, number>();

export async function accountIdByCode(code: string): Promise<number> {
  const cached = accountCache.get(code);
  if (cached !== undefined) return cached;
  const row = await get<{ id: number }>(`SELECT id FROM financial_accounts WHERE code = ?`, [code]);
  if (!row) throw new Error(`Unknown financial account code: ${code}`);
  accountCache.set(code, row.id);
  return row.id;
}

export function clearAccountCache(): void {
  accountCache.clear();
}

/** Post a balanced transaction atomically. Returns the transaction id. */
export async function postTransaction(input: PostTxInput): Promise<number> {
  return transaction(async () => {
    if (input.idempotencyKey) {
      const existing = await get<{ id: number }>(`SELECT id FROM financial_transactions WHERE idempotency_key = ?`, [input.idempotencyKey]);
      if (existing) return existing.id;
    }

    const lines: { accountId: number; debit: number; credit: number; memo: string | null }[] = [];
    for (const l of input.lines) {
      lines.push({
        accountId: l.accountId ?? (await accountIdByCode(l.accountCode as string)),
        debit: Math.max(0, Math.round(l.debitMinor ?? 0)),
        credit: Math.max(0, Math.round(l.creditMinor ?? 0)),
        memo: l.memo ?? null,
      });
    }

    const totalDebit = lines.reduce((a, l) => a + l.debit, 0);
    const totalCredit = lines.reduce((a, l) => a + l.credit, 0);
    if (totalDebit !== totalCredit) throw new Error(`Unbalanced transaction: debit ${totalDebit} != credit ${totalCredit}`);
    if (totalDebit === 0) throw new Error('Transaction has zero amount');
    for (const l of lines) {
      if (l.debit > 0 && l.credit > 0) throw new Error('A ledger line cannot be both debit and credit');
    }

    const reference = input.reference ?? (await nextRef('TRX'));
    const info = await run(
      `INSERT INTO financial_transactions
        (reference, origin, posting_date, document_date, description, amount_minor, status,
         cash_register_id, bank_account_id, farmer_id, client_id, supplier_id, project_id,
         invoice_id, settlement_id, transfer_id, category, payment_method,
         created_by, approved_by, posted_by, idempotency_key)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        reference,
        input.origin,
        input.postingDate,
        input.documentDate ?? input.postingDate,
        input.description ?? null,
        totalDebit,
        input.status ?? 'comptabilisee',
        input.cashRegisterId ?? null,
        input.bankAccountId ?? null,
        input.farmerId ?? null,
        input.clientId ?? null,
        input.supplierId ?? null,
        input.projectId ?? null,
        input.invoiceId ?? null,
        input.settlementId ?? null,
        input.transferId ?? null,
        input.category ?? null,
        input.paymentMethod ?? null,
        input.createdBy ?? null,
        input.approvedBy ?? null,
        input.postedBy ?? null,
        input.idempotencyKey ?? null,
      ],
    );
    const txId = info.lastInsertRowid;
    for (const l of lines) {
      await run(`INSERT INTO ledger_entry_lines (transaction_id, account_id, debit_minor, credit_minor, memo) VALUES (?,?,?,?,?)`, [txId, l.accountId, l.debit, l.credit, l.memo]);
    }
    return txId;
  });
}

/** Reverse a posted transaction with a mirror entry (original preserved). */
export async function reverseTransaction(txId: number, postedBy: number | null, reason: string): Promise<number> {
  return transaction(async () => {
    const tx = await get<Record<string, unknown>>(`SELECT * FROM financial_transactions WHERE id = ?`, [txId]);
    if (!tx) throw new Error('Transaction not found');
    if (tx.status === 'contrepassee') throw new Error('Transaction already reversed');
    const lines = await all<{ account_id: number; debit_minor: number; credit_minor: number }>(
      `SELECT account_id, debit_minor, credit_minor FROM ledger_entry_lines WHERE transaction_id = ?`,
      [txId],
    );
    const reversalId = await postTransaction({
      origin: `reversal:${tx.origin}`,
      postingDate: new Date().toISOString().slice(0, 10),
      description: `Contre-passation de ${tx.reference as string} — ${reason}`,
      cashRegisterId: (tx.cash_register_id as number) ?? null,
      bankAccountId: (tx.bank_account_id as number) ?? null,
      postedBy,
      lines: lines.map((l) => ({ accountId: l.account_id, debitMinor: l.credit_minor, creditMinor: l.debit_minor })),
    });
    // Keep the original's lines in the balance; the mirror nets it to zero.
    await run(`UPDATE financial_transactions SET status = 'contrepassee', reversed_by_tx = ? WHERE id = ?`, [reversalId, txId]);
    return reversalId;
  });
}

export async function accountBalanceDebitMinor(accountId: number, asOf?: string): Promise<number> {
  const dateClause = asOf ? `AND t.posting_date <= ?` : '';
  const params: unknown[] = [accountId];
  if (asOf) params.push(asOf);
  const row = await get<{ bal: number }>(
    `SELECT COALESCE(SUM(l.debit_minor - l.credit_minor), 0) AS bal
     FROM ledger_entry_lines l JOIN financial_transactions t ON t.id = l.transaction_id
     WHERE l.account_id = ? AND t.status != 'annulee' ${dateClause}`,
    params,
  );
  return row?.bal ?? 0;
}

export async function accountBalanceMinor(accountId: number, asOf?: string): Promise<number> {
  const acc = await get<{ type: string }>(`SELECT type FROM financial_accounts WHERE id = ?`, [accountId]);
  const raw = await accountBalanceDebitMinor(accountId, asOf);
  if (!acc) return raw;
  return (['liability', 'income', 'equity'].includes(acc.type) ? -raw : raw) || 0;
}

export async function accountBalanceByCode(code: string, asOf?: string): Promise<number> {
  return accountBalanceMinor(await accountIdByCode(code), asOf);
}

export async function sumBalancesByType(type: string, asOf?: string): Promise<number> {
  const dateClause = asOf ? `AND t.posting_date <= ?` : '';
  const params: unknown[] = [type];
  if (asOf) params.push(asOf);
  const val = await scalar<number>(
    `SELECT COALESCE(SUM(l.debit_minor - l.credit_minor), 0)
     FROM ledger_entry_lines l
     JOIN financial_transactions t ON t.id = l.transaction_id
     JOIN financial_accounts a ON a.id = l.account_id
     WHERE a.type = ? AND t.status != 'annulee' ${dateClause}`,
    params,
  );
  const raw = val ?? 0;
  return (['liability', 'income', 'equity'].includes(type) ? -raw : raw) || 0;
}

export async function accountFlowMinor(accountId: number, from: string, to: string): Promise<number> {
  const row = await get<{ bal: number }>(
    `SELECT COALESCE(SUM(l.debit_minor - l.credit_minor), 0) AS bal
     FROM ledger_entry_lines l JOIN financial_transactions t ON t.id = l.transaction_id
     WHERE l.account_id = ? AND t.status != 'annulee' AND t.posting_date >= ? AND t.posting_date <= ?`,
    [accountId, from, to],
  );
  return row?.bal ?? 0;
}

export async function ledgerIsBalanced(): Promise<boolean> {
  const row = await get<{ d: number; c: number }>(`SELECT COALESCE(SUM(debit_minor),0) AS d, COALESCE(SUM(credit_minor),0) AS c FROM ledger_entry_lines`);
  return (row?.d ?? 0) === (row?.c ?? 0);
}

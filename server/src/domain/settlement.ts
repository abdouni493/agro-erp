import { all, get, run, transaction } from '../db/connection.js';
import { applyRate } from '../../../shared/money.js';
import { postTransaction } from './ledger.js';
import { nextRef } from './sequences.js';

/**
 * Farmer settlement engine (spec §23.8).
 *
 * In the AGENCY model, money collected from customers for farmer-owned goods is
 * a LIABILITY (FARMER_PAYABLE), not company revenue. A settlement aggregates the
 * farmer's confirmed, delivered allocations, computes commission and net payable,
 * and — once approved and paid — moves FARMER_PAYABLE -> cash/bank.
 *
 * Double-settlement is impossible: `farmer_settlement_items.allocation_id` is
 * UNIQUE, so the same eligible allocation can never be settled twice, even under
 * concurrent requests (the INSERT fails on the second attempt).
 */

export interface AllocationRow {
  id: number;
  order_id: number;
  farmer_id: number;
  quantity: number;
  farmer_price_minor: number;
  confirmed: number;
  settled: number;
}

/** Eligible allocations: confirmed, not yet settled, and not in any settlement. */
export function eligibleAllocations(farmerId: number): AllocationRow[] {
  return all<AllocationRow>(
    `SELECT a.* FROM farmer_allocations a
     WHERE a.farmer_id = ? AND a.confirmed = 1 AND a.settled = 0
       AND a.id NOT IN (SELECT allocation_id FROM farmer_settlement_items)
     ORDER BY a.id`,
    [farmerId],
  );
}

export interface BuildSettlementOptions {
  commissionRate?: number; // fraction, e.g. 0.10
  deductionsMinor?: number;
  advancesMinor?: number;
  createdBy?: number | null;
}

/** Create a draft settlement for a farmer from eligible allocations. */
export function buildSettlement(farmerId: number, opts: BuildSettlementOptions = {}): number {
  const rate = opts.commissionRate ?? 0.1;
  const deductions = opts.deductionsMinor ?? 0;
  const advances = opts.advancesMinor ?? 0;

  return transaction(() => {
    const allocations = eligibleAllocations(farmerId);
    if (allocations.length === 0) throw new Error('No eligible allocations to settle');

    let gross = 0;
    let commission = 0;
    const items: { allocationId: number; gross: number; commission: number; net: number }[] = [];
    for (const a of allocations) {
      const lineGross = Math.round(a.farmer_price_minor * a.quantity);
      const lineCommission = applyRate(lineGross, rate);
      gross += lineGross;
      commission += lineCommission;
      items.push({
        allocationId: a.id,
        gross: lineGross,
        commission: lineCommission,
        net: lineGross - lineCommission,
      });
    }
    const net = gross - commission - deductions - advances;
    if (net < 0) throw new Error('Net payable is negative; adjust deductions/advances policy');

    const reference = nextRef('RGL');
    const info = run(
      `INSERT INTO farmer_settlements
        (reference, farmer_id, gross_minor, commission_minor, deductions_minor, advances_minor, net_payable_minor, status)
       VALUES (?,?,?,?,?,?,?, 'brouillon')`,
      [reference, farmerId, gross, commission, deductions, advances, net],
    );
    const settlementId = info.lastInsertRowid;
    for (const it of items) {
      // UNIQUE(allocation_id) guarantees no double-settlement.
      run(
        `INSERT INTO farmer_settlement_items (settlement_id, allocation_id, gross_minor, commission_minor, net_minor)
         VALUES (?,?,?,?,?)`,
        [settlementId, it.allocationId, it.gross, it.commission, it.net],
      );
    }
    return settlementId;
  });
}

export function approveSettlement(settlementId: number, userId: number): void {
  const s = get<{ status: string }>(`SELECT status FROM farmer_settlements WHERE id = ?`, [settlementId]);
  if (!s) throw new Error('Settlement not found');
  if (s.status !== 'brouillon') throw new Error('Only draft settlements can be approved');
  run(`UPDATE farmer_settlements SET status = 'approuve', approved_by = ?, updated_at = datetime('now') WHERE id = ?`, [
    userId,
    settlementId,
  ]);
}

export interface PaySettlementInput {
  settlementId: number;
  accountType: 'cash' | 'bank';
  cashRegisterId?: number;
  bankAccountId?: number;
  bankLedgerCode?: string;
  postedBy?: number | null;
  postingDate?: string;
  idempotencyKey?: string | null;
}

/**
 * Pay a farmer settlement: debit FARMER_PAYABLE, credit the treasury account.
 * Marks allocations settled. Blocked if already paid.
 */
export function paySettlement(input: PaySettlementInput): number {
  return transaction(() => {
    const s = get<{ status: string; net_payable_minor: number; farmer_id: number }>(
      `SELECT status, net_payable_minor, farmer_id FROM farmer_settlements WHERE id = ?`,
      [input.settlementId],
    );
    if (!s) throw new Error('Settlement not found');
    if (s.status === 'paye') throw new Error('Settlement already paid');
    if (s.status !== 'approuve') throw new Error('Settlement must be approved before payment');

    const creditLine =
      input.accountType === 'cash'
        ? { accountId: cashLedgerId(input.cashRegisterId!), creditMinor: s.net_payable_minor }
        : { accountId: bankLedgerId(input.bankAccountId!), creditMinor: s.net_payable_minor };

    const txId = postTransaction({
      origin: 'settlement',
      postingDate: input.postingDate ?? new Date().toISOString().slice(0, 10),
      description: `Règlement agriculteur`,
      category: 'reglement_agriculteur',
      settlementId: input.settlementId,
      farmerId: s.farmer_id,
      cashRegisterId: input.accountType === 'cash' ? input.cashRegisterId ?? null : null,
      bankAccountId: input.accountType === 'bank' ? input.bankAccountId ?? null : null,
      postedBy: input.postedBy ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      lines: [{ accountCode: 'FARMER_PAYABLE', debitMinor: s.net_payable_minor }, creditLine],
    });

    run(
      `UPDATE farmer_settlements SET status = 'paye', paid_minor = net_payable_minor, transaction_id = ?, updated_at = datetime('now') WHERE id = ?`,
      [txId, input.settlementId],
    );
    run(
      `UPDATE farmer_allocations SET settled = 1
       WHERE id IN (SELECT allocation_id FROM farmer_settlement_items WHERE settlement_id = ?)`,
      [input.settlementId],
    );
    return txId;
  });
}

function cashLedgerId(cashRegisterId: number): number {
  const row = get<{ account_id: number }>(`SELECT account_id FROM cash_registers WHERE id = ?`, [cashRegisterId]);
  if (!row?.account_id) throw new Error('Cash register has no ledger account');
  return row.account_id;
}
function bankLedgerId(bankAccountId: number): number {
  const row = get<{ account_id: number }>(`SELECT account_id FROM bank_accounts WHERE id = ?`, [bankAccountId]);
  if (!row?.account_id) throw new Error('Bank account has no ledger account');
  return row.account_id;
}

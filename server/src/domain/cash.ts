import { get, run, transaction } from '../db/connection.js';
import { accountBalanceMinor, postTransaction, type LedgerLineInput } from './ledger.js';
import { nextRef } from './sequences.js';

/** Resolve the ledger account id backing a cash register. */
function cashAccountId(cashRegisterId: number): number {
  const row = get<{ account_id: number }>(
    `SELECT account_id FROM cash_registers WHERE id = ?`,
    [cashRegisterId],
  );
  if (!row?.account_id) throw new Error('Cash register has no ledger account');
  return row.account_id;
}

function bankAccountLedgerId(bankAccountId: number): number {
  const row = get<{ account_id: number }>(
    `SELECT account_id FROM bank_accounts WHERE id = ?`,
    [bankAccountId],
  );
  if (!row?.account_id) throw new Error('Bank account has no ledger account');
  return row.account_id;
}

export function cashBalanceMinor(cashRegisterId: number, asOf?: string): number {
  return accountBalanceMinor(cashAccountId(cashRegisterId), asOf);
}

export function bankBookBalanceMinor(bankAccountId: number, asOf?: string): number {
  return accountBalanceMinor(bankAccountLedgerId(bankAccountId), asOf);
}

export interface ReceiptInput {
  cashRegisterId: number;
  amountMinor: number;
  counterAccountCode: string; // what the cash is received against (income/AR/farmer_payable...)
  postingDate: string;
  description?: string;
  category?: string;
  paymentMethod?: string;
  farmerId?: number | null;
  clientId?: number | null;
  createdBy?: number | null;
  idempotencyKey?: string | null;
}

/** Encaissement: debit cash, credit the counter account. */
export function recordCashReceipt(input: ReceiptInput): number {
  if (input.amountMinor <= 0) throw new Error('Amount must be positive');
  return postTransaction({
    origin: 'cash',
    postingDate: input.postingDate,
    description: input.description ?? 'Encaissement',
    category: input.category ?? 'encaissement',
    paymentMethod: input.paymentMethod ?? 'especes',
    cashRegisterId: input.cashRegisterId,
    farmerId: input.farmerId ?? null,
    clientId: input.clientId ?? null,
    createdBy: input.createdBy ?? null,
    idempotencyKey: input.idempotencyKey ?? null,
    lines: [
      { accountId: cashAccountId(input.cashRegisterId), debitMinor: input.amountMinor },
      { accountCode: input.counterAccountCode, creditMinor: input.amountMinor },
    ],
  });
}

export interface ExpenseInput {
  cashRegisterId: number;
  amountMinor: number;
  expenseAccountCode: string;
  postingDate: string;
  description?: string;
  category?: string;
  allowOverdraft?: boolean;
  createdBy?: number | null;
  idempotencyKey?: string | null;
}

/** Décaissement: credit cash, debit the expense account. Blocks overdraft by default. */
export function recordCashExpense(input: ExpenseInput): number {
  if (input.amountMinor <= 0) throw new Error('Amount must be positive');
  return transaction(() => {
    const balance = cashBalanceMinor(input.cashRegisterId);
    if (!input.allowOverdraft && balance < input.amountMinor) {
      throw new Error('Insufficient cash balance (overdraft not allowed)');
    }
    return postTransaction({
      origin: 'cash',
      postingDate: input.postingDate,
      description: input.description ?? 'Décaissement',
      category: input.category ?? 'decaissement',
      paymentMethod: 'especes',
      cashRegisterId: input.cashRegisterId,
      createdBy: input.createdBy ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      lines: [
        { accountCode: input.expenseAccountCode, debitMinor: input.amountMinor },
        { accountId: cashAccountId(input.cashRegisterId), creditMinor: input.amountMinor },
      ],
    });
  });
}

export interface TransferInput {
  fromType: 'cash' | 'bank';
  fromId: number;
  toType: 'cash' | 'bank';
  toId: number;
  amountMinor: number;
  feeMinor?: number;
  transferDate: string;
  createdBy?: number | null;
  idempotencyKey?: string | null;
}

/**
 * Internal transfer between treasury accounts. The PRINCIPAL creates no income
 * or expense — total treasury is unchanged. A fee (if any) is a bank expense.
 * Both legs are posted in a single balanced transaction.
 */
export function recordTransfer(input: TransferInput): { transactionId: number; transferId: number } {
  const fee = input.feeMinor ?? 0;
  if (input.amountMinor <= 0) throw new Error('Transfer amount must be positive');
  if (input.fromType === input.toType && input.fromId === input.toId) {
    throw new Error('Source and destination must be different');
  }
  const srcAccount = input.fromType === 'cash' ? cashAccountId(input.fromId) : bankAccountLedgerId(input.fromId);
  const dstAccount = input.toType === 'cash' ? cashAccountId(input.toId) : bankAccountLedgerId(input.toId);

  return transaction(() => {
    // Balance check on the source.
    const srcBalance = accountBalanceMinor(srcAccount);
    if (srcBalance < input.amountMinor + fee) {
      throw new Error('Insufficient source balance for transfer');
    }

    const lines: LedgerLineInput[] = [
      // Move the principal: destination asset up, source asset down.
      { accountId: dstAccount, debitMinor: input.amountMinor },
      { accountId: srcAccount, creditMinor: input.amountMinor },
    ];
    if (fee > 0) {
      lines.push({ accountCode: 'BANK_FEES', debitMinor: fee });
      lines.push({ accountId: srcAccount, creditMinor: fee });
    }

    const reference = nextRef('VIR');
    const txId = postTransaction({
      origin: 'transfer',
      postingDate: input.transferDate,
      description: `Transfert interne ${reference}`,
      category: 'transfert',
      cashRegisterId: input.fromType === 'cash' ? input.fromId : input.toType === 'cash' ? input.toId : null,
      bankAccountId: input.fromType === 'bank' ? input.fromId : input.toType === 'bank' ? input.toId : null,
      createdBy: input.createdBy ?? null,
      idempotencyKey: input.idempotencyKey ?? null,
      lines,
    });

    const info = run(
      `INSERT INTO internal_transfers (reference, from_type, from_id, to_type, to_id, amount_minor, fee_minor, transfer_date, transaction_id, status)
       VALUES (?,?,?,?,?,?,?,?,?, 'comptabilise')`,
      [
        reference,
        input.fromType,
        input.fromId,
        input.toType,
        input.toId,
        input.amountMinor,
        fee,
        input.transferDate,
        txId,
      ],
    );
    run(`UPDATE financial_transactions SET transfer_id = ? WHERE id = ?`, [info.lastInsertRowid, txId]);
    return { transactionId: txId, transferId: info.lastInsertRowid };
  });
}

/** Opening balance recorded as an authorized posted transaction (not a free field). */
export function recordCashOpeningBalance(
  cashRegisterId: number,
  amountMinor: number,
  postingDate: string,
  createdBy?: number | null,
): number {
  if (amountMinor === 0) throw new Error('Opening balance is zero');
  return postTransaction({
    origin: 'opening',
    postingDate,
    description: 'Solde d\'ouverture de caisse',
    category: 'ouverture',
    cashRegisterId,
    createdBy: createdBy ?? null,
    lines: [
      { accountId: cashAccountId(cashRegisterId), debitMinor: amountMinor },
      { accountCode: 'OPENING_EQUITY', creditMinor: amountMinor },
    ],
  });
}

export function recordBankOpeningBalance(
  bankAccountId: number,
  amountMinor: number,
  postingDate: string,
): number {
  if (amountMinor === 0) throw new Error('Opening balance is zero');
  return postTransaction({
    origin: 'opening',
    postingDate,
    description: 'Solde d\'ouverture bancaire',
    category: 'ouverture',
    bankAccountId,
    lines: [
      { accountId: bankAccountLedgerId(bankAccountId), debitMinor: amountMinor },
      { accountCode: 'OPENING_EQUITY', creditMinor: amountMinor },
    ],
  });
}

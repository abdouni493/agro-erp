import { get, run, transaction } from '../db/connection.js';
import { accountBalanceMinor, postTransaction, type LedgerLineInput } from './ledger.js';
import { nextRef } from './sequences.js';

async function cashAccountId(cashRegisterId: number): Promise<number> {
  const row = await get<{ account_id: number }>(`SELECT account_id FROM cash_registers WHERE id = ?`, [cashRegisterId]);
  if (!row?.account_id) throw new Error('Cash register has no ledger account');
  return row.account_id;
}

async function bankAccountLedgerId(bankAccountId: number): Promise<number> {
  const row = await get<{ account_id: number }>(`SELECT account_id FROM bank_accounts WHERE id = ?`, [bankAccountId]);
  if (!row?.account_id) throw new Error('Bank account has no ledger account');
  return row.account_id;
}

export async function cashBalanceMinor(cashRegisterId: number, asOf?: string): Promise<number> {
  return accountBalanceMinor(await cashAccountId(cashRegisterId), asOf);
}

export async function bankBookBalanceMinor(bankAccountId: number, asOf?: string): Promise<number> {
  return accountBalanceMinor(await bankAccountLedgerId(bankAccountId), asOf);
}

export interface ReceiptInput {
  cashRegisterId: number;
  amountMinor: number;
  counterAccountCode: string;
  postingDate: string;
  description?: string;
  category?: string;
  paymentMethod?: string;
  farmerId?: number | null;
  clientId?: number | null;
  createdBy?: number | null;
  idempotencyKey?: string | null;
}

export async function recordCashReceipt(input: ReceiptInput): Promise<number> {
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
      { accountId: await cashAccountId(input.cashRegisterId), debitMinor: input.amountMinor },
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

export async function recordCashExpense(input: ExpenseInput): Promise<number> {
  if (input.amountMinor <= 0) throw new Error('Amount must be positive');
  return transaction(async () => {
    const balance = await cashBalanceMinor(input.cashRegisterId);
    if (!input.allowOverdraft && balance < input.amountMinor) throw new Error('Insufficient cash balance (overdraft not allowed)');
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
        { accountId: await cashAccountId(input.cashRegisterId), creditMinor: input.amountMinor },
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

export async function recordTransfer(input: TransferInput): Promise<{ transactionId: number; transferId: number }> {
  const fee = input.feeMinor ?? 0;
  if (input.amountMinor <= 0) throw new Error('Transfer amount must be positive');
  if (input.fromType === input.toType && input.fromId === input.toId) throw new Error('Source and destination must be different');
  const srcAccount = input.fromType === 'cash' ? await cashAccountId(input.fromId) : await bankAccountLedgerId(input.fromId);
  const dstAccount = input.toType === 'cash' ? await cashAccountId(input.toId) : await bankAccountLedgerId(input.toId);

  return transaction(async () => {
    const srcBalance = await accountBalanceMinor(srcAccount);
    if (srcBalance < input.amountMinor + fee) throw new Error('Insufficient source balance for transfer');

    const lines: LedgerLineInput[] = [
      { accountId: dstAccount, debitMinor: input.amountMinor },
      { accountId: srcAccount, creditMinor: input.amountMinor },
    ];
    if (fee > 0) {
      lines.push({ accountCode: 'BANK_FEES', debitMinor: fee });
      lines.push({ accountId: srcAccount, creditMinor: fee });
    }

    const reference = await nextRef('VIR');
    const txId = await postTransaction({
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

    const info = await run(
      `INSERT INTO internal_transfers (reference, from_type, from_id, to_type, to_id, amount_minor, fee_minor, transfer_date, transaction_id, status)
       VALUES (?,?,?,?,?,?,?,?,?, 'comptabilise')`,
      [reference, input.fromType, input.fromId, input.toType, input.toId, input.amountMinor, fee, input.transferDate, txId],
    );
    await run(`UPDATE financial_transactions SET transfer_id = ? WHERE id = ?`, [info.lastInsertRowid, txId]);
    return { transactionId: txId, transferId: info.lastInsertRowid };
  });
}

export async function recordCashOpeningBalance(cashRegisterId: number, amountMinor: number, postingDate: string, createdBy?: number | null): Promise<number> {
  if (amountMinor === 0) throw new Error('Opening balance is zero');
  return postTransaction({
    origin: 'opening',
    postingDate,
    description: "Solde d'ouverture de caisse",
    category: 'ouverture',
    cashRegisterId,
    createdBy: createdBy ?? null,
    lines: [
      { accountId: await cashAccountId(cashRegisterId), debitMinor: amountMinor },
      { accountCode: 'OPENING_EQUITY', creditMinor: amountMinor },
    ],
  });
}

export async function recordBankOpeningBalance(bankAccountId: number, amountMinor: number, postingDate: string): Promise<number> {
  if (amountMinor === 0) throw new Error('Opening balance is zero');
  return postTransaction({
    origin: 'opening',
    postingDate,
    description: "Solde d'ouverture bancaire",
    category: 'ouverture',
    bankAccountId,
    lines: [
      { accountId: await bankAccountLedgerId(bankAccountId), debitMinor: amountMinor },
      { accountCode: 'OPENING_EQUITY', creditMinor: amountMinor },
    ],
  });
}

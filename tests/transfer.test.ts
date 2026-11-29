import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, seedAccounts, makeCashRegister, makeBankAccount } from './helpers.js';
import { recordTransfer, recordCashOpeningBalance, recordBankOpeningBalance, cashBalanceMinor, bankBookBalanceMinor } from '../server/src/domain/cash.js';
import { sumBalancesByType, ledgerIsBalanced } from '../server/src/domain/ledger.js';
import { toMinor } from '../shared/money.js';

let cash: number;
let bank: number;

beforeAll(() => {
  freshDb();
  seedAccounts();
  cash = makeCashRegister('C1');
  bank = makeBankAccount('B1');
  recordCashOpeningBalance(cash, toMinor(100000), '2026-01-01');
  recordBankOpeningBalance(bank, toMinor(200000), '2026-01-01');
});

describe('internal transfer (spec §23.4)', () => {
  it('moves the principal without changing total treasury or creating income/expense', () => {
    const totalBefore = cashBalanceMinor(cash) + bankBookBalanceMinor(bank);
    recordTransfer({ fromType: 'cash', fromId: cash, toType: 'bank', toId: bank, amountMinor: toMinor(40000), transferDate: '2026-01-05' });

    // Spec example: 100,000 -> 60,000 cash and 200,000 -> 240,000 bank.
    expect(cashBalanceMinor(cash)).toBe(toMinor(60000));
    expect(bankBookBalanceMinor(bank)).toBe(toMinor(240000));
    expect(cashBalanceMinor(cash) + bankBookBalanceMinor(bank)).toBe(totalBefore);

    // No revenue and no expense from the principal.
    expect(sumBalancesByType('income')).toBe(0);
    expect(sumBalancesByType('expense')).toBe(0);
    expect(ledgerIsBalanced()).toBe(true);
  });

  it('records a transfer fee as a bank expense (not part of the principal)', () => {
    recordTransfer({ fromType: 'cash', fromId: cash, toType: 'bank', toId: bank, amountMinor: toMinor(1000), feeMinor: toMinor(50), transferDate: '2026-01-06' });
    expect(sumBalancesByType('expense')).toBe(toMinor(50)); // only the fee
    expect(ledgerIsBalanced()).toBe(true);
  });

  it('refuses a transfer that exceeds the source balance', () => {
    expect(() => recordTransfer({ fromType: 'cash', fromId: cash, toType: 'bank', toId: bank, amountMinor: toMinor(10_000_000), transferDate: '2026-01-07' })).toThrow(/Insufficient/);
  });

  it('refuses a same-account transfer', () => {
    expect(() => recordTransfer({ fromType: 'cash', fromId: cash, toType: 'cash', toId: cash, amountMinor: toMinor(10), transferDate: '2026-01-07' })).toThrow(/different/);
  });
});

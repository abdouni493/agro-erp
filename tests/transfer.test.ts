import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, seedAccounts, makeCashRegister, makeBankAccount } from './helpers.js';
import { recordTransfer, recordCashOpeningBalance, recordBankOpeningBalance, cashBalanceMinor, bankBookBalanceMinor } from '../server/src/domain/cash.js';
import { sumBalancesByType, ledgerIsBalanced } from '../server/src/domain/ledger.js';
import { toMinor } from '../shared/money.js';

let cash: number;
let bank: number;

beforeAll(async () => {
  await freshDb();
  await seedAccounts();
  cash = await makeCashRegister('C1');
  bank = await makeBankAccount('B1');
  await recordCashOpeningBalance(cash, toMinor(100000), '2026-01-01');
  await recordBankOpeningBalance(bank, toMinor(200000), '2026-01-01');
});

describe('internal transfer (spec §23.4)', () => {
  it('moves the principal without changing total treasury or creating income/expense', async () => {
    const totalBefore = (await cashBalanceMinor(cash)) + (await bankBookBalanceMinor(bank));
    await recordTransfer({ fromType: 'cash', fromId: cash, toType: 'bank', toId: bank, amountMinor: toMinor(40000), transferDate: '2026-01-05' });

    expect(await cashBalanceMinor(cash)).toBe(toMinor(60000));
    expect(await bankBookBalanceMinor(bank)).toBe(toMinor(240000));
    expect((await cashBalanceMinor(cash)) + (await bankBookBalanceMinor(bank))).toBe(totalBefore);

    expect(await sumBalancesByType('income')).toBe(0);
    expect(await sumBalancesByType('expense')).toBe(0);
    expect(await ledgerIsBalanced()).toBe(true);
  });

  it('records a transfer fee as a bank expense (not part of the principal)', async () => {
    await recordTransfer({ fromType: 'cash', fromId: cash, toType: 'bank', toId: bank, amountMinor: toMinor(1000), feeMinor: toMinor(50), transferDate: '2026-01-06' });
    expect(await sumBalancesByType('expense')).toBe(toMinor(50));
    expect(await ledgerIsBalanced()).toBe(true);
  });

  it('refuses a transfer that exceeds the source balance', async () => {
    await expect(recordTransfer({ fromType: 'cash', fromId: cash, toType: 'bank', toId: bank, amountMinor: toMinor(10_000_000), transferDate: '2026-01-07' })).rejects.toThrow(/Insufficient/);
  });

  it('refuses a same-account transfer', async () => {
    await expect(recordTransfer({ fromType: 'cash', fromId: cash, toType: 'cash', toId: cash, amountMinor: toMinor(10), transferDate: '2026-01-07' })).rejects.toThrow(/different/);
  });
});

import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, seedAccounts } from './helpers.js';
import { postTransaction, reverseTransaction, accountBalanceByCode, ledgerIsBalanced } from '../server/src/domain/ledger.js';

beforeAll(async () => {
  await freshDb();
  await seedAccounts();
});

describe('double-entry ledger', () => {
  it('rejects an unbalanced transaction', async () => {
    await expect(
      postTransaction({
        origin: 'test',
        postingDate: '2026-01-01',
        lines: [
          { accountCode: 'AR', debitMinor: 1000 },
          { accountCode: 'SALES_INCOME', creditMinor: 900 },
        ],
      }),
    ).rejects.toThrow(/Unbalanced/);
  });

  it('rejects a zero-amount transaction', async () => {
    await expect(postTransaction({ origin: 'test', postingDate: '2026-01-01', lines: [] })).rejects.toThrow(/zero amount/);
  });

  it('posts a balanced transaction and derives balances', async () => {
    await postTransaction({
      origin: 'invoice',
      postingDate: '2026-01-02',
      lines: [
        { accountCode: 'AR', debitMinor: 119000 },
        { accountCode: 'SALES_INCOME', creditMinor: 100000 },
        { accountCode: 'OPENING_EQUITY', creditMinor: 19000 },
      ],
    });
    expect(await accountBalanceByCode('AR')).toBe(119000);
    expect(await accountBalanceByCode('SALES_INCOME')).toBe(100000);
    expect(await ledgerIsBalanced()).toBe(true);
  });

  it('is idempotent on a repeated idempotency key', async () => {
    const key = 'unique-123';
    const a = await postTransaction({ origin: 'test', postingDate: '2026-01-03', idempotencyKey: key, lines: [{ accountCode: 'AR', debitMinor: 500 }, { accountCode: 'SALES_INCOME', creditMinor: 500 }] });
    const b = await postTransaction({ origin: 'test', postingDate: '2026-01-03', idempotencyKey: key, lines: [{ accountCode: 'AR', debitMinor: 500 }, { accountCode: 'SALES_INCOME', creditMinor: 500 }] });
    expect(a).toBe(b);
  });

  it('reverses a transaction while preserving the original and staying balanced', async () => {
    const tx = await postTransaction({ origin: 'cash', postingDate: '2026-01-04', lines: [{ accountCode: 'OPERATING_EXPENSE', debitMinor: 7000 }, { accountCode: 'AP', creditMinor: 7000 }] });
    const before = await accountBalanceByCode('OPERATING_EXPENSE');
    await reverseTransaction(tx, null, 'erreur de saisie');
    expect(await accountBalanceByCode('OPERATING_EXPENSE')).toBe(before - 7000);
    expect(await ledgerIsBalanced()).toBe(true);
  });
});

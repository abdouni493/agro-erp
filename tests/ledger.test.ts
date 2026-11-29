import { describe, it, expect, beforeAll } from 'vitest';
import { freshDb, seedAccounts } from './helpers.js';
import { postTransaction, reverseTransaction, accountBalanceByCode, ledgerIsBalanced } from '../server/src/domain/ledger.js';

beforeAll(() => {
  freshDb();
  seedAccounts();
});

describe('double-entry ledger', () => {
  it('rejects an unbalanced transaction', () => {
    expect(() =>
      postTransaction({
        origin: 'test',
        postingDate: '2026-01-01',
        lines: [
          { accountCode: 'AR', debitMinor: 1000 },
          { accountCode: 'SALES_INCOME', creditMinor: 900 },
        ],
      }),
    ).toThrow(/Unbalanced/);
  });

  it('rejects a zero-amount transaction', () => {
    expect(() => postTransaction({ origin: 'test', postingDate: '2026-01-01', lines: [] })).toThrow(/zero amount/);
  });

  it('posts a balanced transaction and derives balances', () => {
    postTransaction({
      origin: 'invoice',
      postingDate: '2026-01-02',
      lines: [
        { accountCode: 'AR', debitMinor: 119000 },
        { accountCode: 'SALES_INCOME', creditMinor: 100000 },
        { accountCode: 'OPENING_EQUITY', creditMinor: 19000 },
      ],
    });
    expect(accountBalanceByCode('AR')).toBe(119000);
    expect(accountBalanceByCode('SALES_INCOME')).toBe(100000); // income shown positive
    expect(ledgerIsBalanced()).toBe(true);
  });

  it('is idempotent on a repeated idempotency key', () => {
    const key = 'unique-123';
    const a = postTransaction({ origin: 'test', postingDate: '2026-01-03', idempotencyKey: key, lines: [{ accountCode: 'AR', debitMinor: 500 }, { accountCode: 'SALES_INCOME', creditMinor: 500 }] });
    const b = postTransaction({ origin: 'test', postingDate: '2026-01-03', idempotencyKey: key, lines: [{ accountCode: 'AR', debitMinor: 500 }, { accountCode: 'SALES_INCOME', creditMinor: 500 }] });
    expect(a).toBe(b); // same transaction returned, not double-posted
  });

  it('reverses a transaction while preserving the original and staying balanced', () => {
    const tx = postTransaction({ origin: 'cash', postingDate: '2026-01-04', lines: [{ accountCode: 'OPERATING_EXPENSE', debitMinor: 7000 }, { accountCode: 'AP', creditMinor: 7000 }] });
    const before = accountBalanceByCode('OPERATING_EXPENSE');
    reverseTransaction(tx, null, 'erreur de saisie');
    expect(accountBalanceByCode('OPERATING_EXPENSE')).toBe(before - 7000); // net cancelled
    expect(ledgerIsBalanced()).toBe(true);
  });
});

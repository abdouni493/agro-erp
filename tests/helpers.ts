import fs from 'node:fs';
import { closeDb, getDb, run } from '../server/src/db/connection.js';
import { migrate } from '../server/src/db/migrate.js';
import { config } from '../server/src/config.js';
import { clearAccountCache } from '../server/src/domain/ledger.js';

/** Reset to an empty, migrated database. Call in beforeAll of each test file. */
export function freshDb(): void {
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      fs.rmSync(config.databaseFile + suffix);
    } catch {
      /* ignore */
    }
  }
  getDb();
  migrate();
  clearAccountCache();
}

/** Insert the minimal chart of accounts the finance helpers reference. */
export function seedAccounts(): void {
  const acc = (code: string, type: string) => run(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,?)`, [code, code, code, type]);
  acc('AR', 'asset');
  acc('AP', 'liability');
  acc('FARMER_PAYABLE', 'liability');
  acc('COMMISSION_INCOME', 'income');
  acc('SALES_INCOME', 'income');
  acc('SERVICE_INCOME', 'income');
  acc('OPERATING_EXPENSE', 'expense');
  acc('COGS', 'expense');
  acc('BANK_FEES', 'expense');
  acc('OPENING_EQUITY', 'equity');
}

/** Create a cash register backed by a fresh asset account; returns its id. */
export function makeCashRegister(ref: string): number {
  const accId = run(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,'asset')`, [`CASH_${ref}`, ref, ref]).lastInsertRowid;
  return run(`INSERT INTO cash_registers (reference, label, account_id, status) VALUES (?,?,?,'ouverte')`, [ref, ref, accId]).lastInsertRowid;
}

export function makeBankAccount(ref: string): number {
  const accId = run(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,'asset')`, [`BANK_${ref}`, ref, ref]).lastInsertRowid;
  return run(`INSERT INTO bank_accounts (reference, label, account_id, status) VALUES (?,?,?,'actif')`, [ref, ref, accId]).lastInsertRowid;
}

export function makeFarmer(ref: string): number {
  return run(`INSERT INTO farmers (reference, first_name, last_name, status) VALUES (?, 'Test', 'Farmer', 'actif')`, [ref]).lastInsertRowid;
}

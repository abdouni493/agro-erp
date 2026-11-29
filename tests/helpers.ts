import fs from 'node:fs';
import { closeDb, getClient, run } from '../server/src/db/connection.js';
import { migrate } from '../server/src/db/migrate.js';
import { config } from '../server/src/config.js';
import { clearAccountCache } from '../server/src/domain/ledger.js';

/** Reset to an empty, migrated database. Call in beforeAll of each test file. */
export async function freshDb(): Promise<void> {
  closeDb();
  if (config.databaseUrl.startsWith('file:')) {
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        fs.rmSync(config.databaseFile + suffix);
      } catch {
        /* ignore */
      }
    }
  }
  getClient();
  await migrate();
  clearAccountCache();
}

export async function seedAccounts(): Promise<void> {
  const acc = (code: string, type: string) => run(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,?)`, [code, code, code, type]);
  await acc('AR', 'asset');
  await acc('AP', 'liability');
  await acc('FARMER_PAYABLE', 'liability');
  await acc('COMMISSION_INCOME', 'income');
  await acc('SALES_INCOME', 'income');
  await acc('SERVICE_INCOME', 'income');
  await acc('OPERATING_EXPENSE', 'expense');
  await acc('COGS', 'expense');
  await acc('BANK_FEES', 'expense');
  await acc('OPENING_EQUITY', 'equity');
}

export async function makeCashRegister(ref: string): Promise<number> {
  const accId = (await run(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,'asset')`, [`CASH_${ref}`, ref, ref])).lastInsertRowid;
  return (await run(`INSERT INTO cash_registers (reference, label, account_id, status) VALUES (?,?,?,'ouverte')`, [ref, ref, accId])).lastInsertRowid;
}

export async function makeBankAccount(ref: string): Promise<number> {
  const accId = (await run(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,'asset')`, [`BANK_${ref}`, ref, ref])).lastInsertRowid;
  return (await run(`INSERT INTO bank_accounts (reference, label, account_id, status) VALUES (?,?,?,'actif')`, [ref, ref, accId])).lastInsertRowid;
}

export async function makeFarmer(ref: string): Promise<number> {
  return (await run(`INSERT INTO farmers (reference, first_name, last_name, status) VALUES (?, 'Test', 'Farmer', 'actif')`, [ref])).lastInsertRowid;
}

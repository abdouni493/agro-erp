import { createRequire } from 'node:module';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

// Load the built-in `node:sqlite` at runtime via require so bundlers/test
// runners don't attempt to statically resolve this newer builtin.
const nodeRequire = createRequire(import.meta.url);
const { DatabaseSync } = nodeRequire('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };

let _db: DatabaseSyncType | null = null;

export function getDb(): DatabaseSyncType {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(config.databaseFile), { recursive: true });
  const db = new DatabaseSync(config.databaseFile);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');
  _db = db;
  return db;
}

export type Row = Record<string, unknown>;

/** Run a statement with positional params; returns run info. */
export function run(sql: string, params: unknown[] = []): { changes: number; lastInsertRowid: number } {
  const stmt = getDb().prepare(sql);
  const info = stmt.run(...(params as never[]));
  return {
    changes: Number(info.changes),
    lastInsertRowid: Number(info.lastInsertRowid),
  };
}

/** Fetch a single row or undefined. */
export function get<T = Row>(sql: string, params: unknown[] = []): T | undefined {
  const stmt = getDb().prepare(sql);
  return stmt.get(...(params as never[])) as T | undefined;
}

/** Fetch all rows. */
export function all<T = Row>(sql: string, params: unknown[] = []): T[] {
  const stmt = getDb().prepare(sql);
  return stmt.all(...(params as never[])) as T[];
}

/** Scalar helper (first column of first row). */
export function scalar<T = number>(sql: string, params: unknown[] = []): T | undefined {
  const row = get<Row>(sql, params);
  if (!row) return undefined;
  const firstKey = Object.keys(row)[0];
  return firstKey === undefined ? undefined : (row[firstKey] as T);
}

let txDepth = 0;

/**
 * Execute `fn` inside a single transaction. Supports nesting via savepoints so
 * that composed domain operations stay atomic. Rolls back fully on any throw.
 */
export function transaction<T>(fn: () => T): T {
  const db = getDb();
  const isOuter = txDepth === 0;
  const sp = `sp_${txDepth}`;
  if (isOuter) db.exec('BEGIN IMMEDIATE;');
  else db.exec(`SAVEPOINT ${sp};`);
  txDepth++;
  try {
    const result = fn();
    txDepth--;
    if (isOuter) db.exec('COMMIT;');
    else db.exec(`RELEASE ${sp};`);
    return result;
  } catch (err) {
    txDepth--;
    if (isOuter) db.exec('ROLLBACK;');
    else db.exec(`ROLLBACK TO ${sp};`);
    throw err;
  }
}

export function closeDb(): void {
  if (_db) {
    _db.close();
    _db = null;
  }
}

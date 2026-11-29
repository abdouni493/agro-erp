import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type Client, type Transaction, type InValue } from '@libsql/client';
import { config } from '../config.js';

/**
 * Data layer over libSQL (Turso). SQLite-compatible SQL, but ASYNC — which is
 * what lets the app run on serverless hosts (Vercel) against a remote database.
 *
 * `transaction()` uses AsyncLocalStorage to make every get/all/run inside its
 * callback run on the same libSQL write-transaction, without threading a handle
 * through every call site. Nested transactions reuse the outer one.
 */
let _client: Client | null = null;
const als = new AsyncLocalStorage<Transaction>();

export function getClient(): Client {
  if (_client) return _client;
  if (config.databaseUrl.startsWith('file:')) {
    const p = config.databaseUrl.slice('file:'.length);
    if (p) fs.mkdirSync(path.dirname(path.resolve(p)), { recursive: true });
  }
  _client = createClient({
    url: config.databaseUrl,
    authToken: config.databaseAuthToken,
    intMode: 'number',
  });
  return _client;
}

/** Current executor: the active transaction if any, else the shared client. */
function exec(): Client | Transaction {
  return als.getStore() ?? getClient();
}

export type Row = Record<string, unknown>;

function sanitize(params: unknown[]): InValue[] {
  // libSQL rejects `undefined`; normalise to null.
  return params.map((p) => (p === undefined ? null : (p as InValue)));
}

export async function run(sql: string, params: unknown[] = []): Promise<{ changes: number; lastInsertRowid: number }> {
  const r = await exec().execute({ sql, args: sanitize(params) });
  return { changes: Number(r.rowsAffected ?? 0), lastInsertRowid: Number(r.lastInsertRowid ?? 0) };
}

export async function get<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  const r = await exec().execute({ sql, args: sanitize(params) });
  const row = r.rows[0];
  return row ? ({ ...row } as T) : undefined;
}

export async function all<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  const r = await exec().execute({ sql, args: sanitize(params) });
  return r.rows.map((row) => ({ ...row })) as T[];
}

export async function scalar<T = number>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  const row = await get<Row>(sql, params);
  if (!row) return undefined;
  const firstKey = Object.keys(row)[0];
  return firstKey === undefined ? undefined : (row[firstKey] as T);
}

/** Run a multi-statement SQL script (schema). Runs on the shared client. */
export async function execMultiple(sql: string): Promise<void> {
  await getClient().executeMultiple(sql);
}

export async function transaction<T>(fn: () => Promise<T> | T): Promise<T> {
  const existing = als.getStore();
  if (existing) return await fn(); // nested → reuse the outer transaction
  const tx = await getClient().transaction('write');
  try {
    const result = await als.run(tx, fn as () => Promise<T>);
    await tx.commit();
    return result;
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      /* already closed */
    }
    throw err;
  }
}

export function closeDb(): void {
  if (_client) {
    _client.close();
    _client = null;
  }
}

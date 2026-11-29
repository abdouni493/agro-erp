import { execMultiple, run } from './connection.js';
import { config } from '../config.js';
import { SCHEMA } from './schema.js';

/** Apply the schema (idempotent — all statements use IF NOT EXISTS). */
export async function migrate(): Promise<void> {
  await execMultiple(SCHEMA);
  await run(`INSERT OR IGNORE INTO company_settings (id, name) VALUES (1, 'AGRO ERP')`, []);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await migrate();
  // eslint-disable-next-line no-console
  console.log(`✔ Schema applied to ${config.databaseUrl}`);
}

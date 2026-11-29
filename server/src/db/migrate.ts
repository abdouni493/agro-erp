import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb } from './connection.js';
import { config } from '../config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Apply the schema (idempotent — all statements use IF NOT EXISTS). */
export function migrate(): void {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const db = getDb();
  db.exec(schema);
  // Ensure the singleton company settings row exists.
  db.exec(
    `INSERT OR IGNORE INTO company_settings (id, name) VALUES (1, 'AGRO ERP');`,
  );
}

// Allow running directly: `npm run db:migrate`
if (import.meta.url === `file://${process.argv[1]}`) {
  migrate();
  // eslint-disable-next-line no-console
  console.log(`✔ Schema applied to ${config.databaseFile}`);
}

// Regenerates server/src/db/schema.ts (an embedded string) from schema.sql, so
// the bundled serverless function needs no filesystem access. Run after editing
// schema.sql:  npm run gen:schema
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../server/src/db');
const sql = fs.readFileSync(path.join(dir, 'schema.sql'), 'utf8');
const out = `/* AUTO-GENERATED from schema.sql by scripts/gen-schema.mjs — do not edit. */\n/* eslint-disable */\nexport const SCHEMA = ${JSON.stringify(sql)};\n`;
fs.writeFileSync(path.join(dir, 'schema.ts'), out);
// eslint-disable-next-line no-console
console.log('✔ schema.ts regenerated from schema.sql');

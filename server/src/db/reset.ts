import fs from 'node:fs';
import { config } from '../config.js';
import { closeDb } from './connection.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';

/**
 * DESTRUCTIVE: drop the demo database file and rebuild it from scratch.
 * Guarded so it can never run against a production environment.
 */
export function reset(): void {
  if (config.isProduction) {
    throw new Error('Refusing to reset the database in production (NODE_ENV=production).');
  }
  closeDb();
  for (const suffix of ['', '-wal', '-shm']) {
    const f = config.databaseFile + suffix;
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  migrate();
  seed();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  reset();
  // eslint-disable-next-line no-console
  console.log('✔ Database reset + reseeded.');
}

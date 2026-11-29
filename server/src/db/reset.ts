import fs from 'node:fs';
import { config } from '../config.js';
import { all, closeDb, getClient, run } from './connection.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';

/**
 * DESTRUCTIVE: rebuild the demo database from scratch.
 * - Local file DB: delete the file.
 * - Remote (Turso): drop every table.
 * Guarded so it can never run against a production environment.
 */
export async function reset(): Promise<void> {
  if (config.isProduction) {
    throw new Error('Refusing to reset the database in production (NODE_ENV=production).');
  }

  if (config.databaseUrl.startsWith('file:')) {
    closeDb();
    for (const suffix of ['', '-wal', '-shm']) {
      const f = config.databaseFile + suffix;
      if (fs.existsSync(f)) fs.rmSync(f);
    }
  } else {
    // Remote: drop all user tables.
    const tables = await all<{ name: string }>(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'`);
    for (const t of tables) {
      await run(`DROP TABLE IF EXISTS "${t.name}"`, []);
    }
    void getClient();
  }

  await migrate();
  await seed();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await reset();
  // eslint-disable-next-line no-console
  console.log('✔ Database reset + reseeded.');
}

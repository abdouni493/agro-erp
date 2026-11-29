import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Use an isolated temp database for the whole test run. Set BEFORE any server
// module (which reads config at import time) is loaded.
const dbFile = path.join(os.tmpdir(), `agro-erp-test-${process.pid}.db`);
for (const suffix of ['', '-wal', '-shm']) {
  try {
    fs.rmSync(dbFile + suffix);
  } catch {
    /* not present */
  }
}
process.env.DATABASE_FILE = dbFile;
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = 'test-secret';
process.env.DEMO_MODE = 'false';

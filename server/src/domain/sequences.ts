import { get, run } from '../db/connection.js';

/**
 * Generate the next business reference for a prefix, e.g. AGR-2026-0001.
 * Runs inside the caller's transaction so the counter update is atomic.
 */
export async function nextRef(prefix: string, year = new Date().getFullYear()): Promise<string> {
  await run(
    `INSERT INTO reference_sequences (prefix, year, counter) VALUES (?, ?, 0)
     ON CONFLICT(prefix, year) DO NOTHING`,
    [prefix, year],
  );
  await run(`UPDATE reference_sequences SET counter = counter + 1 WHERE prefix = ? AND year = ?`, [prefix, year]);
  const row = await get<{ counter: number }>(
    `SELECT counter FROM reference_sequences WHERE prefix = ? AND year = ?`,
    [prefix, year],
  );
  const counter = row?.counter ?? 1;
  return `${prefix}-${year}-${String(counter).padStart(4, '0')}`;
}

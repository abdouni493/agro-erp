import { get, run } from '../db/connection.js';

/**
 * Generate the next business reference for a prefix, e.g. AGR-2026-0001.
 * Concurrency-safe: the counter is updated atomically inside the caller's
 * transaction (or its own) and the row is locked via the UPDATE.
 */
export function nextRef(prefix: string, year = new Date().getFullYear()): string {
  run(
    `INSERT INTO reference_sequences (prefix, year, counter) VALUES (?, ?, 0)
     ON CONFLICT(prefix, year) DO NOTHING`,
    [prefix, year],
  );
  run(
    `UPDATE reference_sequences SET counter = counter + 1 WHERE prefix = ? AND year = ?`,
    [prefix, year],
  );
  const row = get<{ counter: number }>(
    `SELECT counter FROM reference_sequences WHERE prefix = ? AND year = ?`,
    [prefix, year],
  );
  const counter = row?.counter ?? 1;
  return `${prefix}-${year}-${String(counter).padStart(4, '0')}`;
}

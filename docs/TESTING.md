# Testing

## Automated (Vitest) — `npm test`
Run against an isolated temp database (`tests/setup.ts` sets `DATABASE_FILE`; `tests/helpers.ts`
`freshDb()` migrates a clean DB per file). **23 tests, all passing.**

| File | Covers |
|---|---|
| `tests/money.test.ts` | minor-unit conversions, exact sums, half-up rate rounding, signed formatting |
| `tests/ledger.test.ts` | rejects unbalanced/zero tx; derives balances; **idempotency** (no double-post); reversal nets to zero and preserves original |
| `tests/transfer.test.ts` | internal transfer treasury-neutral, **no income/expense from principal** (spec example 100k→60k / 200k→240k); fee is a bank expense; overdraft & same-account refused |
| `tests/settlement.test.ts` | agency model recognises **commission income + farmer payable, not gross revenue**; correct gross/commission/net; **no double settlement**; payment clears the liability; can't re-pay |
| `tests/permissions.test.ts` | deny-by-default, scope resolution, explicit deny wins, expiry ignored, ADMIN bypass |

A real bug was found and fixed via tests: reversal originally both excluded the original *and* posted a
mirror entry (double-cancelling); it now posts a mirror and keeps the original counted (`domain/ledger.ts`).

## Manual verification (this session)
- `GET /api/health` → `ledgerBalanced: true` after seed.
- Permission scoping over the API: engineer sees 19/50 assigned farmers; finance/employees → 403;
  unassigned farmer by id → 404 (IDOR); cashier blocked from bank, allowed on cash.
- Idempotent receipt: repeating with the same `idempotency_key` returns the same transaction id.
- Playwright screenshots (1440×900 @2x) of login, dashboard (FR), finance, caisse journal, settlements,
  **permission matrix**, farmers, dashboard (AR RTL), finance (dark) — **0 console errors**.

## Commands verified
`npm install` · `npm run typecheck` (clean) · `npm run build` (client bundles) · `npm run db:reset`
(seeds balanced ledger) · `npm test` (23/23) · `NODE_ENV=production npm start` (serves client + API).

## Not yet covered (production gates)
Playwright E2E assertions on UI flows (only screenshots done), concurrency stress on reservations,
full accessibility/screen-reader audit, security fuzzing, bank-reconciliation import flow end-to-end.

# CLAUDE.md — AGRO ERP

Guidance for future Claude Code sessions working in this repository.

## What this is
A database-backed agricultural/multidisciplinary ERP demo for Algeria (DZD, Africa/Algiers),
bilingual **French (default) + Arabic (full RTL)**, with four account types: ADMIN, WORKER,
FARMER, CLIENT. Read the full product spec in `AGRO_ERP_CLAUDE_CODE_MASTER_PROMPT.md`.

## Stack & layout
- **Server**: Express + TypeScript in `server/src`. DB is `node:sqlite` (Node 22 builtin) via
  `server/src/db/connection.ts`. Money is **integer centimes** everywhere.
- **Client**: React + Vite + Tailwind in `client/src`.
- **Shared** (`shared/`): the permission registry (`permissions.ts`), role templates (`roles.ts`),
  money helpers (`money.ts`) and types — imported by BOTH server and client.
- Key directories:
  - `server/src/domain/` — ledger, cash, settlement, sequences, audit (the business core).
  - `server/src/http/crud.ts` — the generic CRUD router factory (permissions + scope + field redaction).
  - `server/src/modules/` — route modules (auth, resources, employees, finance, dashboard, reports, portals, misc).
  - `client/src/pages/resources/config.tsx` — table/form config that drives every CRUD page.

## Non-negotiable rules
- **Server-side authorization is the source of truth.** Every protected route calls `can()` from
  `server/src/permissions/service.ts`. Hiding UI is not security. ADMIN bypasses; WORKER is deny-by-default.
- **Money is integer minor units.** Never use floats for money. Use `shared/money.ts`.
- **Finance is double-entry.** All money movements go through `postTransaction` (balanced debit=credit).
  Balances are **derived** from posted lines — never store a mutable balance field.
- **Agency vs resale** are distinct: farmer-owned funds are a liability (`FARMER_PAYABLE`), not revenue.
- **Soft-delete** (`archived_at`) for master data; financial/stock history is immutable (correct via reversal).
- Keep FR/AR parity: add new UI strings to `client/src/i18n/dictionaries.ts` (both `fr` and `ar`).

## Commands
`npm run dev` · `npm test` · `npm run typecheck` · `npm run db:reset` (destructive, demo only).

## How to extend
- **New CRUD module**: add a `crudRouter({...})` in `server/src/modules/resources.ts`, add permission
  keys (they already exist in `shared/permissions.ts` if the module is listed), add a config entry in
  `client/src/pages/resources/config.tsx`. The sidebar and routes generate automatically from `MODULES`.
- **New finance operation**: add a function in `server/src/domain/` that calls `postTransaction`, then a
  route in `server/src/modules/finance.ts` with a `can()` check, then a test in `tests/`.
- Run `npm run typecheck && npm test` after changes. Update `PROJECT_STATUS.md` honestly.

## Honesty
Do not present unimplemented modules as working. Unbuilt modules route to an explicit
"en développement" placeholder and are listed in `PROJECT_STATUS.md`. Don't fabricate research or results.

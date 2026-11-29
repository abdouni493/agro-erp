# Architecture

## Decision record

The master spec *suggests* Next.js + PostgreSQL + Prisma but explicitly allows an alternative stack
"if justified and documented". We chose:

- **libSQL (SQLite-compatible)** instead of PostgreSQL+Prisma. A local file in development; **Turso**
  (hosted libSQL over HTTP) in serverless/production. Rationale: SQLite dialect keeps the SQL simple,
  needs no native compilation locally, and — unlike an on-disk SQLite file — Turso works from serverless
  functions (Vercel). The data layer is **async**; `transaction()` uses `AsyncLocalStorage` so every
  `get/all/run` inside a callback runs on the same libSQL write-transaction without threading a handle.
  Money is integer centimes, so there is no decimal-type portability issue. (An earlier iteration used
  Node 22's synchronous `node:sqlite`; it was converted to async libSQL to enable serverless deploy.)
- **Express + React (Vite)** instead of Next.js. Rationale: a clear client/server boundary makes the
  **server-side permission enforcement** explicit and independently testable (the API is the only way
  to touch data), and iteration/build is fast. All the spec's non-negotiables are satisfied: real DB,
  server-enforced authorization, real CRUD, bilingual RTL, finance integrity, tests, runnable demo.

## Layers (modular monolith)

```
client/ (React SPA)  ──HTTP /api──►  server/ (Express)
                                       ├─ http/        request context, auth middleware, CRUD factory
                                       ├─ auth/        sessions, password hashing
                                       ├─ permissions/ authorization service (can / scope)
                                       ├─ domain/      ledger, cash, settlement, sequences, audit  ← business core
                                       ├─ modules/     route handlers per domain
                                       └─ db/          node:sqlite connection, schema, migrate, seed
shared/ (permission registry, role templates, money, types)  ← imported by BOTH sides
```

- **Presentation** (React) never decides authorization; it only *reflects* the permissions the
  server returns (`/auth/me`). Every mutation and query re-checks on the server.
- **Domain services** are pure-ish functions that own invariants (balanced ledger, no double
  settlement, no overdraft). HTTP modules are thin: validate (Zod) → check permission → call domain → audit.
- **Transactions**: `connection.transaction()` wraps composite operations (with SAVEPOINT nesting) so
  ledger postings, settlements and transfers are atomic.

## Request lifecycle
1. `attachUser` reads the session cookie, loads the user, resolves effective permissions.
2. Route guard (`requirePermission` / inline `can()`) enforces the needed key; record scope filters queries.
3. Zod validates the body; the domain service runs inside a transaction; `audit()` records sensitive actions.
4. Field-level redaction removes protected columns the viewer may not see before serialization.

## Toward production
- Swap `node:sqlite` for PostgreSQL (pg + a query layer or Prisma); keep integer-minor money.
- Move sessions to a signed/rotating store; add CSRF tokens for cookie auth if serving cross-site.
- Add migrations tooling (currently `schema.sql` is idempotent `IF NOT EXISTS`).
- Externalize file storage; add a background job runner for heavy exports and reminders.

# Demo / constant-data mode

The client runs **standalone on constant demo data** — no database, no backend `/api` calls.
This makes it trivial to open every interface and test the UI (all four profiles, FR/AR, light/dark)
without starting a server.

## Running

```bash
npm install
npm run dev:client        # Vite dev server only (http://localhost:5173)
# or a production preview:
npm run build:client && npx vite preview   # http://localhost:4173
```

No `db:migrate` / `db:seed` is required for the UI.

## One-click demo login

The login screen shows a button per profile that signs in directly (no password typing):

| Button | Account type | Notes |
|---|---|---|
| Administrateur | ADMIN | Full access |
| Employé (général) | WORKER | Broad operational permissions |
| Comptable | WORKER | Finance modules (template `comptable`) |
| Ingénieur agronome | WORKER | Agronomy only, **no finance** (template `ingenieur`) |
| Caissier | WORKER | Assigned cash register only (template `caissier`) |
| Agriculteur | FARMER | Farmer portal |
| Client | CLIENT | Client marketplace portal |

A collapsible "Connexion" form is still available for manual email/password login
(the demo credentials are the same ones listed by `/auth/demo-accounts`).

## How it is wired

```
client/src/api/client.ts        → request() routes to the mock backend (was fetch('/api…'))
client/src/api/mock/backend.ts  → in-browser router: every endpoint, in-memory mutable store,
                                   localStorage session, CSV export
client/src/api/mock/seed.ts     → all constant data (lookups, every CRUD module, finance,
                                   dashboard, portals, reports, audit, demo users + permissions)
```

- Reads return constant data; creates/edits/archives mutate an in-memory copy and **reset on full
  page reload** (intentional for repeatable tests).
- Permissions are real: `can()` uses each demo user's permission keys, so the worker profiles see a
  correctly reduced navigation (e.g. the Ingénieur has no Finances section).

## Restoring live database wiring

The server, double-entry finance domain, permission registry, schema and seed are untouched
(`npm test` still passes). To go back to the real backend, change `request()` in
`client/src/api/client.ts` to call `fetch('/api' + path, …)` again (see git history for the original)
and remove the `client/src/api/mock/` import.

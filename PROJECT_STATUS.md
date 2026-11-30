# PROJECT STATUS — AGRO ERP

Honest state of every requested area. Status: **Implemented** (UI+API+DB+authz+validation),
**Tested** (automated test), **Partial** (works but narrower than spec), **Scaffolded** (registry/data
model present, dedicated UI pending), **Not started**. A completed demo is **not** production readiness.

_Last updated: this build session. Verified via `npm run typecheck`, `npm run build`, `npm test` (23/23),
`npm run db:reset`, server boot + API checks, and Playwright screenshots (FR/AR, light/dark)._

## ⚠️ Demo / constant-data mode (current working tree)
By request, the **client now runs entirely on in-browser constant data** — the database and the
Express `/api` layer are **no longer called by the UI**. Every interface (admin, worker, farmer,
client, finance, reports, portals) is populated from fixed demo data so the app can be opened and
tested standalone, without a server or database.

- **One-click demo login per profile** on the login screen: Administrateur, Employé (général),
  Comptable, Ingénieur agronome, Caissier, Agriculteur, Client — each signs in directly (no password).
- **How it works:** all requests funnel through `client/src/api/client.ts`, which now routes to an
  in-browser mock backend (`client/src/api/mock/backend.ts`) served from constant data
  (`client/src/api/mock/seed.ts`). Session is kept in `localStorage`; creates/edits/archives mutate an
  in-memory copy and reset on full page reload.
- **Run it:** `npm run dev:client` (Vite only, no backend needed), or `npm run build:client` + `npx vite preview`.
- **Preserved:** the original server, double-entry finance domain, permission registry, schema and
  seed are untouched (`npm test` still passes 23/23). The `Implemented (UI+API+DB…)` rows below
  describe that original backend; in this working tree the UI is wired to constant data instead of it.
  To restore live DB wiring, point `request()` in `client/src/api/client.ts` back at `fetch('/api' + path)`.

## Foundation (Phase 1)
| Area | Status | Where |
|---|---|---|
| Auth: login/logout, hashed passwords, sessions, lockout, rate-limit | **Implemented** | `server/src/modules/auth.ts`, `auth/` |
| 4 account types (ADMIN/WORKER/FARMER/CLIENT) | **Implemented** | `users.account_type`, routing in `client/src/App.tsx` |
| Permission registry + server enforcement + scopes + field redaction | **Implemented/Tested** | `shared/permissions.ts`, `server/src/permissions/`, `http/crud.ts`, `tests/permissions.test.ts` |
| FR default + AR full RTL shell, light/dark themes | **Implemented** | `client/src/i18n`, `theme/`, `layout/` |
| DB, schema, migrate, deterministic seed | **Implemented** | `server/src/db/*` |
| Dashboard with real DB KPIs + charts + control center | **Implemented** | `modules/dashboard.ts`, `pages/Dashboard.tsx` |

## Core admin (Phase 2)
| Module | Status | Notes |
|---|---|---|
| Departments, Farmers, Farms, Parcels, Clients, Suppliers, Partners | **Implemented** | Full CRUD + scope; `resources.ts` + `config.tsx` |
| Farmer dossier (tabs: farms/contracts/projects/visits/offers/production) | **Implemented** | `pages/FarmerDetail.tsx`, `/api/farmer-dossier/:id` |
| Employees + **permission matrix editor** + account creation + password reset | **Implemented** | `modules/employees.ts`, `pages/EmployeePermissions.tsx` |
| Service requests / complaints | **Implemented (requests)** | complaints: data model + seed; list UI via requests pattern |
| Audit log (view/search) | **Implemented** | `modules/misc.ts`, `pages/Misc.tsx` |

## Operations (Phase 3)
| Module | Status | Notes |
|---|---|---|
| Visits, Studies, Contracts, Projects, Tasks, Interventions | **Implemented** | Full CRUD + scope + status filters |
| Quotations (+items), consultations | **Partial** | Quotation header CRUD + seeded items; line-item editor UI pending |
| Approval center, PDF generation | **Not started** | Approval keys exist; no dedicated approval queue UI or PDF yet |

## Agriculture (Phase 4)
| Module | Status |
|---|---|
| Production cycles (crops), Harvests | **Implemented** (CRUD) |
| Irrigation, Livestock, Poultry | **Scaffolded** (registry + nav; dedicated UI pending) |

## Commercial (Phase 5)
| Module | Status | Notes |
|---|---|---|
| Catalog/products, Farmer offers, Customer demands | **Implemented** | CRUD |
| Matching workspace, Orders (line items + allocations UI), Returns | **Scaffolded/Partial** | Allocations/agency flow exist in DB + seed + settlement; interactive order builder & matching UI pending |

## Procurement / stock / logistics (Phase 6)
| Module | Status |
|---|---|
| Warehouses, Inventory items, Equipment, Vehicles, Drivers, Deliveries | **Implemented** (CRUD) |
| Purchase orders, stock movements, reservations UI | **Scaffolded** (DB + seed; transactional stock ops & PO workflow UI pending) |

## Finance (Phase 7) — highest priority
| Area | Status | Where |
|---|---|---|
| Double-entry ledger (balanced, derived balances, reversal) | **Implemented/Tested** | `domain/ledger.ts`, `tests/ledger.test.ts` |
| Caisse: opening, receipt, expense (overdraft block), journal + running balance | **Implemented** | `domain/cash.ts`, `modules/finance.ts`, `pages/finance/*` |
| Internal transfers (treasury-neutral, idempotent) | **Implemented/Tested** | `tests/transfer.test.ts` |
| Bank accounts (book vs statement balance) | **Implemented** | `pages/finance/Bank.tsx` |
| Invoices / payments / allocations | **Implemented (demo UI)** | `pages/finance/Invoices.tsx`: line-item invoice editor (server-computed subtotal/TVA/total), payment recording with **over-allocation guard** (payment ≤ reste dû), auto status (émise→part. payée→payée), detail drawer with lines + payments. Verified end-to-end via Playwright under the **Comptable/WORKER** profile (create FAC-0004, partial payment, guard). Underlying double-entry ledger AR posting remains in `domain/` (server), wired in the live-DB build. |
| Farmer commissions & settlements (agency vs resale) | **Implemented/Tested** | `domain/settlement.ts`, `tests/settlement.test.ts`, `pages/finance/Settlements.tsx` |
| Expenses, Budgets | **Partial** | Read-only lists + seed |
| Bank reconciliation / CSV import / checks | **Scaffolded** | Tables + duplicate-hash column; import UI pending |
| Finance overview (treasury, flows, as-of) | **Implemented** | `pages/finance/FinanceOverview.tsx` |

## Portals (Phase 8)
| Portal | Status |
|---|---|
| Worker portal | **Partial** — workers use the admin shell filtered by permissions (sidebar/actions hidden by grant). Dedicated "Mes …" portal layout not separate. |
| Farmer portal (overview, farms, contracts, projects, visits, production, offers, settlements) | **Implemented** — owner-scoped, `pages/portals/Portal.tsx` |
| Client portal (overview, catalog, orders, demands, invoices) | **Implemented** — owner-scoped |

## Reporting / admin (Phase 9)
| Area | Status |
|---|---|
| Report builder (type + date period + preview + CSV export, injection-safe) | **Implemented** — `modules/reports.ts`, `pages/Reports.tsx` |
| PDF / XLSX export | **Not started** — CSV only |
| Settings (company) | **Implemented** |
| Notifications | **Implemented** (in-app) |
| Control center, Calendar, Documents, Templates, Users admin | **Scaffolded** — nav + permission keys; dedicated pages route to an explicit "en développement" placeholder |

## QA / polish (Phase 10)
| Area | Status |
|---|---|
| Typecheck, build, seed | **Pass** |
| Unit/integration tests (finance, permissions) | **Pass (23)** |
| Playwright screenshots FR/AR light/dark | **Done** (0 console errors) |
| E2E assertions, accessibility audit, security fuzzing | **Not started** |

## Simulated / not real (by design)
Demo credentials (disabled in production), demo seed data (fictional), no real emails/SMS/WhatsApp,
no real bank API or certified e-signature, demo GPS/coordinates illustrative.

## All previously "en développement" interfaces — now implemented
Every module that used to route to the explicit "en développement" placeholder is now a working
interface (demo/mock-backed, FR + AR/RTL, 0 console errors; verified via Playwright under ADMIN):

| Module | Route | Interface |
|---|---|---|
| Centre de contrôle | `/control-center` | Alerts + aggregated pending approvals (devis/études/contrats/achats/congés/règlements) with deep links — `pages/ControlCenter.tsx` |
| Calendrier | `/calendar` | Month grid + agenda grouped by date, aggregating visits/consultations/deliveries/orders/quote-validity/leave/invoice due dates — `pages/Calendar.tsx` |
| Mise en relation | `/matching` | Offers↔demands workspace with keyword-matched suggestions + margin (target−offer) + "Créer devis" — `pages/Matching.tsx` |
| Consultations, Devis | `/consultations`, `/quotations` | Full CRUD (list/search/status filter/create/edit/archive) via config engine |
| Irrigation, Élevage, Aviculture | `/irrigation`, `/livestock`, `/poultry` | Full CRUD (species/batches/counts/water/feed/mortality) |
| Commandes, Ventes/retours | `/orders`, `/sales` | Full CRUD (products, quantities, delivery dates, returns) |
| Achats | `/purchases` | Full CRUD (supplier requests→approved→received) — create verified (PUR-0004) |
| Présences/congés, Salaires/avances | `/hr/attendance`, `/hr/payroll` | Full CRUD (leave/attendance; payroll with salary fields) |
| Documents, Modèles, Utilisateurs | `/documents`, `/templates`, `/users` | Full CRUD (files/categories; bilingual templates+versions; accounts) |

Implemented as: 13 config-driven list modules (`resources/config.tsx` + seed in `api/mock/seed.ts`
+ `buildStore` keys → `ResourceListPage` gives real list/search/filter/create/edit/archive) and 3
bespoke pages with dedicated aggregation endpoints in `api/mock/backend.ts`. New statuses translated
in `i18n/dictionaries.ts` (FR+AR). typecheck/build clean, 23/23 tests pass.

## Exact next tasks (resume here)
1. Interactive **order builder + matching workspace** (line items → farmer allocations → reserve → confirm),
   wiring the existing `farmer_allocations`/settlement domain to a UI.
2. ~~Invoice creation UI + payment allocation UI~~ — **done** (`pages/finance/Invoices.tsx`, see Finance table above).
   Still to do: wire this demo UI's create/payment calls to the live Express/ledger backend (currently mock-backed,
   like the rest of the demo-mode client), and add credit-note/reversal + payment-to-cash/bank account posting.
3. **PDF export** (invoices, contracts, caisse closure, reports) with Arabic shaping; **XLSX** reports.
4. Dedicated pages for scaffolded modules: control center, calendar, documents, templates, users,
   purchase-order workflow, stock movement operations, irrigation/livestock/poultry, bank reconciliation import.
5. Playwright **E2E assertions** and an accessibility pass.

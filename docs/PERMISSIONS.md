# Permissions & authorization

A single **centralized registry** in `shared/permissions.ts` is the source of truth for both the
server authorization service and the client permission-matrix editor.

## Model
- A **permission key** is `<module>.<action>`, e.g. `farmers.create`, `finance_cash.view_balance`.
- Keys are grouped into **modules**, modules into **sidebar sections** (`PILOTAGE`, `RELATIONS`, …).
- **Account types** provide baseline identity only:
  - `ADMIN` → full access (bypass), except "last admin" protections.
  - `WORKER` → **deny by default**; only explicitly granted keys, within a record **scope**.
  - `FARMER` / `CLIENT` → no admin permissions; use portal endpoints with hard ownership filters.

## Scopes (record-level)
`all`, `department`, `assigned`, `own`, `selected`, `none`. Record-scope SQL is applied **before**
pagination/aggregation (`http/crud.ts` → `buildScopeClause`), so a scoped worker's list, detail,
dashboard counts and exports are all filtered identically. Example filters:
- farmers `assigned` → `responsible_id = :employee`; `department` → `department_id = :department`
- projects `assigned` → manager OR member; visits/studies `assigned` → specialist; tasks → assignee

## Resolution (`permissions/service.ts`)
Effective permissions = persisted `user_permissions` rows where `effect='allow'` and not expired,
minus any `effect='deny'` row for the same key (**deny wins**). `UNIQUE(user_id, perm_key)` means a key
is either allowed or denied, never both. Resolution runs **per request**, so revocation is immediate.

## Field-level & sensitive data
- Sensitive fields are redacted in serialization unless the viewer holds a key, e.g. `national_id`
  needs `farmers.identity.view`, `salary_minor` needs `employees.salary.view`, supplier `bank_rib`
  needs `suppliers.financial.view`. The permission editor flags these grants as **Sensible**.

## Privilege-escalation guards
- A non-admin cannot grant admin-only keys (`employees.permissions.manage`, `users.*`, `settings.update`).
- A non-admin cannot edit their **own** permissions. Admin accounts are not limitable.
- Finance resource scope: a caissier operates only cash registers in `cash_register_access`
  (checked in `finance.ts` `assertCanOperateRegister`).

## Templates
`shared/roles.ts` defines presets (Réceptionniste, Comptable, Caissier, Commercial, Ingénieur,
Technicien, Chef de projet, Chef de département, Magasinier, Logisticien, Chauffeur, Responsable RH,
Auditeur lecture seule). Applying a template pre-fills the matrix; what is **persisted** is the explicit
grant list, so later registry changes don't silently alter a worker's access.

## Enforcement coverage
Enforced at the API for every implemented module (CRUD list/detail/create/update/archive, finance
operations, settlements, reports, portals, dossier). The registry also catalogs modules whose dedicated
UI is still in development (see `PROJECT_STATUS.md`); their keys exist but no endpoint is wired yet —
clearly marked rather than silently missing.

## Verified behaviour (manual + tests)
- Engineer sees only assigned farmers (19 of 50 in the seed), `GET /api/finance/overview` → 403,
  `GET /api/employees` → 403, unassigned `GET /api/farmers/:id` → 404 (IDOR blocked).
- Cashier: cash list 200, bank → 403.
- `tests/permissions.test.ts`: deny-by-default, scope, explicit deny, expiry, ADMIN bypass.

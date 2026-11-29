# Data model

Schema: `server/src/db/schema.sql` (SQLite). Conventions: `id INTEGER PK AUTOINCREMENT`, business
`reference`/`code` unique, ISO-8601 text timestamps, **money as INTEGER centimes** (`*_minor`),
booleans as 0/1, soft-delete via `archived_at`. Foreign keys enforced (`PRAGMA foreign_keys = ON`).

## Domains & principal tables
| Domain | Tables |
|---|---|
| Identity & authz | `users`, `sessions`, `employees`, `departments`, `user_permissions`, `cash_register_access`, `audit_log`, `reference_sequences` |
| Relations | `farmers`, `farms`, `parcels`, `clients`, `suppliers`, `partners`, `service_requests`, `complaints` |
| Operations | `field_visits`, `technical_studies`, `quotations`(+`quotation_items`), `contracts`, `projects`(+`project_members`), `tasks`, `interventions` |
| Agriculture | `production_cycles`, `harvests` |
| Commerce | `product_categories`, `products`, `farmer_offers`, `customer_demands`, `sales_orders`(+`sales_order_items`), `farmer_allocations` |
| Purchasing/stock | `warehouses`, `inventory_items`, `stock_movements`, `purchase_orders`(+`purchase_order_items`), `equipment` |
| Logistics | `vehicles`, `drivers`, `deliveries` |
| Finance | `financial_accounts`, `cash_registers`, `cash_sessions`, `bank_accounts`, `bank_statement_lines`, `financial_transactions`, `ledger_entry_lines`, `internal_transfers`, `invoices`(+`invoice_items`), `payments`(+`payment_allocations`), `expenses`, `commission_rules`, `farmer_settlements`(+`farmer_settlement_items`), `budgets`, `check_records` |
| HR | `attendance`, `leave_requests`, `salary_records` |
| Platform | `documents`, `notifications`, `calendar_events`, `company_settings`, `saved_reports` |

## Key relationships (ERD, simplified)
```mermaid
erDiagram
  farmers ||--o{ farms : owns
  farms ||--o{ parcels : has
  farmers ||--o{ contracts : signs
  contracts ||--o{ projects : generates
  projects ||--o{ tasks : contains
  projects }o--o{ employees : "project_members"
  clients ||--o{ sales_orders : places
  sales_orders ||--o{ sales_order_items : contains
  sales_order_items ||--o{ farmer_allocations : "allocated to farmers"
  farmers ||--o{ farmer_allocations : supplies
  farmer_settlements ||--o{ farmer_settlement_items : aggregates
  farmer_allocations ||--|| farmer_settlement_items : "settled once (UNIQUE)"
  financial_transactions ||--o{ ledger_entry_lines : "balanced debit=credit"
  financial_accounts ||--o{ ledger_entry_lines : posts
  invoices ||--o{ payment_allocations : "paid via"
  payments ||--o{ payment_allocations : allocates
  cash_registers ||--|| financial_accounts : "backed by"
  bank_accounts ||--|| financial_accounts : "backed by"
```

## Integrity highlights
- `farmer_settlement_items.allocation_id` **UNIQUE** → no double settlement.
- `financial_transactions.idempotency_key` **UNIQUE** → no double posting.
- `bank_statement_lines.line_hash` **UNIQUE** → duplicate statement-import detection.
- `user_permissions (user_id, perm_key)` **UNIQUE** → one allow/deny per key.
- Stock & financial history is never hard-deleted; corrections are reversals/credit notes.
- Composite indexes on status/responsible/date columns for scope- and period-filtered queries.

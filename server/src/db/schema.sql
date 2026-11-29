-- ===========================================================================
-- AGRO ERP — relational schema (SQLite / node:sqlite).
-- Money is stored as INTEGER minor units (centimes). Booleans are 0/1.
-- Timestamps are ISO-8601 UTC text; reporting boundaries use Africa/Algiers.
-- Soft deletion uses `archived_at`; financial/stock history is never hard-deleted.
-- See docs/DATA_MODEL.md for the full ERD and relationship notes.
-- ===========================================================================

-- --- Identity & authorization ----------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT UNIQUE NOT NULL,
  name_fr       TEXT NOT NULL,
  name_ar       TEXT NOT NULL,
  description   TEXT,
  manager_id    INTEGER,
  budget_minor  INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS employees (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  reference      TEXT UNIQUE NOT NULL,
  first_name     TEXT NOT NULL,
  last_name      TEXT NOT NULL,
  job_title      TEXT,
  department_id  INTEGER REFERENCES departments(id),
  phone          TEXT,
  email          TEXT,
  address        TEXT,
  hire_date      TEXT,
  employment_type TEXT,
  salary_minor   INTEGER NOT NULL DEFAULT 0,
  status         TEXT NOT NULL DEFAULT 'actif',
  archived_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT UNIQUE NOT NULL,
  password_hash  TEXT NOT NULL,
  account_type   TEXT NOT NULL CHECK (account_type IN ('ADMIN','WORKER','FARMER','CLIENT')),
  full_name      TEXT NOT NULL,
  locale         TEXT NOT NULL DEFAULT 'fr',
  theme          TEXT NOT NULL DEFAULT 'light',
  employee_id    INTEGER REFERENCES employees(id),
  farmer_id      INTEGER,
  client_id      INTEGER,
  template_id    TEXT,
  is_active      INTEGER NOT NULL DEFAULT 1,
  last_login_at  TEXT,
  failed_logins  INTEGER NOT NULL DEFAULT 0,
  locked_until   TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id          TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at  TEXT NOT NULL,
  user_agent  TEXT,
  ip          TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- Per-user permission grants (overrides on top of the template). Each row is a
-- granted key with a record scope. Explicit deny uses effect='deny'.
CREATE TABLE IF NOT EXISTS user_permissions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  perm_key     TEXT NOT NULL,
  scope        TEXT NOT NULL DEFAULT 'all',
  effect       TEXT NOT NULL DEFAULT 'allow' CHECK (effect IN ('allow','deny')),
  source       TEXT NOT NULL DEFAULT 'override',  -- 'template' | 'override'
  threshold_minor INTEGER,
  expires_at   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, perm_key)
);
CREATE INDEX IF NOT EXISTS idx_userperm_user ON user_permissions(user_id);

-- Finance/resource scope: which cash registers a worker may operate.
CREATE TABLE IF NOT EXISTS cash_register_access (
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cash_register_id INTEGER NOT NULL,
  PRIMARY KEY (user_id, cash_register_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id    INTEGER,
  actor_name  TEXT,
  action      TEXT NOT NULL,
  module      TEXT,
  entity      TEXT,
  entity_id   INTEGER,
  reference   TEXT,
  summary     TEXT,
  metadata    TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);

CREATE TABLE IF NOT EXISTS reference_sequences (
  prefix   TEXT NOT NULL,
  year     INTEGER NOT NULL,
  counter  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (prefix, year)
);

-- --- Relationship management ------------------------------------------------
CREATE TABLE IF NOT EXISTS farmers (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  reference       TEXT UNIQUE NOT NULL,
  first_name      TEXT NOT NULL,
  last_name       TEXT NOT NULL,
  legal_status    TEXT,
  company_name    TEXT,
  national_id     TEXT,            -- protected; only exposed with identity.view
  phone           TEXT,
  phone_secondary TEXT,
  email           TEXT,
  address         TEXT,
  wilaya          TEXT,
  commune         TEXT,
  locale          TEXT NOT NULL DEFAULT 'fr',
  main_activity   TEXT,
  specialties     TEXT,
  experience_years INTEGER,
  acquisition_source TEXT,
  category        TEXT,
  priority        TEXT NOT NULL DEFAULT 'normale',
  department_id   INTEGER REFERENCES departments(id),
  responsible_id  INTEGER REFERENCES employees(id),  -- assigned worker
  status          TEXT NOT NULL DEFAULT 'prospect',
  tags            TEXT,
  notes           TEXT,
  registered_at   TEXT,
  archived_at     TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_farmers_status ON farmers(status);
CREATE INDEX IF NOT EXISTS idx_farmers_resp ON farmers(responsible_id);
CREATE INDEX IF NOT EXISTS idx_farmers_dept ON farmers(department_id);

CREATE TABLE IF NOT EXISTS farms (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  reference      TEXT UNIQUE NOT NULL,
  farmer_id      INTEGER NOT NULL REFERENCES farmers(id),
  name           TEXT NOT NULL,
  address        TEXT,
  wilaya         TEXT,
  commune        TEXT,
  gps_lat        REAL,
  gps_lng        REAL,
  total_area_m2  INTEGER NOT NULL DEFAULT 0,
  cultivated_area_m2 INTEGER NOT NULL DEFAULT 0,
  tenure_type    TEXT,
  water_source   TEXT,
  irrigation     TEXT,
  infrastructure TEXT,
  notes          TEXT,
  archived_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_farms_farmer ON farms(farmer_id);

CREATE TABLE IF NOT EXISTS parcels (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  code           TEXT NOT NULL,
  farm_id        INTEGER NOT NULL REFERENCES farms(id),
  area_m2        INTEGER NOT NULL DEFAULT 0,
  soil_type      TEXT,
  current_crop   TEXT,
  irrigation_method TEXT,
  notes          TEXT,
  archived_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_parcels_farm ON parcels(farm_id);

CREATE TABLE IF NOT EXISTS clients (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  reference       TEXT UNIQUE NOT NULL,
  client_type     TEXT NOT NULL DEFAULT 'particulier',
  name            TEXT NOT NULL,
  contact_person  TEXT,
  phone           TEXT,
  email           TEXT,
  address         TEXT,
  wilaya          TEXT,
  commune         TEXT,
  activity        TEXT,
  tax_id          TEXT,
  category        TEXT,
  commercial_id   INTEGER REFERENCES employees(id),
  payment_terms   TEXT,
  credit_limit_minor INTEGER NOT NULL DEFAULT 0,
  status          TEXT NOT NULL DEFAULT 'prospect',
  notes           TEXT,
  archived_at     TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_clients_status ON clients(status);
CREATE INDEX IF NOT EXISTS idx_clients_commercial ON clients(commercial_id);

CREATE TABLE IF NOT EXISTS suppliers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  category      TEXT,
  contact_person TEXT,
  phone         TEXT,
  email         TEXT,
  address       TEXT,
  wilaya        TEXT,
  tax_id        TEXT,
  bank_rib      TEXT,            -- restricted; masked in general UI
  payment_terms TEXT,
  rating        INTEGER,
  status        TEXT NOT NULL DEFAULT 'actif',
  notes         TEXT,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS partners (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  category      TEXT,
  specialties   TEXT,
  contact_person TEXT,
  phone         TEXT,
  email         TEXT,
  coverage      TEXT,
  status        TEXT NOT NULL DEFAULT 'actif',
  notes         TEXT,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS service_requests (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  reference      TEXT UNIQUE NOT NULL,
  source         TEXT,
  request_type   TEXT,
  subject        TEXT NOT NULL,
  description    TEXT,
  priority       TEXT NOT NULL DEFAULT 'normale',
  farmer_id      INTEGER REFERENCES farmers(id),
  client_id      INTEGER REFERENCES clients(id),
  department_id  INTEGER REFERENCES departments(id),
  assigned_id    INTEGER REFERENCES employees(id),
  received_at    TEXT,
  due_at         TEXT,
  status         TEXT NOT NULL DEFAULT 'nouvelle',
  resolution     TEXT,
  archived_at    TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_requests_status ON service_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_assigned ON service_requests(assigned_id);

CREATE TABLE IF NOT EXISTS complaints (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  category      TEXT,
  priority      TEXT NOT NULL DEFAULT 'normale',
  farmer_id     INTEGER REFERENCES farmers(id),
  client_id     INTEGER REFERENCES clients(id),
  assigned_id   INTEGER REFERENCES employees(id),
  subject       TEXT NOT NULL,
  description   TEXT,
  status        TEXT NOT NULL DEFAULT 'nouvelle',
  resolution    TEXT,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- --- Operations -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS field_visits (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  farmer_id     INTEGER REFERENCES farmers(id),
  farm_id       INTEGER REFERENCES farms(id),
  project_id    INTEGER,
  department_id INTEGER REFERENCES departments(id),
  specialist_id INTEGER REFERENCES employees(id),
  purpose       TEXT,
  scheduled_at  TEXT,
  completed_at  TEXT,
  findings      TEXT,
  recommendations TEXT,
  travel_expense_minor INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'planifiee',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_visits_specialist ON field_visits(specialist_id);
CREATE INDEX IF NOT EXISTS idx_visits_farmer ON field_visits(farmer_id);

CREATE TABLE IF NOT EXISTS technical_studies (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  farmer_id     INTEGER REFERENCES farmers(id),
  farm_id       INTEGER REFERENCES farms(id),
  department_id INTEGER REFERENCES departments(id),
  specialist_id INTEGER REFERENCES employees(id),
  title         TEXT NOT NULL,
  summary       TEXT,
  feasibility   TEXT,
  estimated_cost_minor INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  approved_by   INTEGER REFERENCES employees(id),
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quotations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  farmer_id     INTEGER REFERENCES farmers(id),
  client_id     INTEGER REFERENCES clients(id),
  study_id      INTEGER REFERENCES technical_studies(id),
  commercial_id INTEGER REFERENCES employees(id),
  issued_at     TEXT,
  expires_at    TEXT,
  subtotal_minor INTEGER NOT NULL DEFAULT 0,
  discount_minor INTEGER NOT NULL DEFAULT 0,
  tax_minor     INTEGER NOT NULL DEFAULT 0,
  total_minor   INTEGER NOT NULL DEFAULT 0,
  payment_terms TEXT,
  notes         TEXT,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  converted_contract_id INTEGER,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS quotation_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  quotation_id  INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,
  quantity      REAL NOT NULL DEFAULT 1,
  unit          TEXT,
  unit_price_minor INTEGER NOT NULL DEFAULT 0,
  discount_minor INTEGER NOT NULL DEFAULT 0,
  tax_rate      REAL NOT NULL DEFAULT 0,
  line_total_minor INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_quoteitems_quote ON quotation_items(quotation_id);

CREATE TABLE IF NOT EXISTS contracts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  title         TEXT NOT NULL,
  contract_type TEXT,
  farmer_id     INTEGER REFERENCES farmers(id),
  client_id     INTEGER REFERENCES clients(id),
  partner_id    INTEGER REFERENCES partners(id),
  quotation_id  INTEGER REFERENCES quotations(id),
  department_id INTEGER REFERENCES departments(id),
  responsible_id INTEGER REFERENCES employees(id),
  start_date    TEXT,
  end_date      TEXT,
  value_minor   INTEGER NOT NULL DEFAULT 0,
  commission_rate REAL NOT NULL DEFAULT 0,
  commission_basis TEXT,
  payment_terms TEXT,
  scope         TEXT,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  signed_at     TEXT,
  signed_snapshot TEXT,            -- frozen text of the signed version
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_contracts_status ON contracts(status);
CREATE INDEX IF NOT EXISTS idx_contracts_farmer ON contracts(farmer_id);

CREATE TABLE IF NOT EXISTS projects (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  title         TEXT NOT NULL,
  description   TEXT,
  farmer_id     INTEGER REFERENCES farmers(id),
  client_id     INTEGER REFERENCES clients(id),
  contract_id   INTEGER REFERENCES contracts(id),
  farm_id       INTEGER REFERENCES farms(id),
  department_id INTEGER REFERENCES departments(id),
  manager_id    INTEGER REFERENCES employees(id),
  project_type  TEXT,
  priority      TEXT NOT NULL DEFAULT 'normale',
  start_date    TEXT,
  planned_end   TEXT,
  actual_end    TEXT,
  planned_budget_minor INTEGER NOT NULL DEFAULT 0,
  actual_expense_minor INTEGER NOT NULL DEFAULT 0,
  progress      INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'planifie',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_projects_manager ON projects(manager_id);

CREATE TABLE IF NOT EXISTS project_members (
  project_id   INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  employee_id  INTEGER NOT NULL REFERENCES employees(id),
  role         TEXT,
  PRIMARY KEY (project_id, employee_id)
);

CREATE TABLE IF NOT EXISTS tasks (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  title         TEXT NOT NULL,
  description   TEXT,
  project_id    INTEGER REFERENCES projects(id),
  department_id INTEGER REFERENCES departments(id),
  assignee_id   INTEGER REFERENCES employees(id),
  priority      TEXT NOT NULL DEFAULT 'normale',
  start_date    TEXT,
  due_date      TEXT,
  weight        INTEGER NOT NULL DEFAULT 1,
  progress      INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'a_faire',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON tasks(assignee_id);

CREATE TABLE IF NOT EXISTS interventions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  subject       TEXT NOT NULL,
  project_id    INTEGER REFERENCES projects(id),
  farm_id       INTEGER REFERENCES farms(id),
  equipment_id  INTEGER,
  urgency       TEXT NOT NULL DEFAULT 'normale',
  technician_id INTEGER REFERENCES employees(id),
  scheduled_at  TEXT,
  completed_at  TEXT,
  diagnosis     TEXT,
  action_taken  TEXT,
  cost_minor    INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'planifiee',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- --- Agriculture ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS production_cycles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  farmer_id     INTEGER REFERENCES farmers(id),
  farm_id       INTEGER REFERENCES farms(id),
  parcel_id     INTEGER REFERENCES parcels(id),
  crop_type     TEXT NOT NULL,
  variety       TEXT,
  planted_at    TEXT,
  expected_harvest TEXT,
  area_m2       INTEGER NOT NULL DEFAULT 0,
  expected_yield_kg INTEGER NOT NULL DEFAULT 0,
  actual_yield_kg INTEGER,
  status        TEXT NOT NULL DEFAULT 'en_cours',
  notes         TEXT,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS harvests (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  cycle_id      INTEGER REFERENCES production_cycles(id),
  farmer_id     INTEGER REFERENCES farmers(id),
  product_id    INTEGER,
  harvested_at  TEXT,
  quantity_kg   INTEGER NOT NULL DEFAULT 0,
  quality_grade TEXT,
  loss_kg       INTEGER NOT NULL DEFAULT 0,
  batch_ref     TEXT,
  status        TEXT NOT NULL DEFAULT 'enregistree',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- --- Commerce ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS product_categories (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  name_fr  TEXT NOT NULL,
  name_ar  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  name_fr       TEXT NOT NULL,
  name_ar       TEXT NOT NULL,
  category_id   INTEGER REFERENCES product_categories(id),
  kind          TEXT NOT NULL DEFAULT 'product', -- 'product' | 'service'
  unit          TEXT NOT NULL DEFAULT 'kg',
  purchase_price_minor INTEGER NOT NULL DEFAULT 0,
  selling_price_minor INTEGER NOT NULL DEFAULT 0,
  is_published  INTEGER NOT NULL DEFAULT 0,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farmer_offers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  farmer_id     INTEGER NOT NULL REFERENCES farmers(id),
  product_id    INTEGER REFERENCES products(id),
  label         TEXT NOT NULL,
  quantity      REAL NOT NULL DEFAULT 0,
  unit          TEXT NOT NULL DEFAULT 'kg',
  proposed_price_minor INTEGER NOT NULL DEFAULT 0,
  available_from TEXT,
  expires_at    TEXT,
  quality       TEXT,
  wilaya        TEXT,
  status        TEXT NOT NULL DEFAULT 'brouillon', -- brouillon|en_validation|approuvee|publiee|expiree
  approved_by   INTEGER REFERENCES employees(id),
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_offers_farmer ON farmer_offers(farmer_id);
CREATE INDEX IF NOT EXISTS idx_offers_status ON farmer_offers(status);

CREATE TABLE IF NOT EXISTS customer_demands (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  client_id     INTEGER NOT NULL REFERENCES clients(id),
  product_id    INTEGER REFERENCES products(id),
  label         TEXT NOT NULL,
  quantity      REAL NOT NULL DEFAULT 0,
  unit          TEXT NOT NULL DEFAULT 'kg',
  target_price_minor INTEGER NOT NULL DEFAULT 0,
  quality       TEXT,
  wilaya        TEXT,
  delivery_date TEXT,
  urgency       TEXT NOT NULL DEFAULT 'normale',
  status        TEXT NOT NULL DEFAULT 'nouvelle',
  owner_id      INTEGER REFERENCES employees(id),
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sales_orders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  client_id     INTEGER NOT NULL REFERENCES clients(id),
  demand_id     INTEGER REFERENCES customer_demands(id),
  commercial_id INTEGER REFERENCES employees(id),
  order_date    TEXT,
  expected_delivery TEXT,
  model         TEXT NOT NULL DEFAULT 'agency', -- 'agency' | 'resale'
  subtotal_minor INTEGER NOT NULL DEFAULT 0,
  tax_minor     INTEGER NOT NULL DEFAULT 0,
  total_minor   INTEGER NOT NULL DEFAULT 0,
  deposit_minor INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_client ON sales_orders(client_id);

CREATE TABLE IF NOT EXISTS sales_order_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id    INTEGER REFERENCES products(id),
  label         TEXT NOT NULL,
  quantity      REAL NOT NULL DEFAULT 0,
  unit          TEXT NOT NULL DEFAULT 'kg',
  unit_price_minor INTEGER NOT NULL DEFAULT 0,
  line_total_minor INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS farmer_allocations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_item_id INTEGER NOT NULL REFERENCES sales_order_items(id) ON DELETE CASCADE,
  order_id      INTEGER NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  farmer_id     INTEGER NOT NULL REFERENCES farmers(id),
  offer_id      INTEGER REFERENCES farmer_offers(id),
  quantity      REAL NOT NULL DEFAULT 0,
  farmer_price_minor INTEGER NOT NULL DEFAULT 0,
  confirmed     INTEGER NOT NULL DEFAULT 0,
  settled       INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_alloc_farmer ON farmer_allocations(farmer_id);
CREATE INDEX IF NOT EXISTS idx_alloc_order ON farmer_allocations(order_id);

-- --- Purchasing & inventory -------------------------------------------------
CREATE TABLE IF NOT EXISTS warehouses (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT UNIQUE NOT NULL,
  name       TEXT NOT NULL,
  location   TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  sku           TEXT UNIQUE NOT NULL,
  name_fr       TEXT NOT NULL,
  name_ar       TEXT NOT NULL,
  unit          TEXT NOT NULL DEFAULT 'unite',
  category      TEXT,
  owner_type    TEXT NOT NULL DEFAULT 'company', -- 'company' | 'farmer'
  owner_farmer_id INTEGER REFERENCES farmers(id),
  min_stock     INTEGER NOT NULL DEFAULT 0,
  purchase_price_minor INTEGER NOT NULL DEFAULT 0,
  selling_price_minor INTEGER NOT NULL DEFAULT 0,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stock_movements (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  item_id       INTEGER NOT NULL REFERENCES inventory_items(id),
  warehouse_id  INTEGER REFERENCES warehouses(id),
  movement_type TEXT NOT NULL, -- entry|exit|transfer_in|transfer_out|adjustment|reservation|release|return|writeoff
  quantity      REAL NOT NULL DEFAULT 0,
  unit_cost_minor INTEGER NOT NULL DEFAULT 0,
  owner_type    TEXT NOT NULL DEFAULT 'company',
  owner_farmer_id INTEGER REFERENCES farmers(id),
  source_doc    TEXT,
  reason        TEXT,
  employee_id   INTEGER REFERENCES employees(id),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stockmov_item ON stock_movements(item_id);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  supplier_id   INTEGER REFERENCES suppliers(id),
  project_id    INTEGER REFERENCES projects(id),
  warehouse_id  INTEGER REFERENCES warehouses(id),
  order_date    TEXT,
  expected_at   TEXT,
  total_minor   INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  po_id         INTEGER NOT NULL REFERENCES purchase_orders(id) ON DELETE CASCADE,
  item_id       INTEGER REFERENCES inventory_items(id),
  label         TEXT NOT NULL,
  quantity      REAL NOT NULL DEFAULT 0,
  unit_price_minor INTEGER NOT NULL DEFAULT 0,
  received_qty  REAL NOT NULL DEFAULT 0,
  line_total_minor INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS equipment (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  category      TEXT,
  serial        TEXT,
  owner_type    TEXT NOT NULL DEFAULT 'company',
  farm_id       INTEGER REFERENCES farms(id),
  project_id    INTEGER REFERENCES projects(id),
  acquisition_cost_minor INTEGER NOT NULL DEFAULT 0,
  condition     TEXT,
  availability  TEXT NOT NULL DEFAULT 'disponible',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- --- Logistics --------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  registration  TEXT,
  model         TEXT,
  vehicle_type  TEXT,
  capacity_kg   INTEGER,
  driver_id     INTEGER,
  insurance_expiry TEXT,
  availability  TEXT NOT NULL DEFAULT 'disponible',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS drivers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  phone         TEXT,
  employee_id   INTEGER REFERENCES employees(id),
  is_external   INTEGER NOT NULL DEFAULT 0,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS deliveries (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  order_id      INTEGER REFERENCES sales_orders(id),
  client_id     INTEGER REFERENCES clients(id),
  vehicle_id    INTEGER REFERENCES vehicles(id),
  driver_id     INTEGER REFERENCES drivers(id),
  destination   TEXT,
  planned_at    TEXT,
  delivered_at  TEXT,
  transport_cost_minor INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'planifiee',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- --- Finance: chart of accounts & ledger ------------------------------------
CREATE TABLE IF NOT EXISTS financial_accounts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  code       TEXT UNIQUE NOT NULL,
  name_fr    TEXT NOT NULL,
  name_ar    TEXT NOT NULL,
  type       TEXT NOT NULL, -- asset|liability|equity|income|expense
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cash_registers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  label         TEXT NOT NULL,
  location      TEXT,
  responsible_id INTEGER REFERENCES employees(id),
  account_id    INTEGER REFERENCES financial_accounts(id),
  status        TEXT NOT NULL DEFAULT 'ouverte',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS bank_accounts (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  label         TEXT NOT NULL,
  bank_name     TEXT,
  rib           TEXT,            -- restricted; masked in general UI
  account_id    INTEGER REFERENCES financial_accounts(id),
  statement_balance_minor INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'actif',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- A financial transaction is a balanced set of ledger lines (double entry).
CREATE TABLE IF NOT EXISTS financial_transactions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  origin        TEXT,            -- 'cash'|'bank'|'transfer'|'invoice'|'settlement'|'expense'|'opening'
  posting_date  TEXT NOT NULL,
  document_date TEXT,
  description   TEXT,
  amount_minor  INTEGER NOT NULL DEFAULT 0, -- gross movement value (abs)
  status        TEXT NOT NULL DEFAULT 'comptabilisee',
  cash_register_id INTEGER REFERENCES cash_registers(id),
  bank_account_id INTEGER REFERENCES bank_accounts(id),
  farmer_id     INTEGER REFERENCES farmers(id),
  client_id     INTEGER REFERENCES clients(id),
  supplier_id   INTEGER REFERENCES suppliers(id),
  project_id    INTEGER REFERENCES projects(id),
  invoice_id    INTEGER,
  settlement_id INTEGER,
  transfer_id   INTEGER,
  category      TEXT,
  payment_method TEXT,
  created_by    INTEGER REFERENCES users(id),
  approved_by   INTEGER REFERENCES users(id),
  posted_by     INTEGER REFERENCES users(id),
  reversed_by_tx INTEGER REFERENCES financial_transactions(id),
  idempotency_key TEXT UNIQUE,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_fintx_cash ON financial_transactions(cash_register_id);
CREATE INDEX IF NOT EXISTS idx_fintx_bank ON financial_transactions(bank_account_id);
CREATE INDEX IF NOT EXISTS idx_fintx_date ON financial_transactions(posting_date);

CREATE TABLE IF NOT EXISTS ledger_entry_lines (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  transaction_id INTEGER NOT NULL REFERENCES financial_transactions(id) ON DELETE CASCADE,
  account_id    INTEGER NOT NULL REFERENCES financial_accounts(id),
  debit_minor   INTEGER NOT NULL DEFAULT 0,
  credit_minor  INTEGER NOT NULL DEFAULT 0,
  memo          TEXT
);
CREATE INDEX IF NOT EXISTS idx_ledger_tx ON ledger_entry_lines(transaction_id);
CREATE INDEX IF NOT EXISTS idx_ledger_account ON ledger_entry_lines(account_id);

CREATE TABLE IF NOT EXISTS internal_transfers (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  from_type     TEXT NOT NULL, -- 'cash'|'bank'
  from_id       INTEGER NOT NULL,
  to_type       TEXT NOT NULL,
  to_id         INTEGER NOT NULL,
  amount_minor  INTEGER NOT NULL,
  fee_minor     INTEGER NOT NULL DEFAULT 0,
  transfer_date TEXT,
  transaction_id INTEGER REFERENCES financial_transactions(id),
  status        TEXT NOT NULL DEFAULT 'comptabilise',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cash_sessions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  cash_register_id INTEGER NOT NULL REFERENCES cash_registers(id),
  opened_by     INTEGER REFERENCES users(id),
  opened_at     TEXT,
  opening_balance_minor INTEGER NOT NULL DEFAULT 0,
  closing_balance_minor INTEGER,
  counted_minor INTEGER,
  difference_minor INTEGER,
  closed_at     TEXT,
  closed_by     INTEGER REFERENCES users(id),
  status        TEXT NOT NULL DEFAULT 'ouverte',
  notes         TEXT
);

CREATE TABLE IF NOT EXISTS bank_statement_lines (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  bank_account_id INTEGER NOT NULL REFERENCES bank_accounts(id),
  line_date     TEXT,
  label         TEXT,
  amount_minor  INTEGER NOT NULL,
  line_hash     TEXT UNIQUE,     -- duplicate-import detection
  matched_tx_id INTEGER REFERENCES financial_transactions(id),
  status        TEXT NOT NULL DEFAULT 'non_rapprochee',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS invoices (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  invoice_type  TEXT NOT NULL DEFAULT 'client', -- client|supplier|service
  client_id     INTEGER REFERENCES clients(id),
  supplier_id   INTEGER REFERENCES suppliers(id),
  farmer_id     INTEGER REFERENCES farmers(id),
  order_id      INTEGER REFERENCES sales_orders(id),
  contract_id   INTEGER REFERENCES contracts(id),
  issue_date    TEXT,
  due_date      TEXT,
  subtotal_minor INTEGER NOT NULL DEFAULT 0,
  tax_minor     INTEGER NOT NULL DEFAULT 0,
  total_minor   INTEGER NOT NULL DEFAULT 0,
  paid_minor    INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);

CREATE TABLE IF NOT EXISTS invoice_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id    INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  label         TEXT NOT NULL,
  quantity      REAL NOT NULL DEFAULT 1,
  unit_price_minor INTEGER NOT NULL DEFAULT 0,
  tax_rate      REAL NOT NULL DEFAULT 0,
  line_total_minor INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS payments (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  direction     TEXT NOT NULL, -- 'in' | 'out'
  counterparty_type TEXT,      -- client|supplier|farmer
  counterparty_id INTEGER,
  amount_minor  INTEGER NOT NULL,
  allocated_minor INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT,
  payment_date  TEXT,
  transaction_id INTEGER REFERENCES financial_transactions(id),
  notes         TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS payment_allocations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  payment_id    INTEGER NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  invoice_id    INTEGER NOT NULL REFERENCES invoices(id),
  amount_minor  INTEGER NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_payalloc_invoice ON payment_allocations(invoice_id);

CREATE TABLE IF NOT EXISTS expenses (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  category      TEXT NOT NULL,
  amount_minor  INTEGER NOT NULL,
  expense_date  TEXT,
  beneficiary   TEXT,
  project_id    INTEGER REFERENCES projects(id),
  department_id INTEGER REFERENCES departments(id),
  employee_id   INTEGER REFERENCES employees(id),
  payment_account_type TEXT,    -- cash|bank
  payment_account_id INTEGER,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  transaction_id INTEGER REFERENCES financial_transactions(id),
  approved_by   INTEGER REFERENCES users(id),
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS commission_rules (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  rule_type     TEXT NOT NULL, -- percentage|fixed|per_kg
  rate          REAL NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farmer_settlements (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  farmer_id     INTEGER NOT NULL REFERENCES farmers(id),
  gross_minor   INTEGER NOT NULL DEFAULT 0,
  commission_minor INTEGER NOT NULL DEFAULT 0,
  deductions_minor INTEGER NOT NULL DEFAULT 0,
  advances_minor INTEGER NOT NULL DEFAULT 0,
  net_payable_minor INTEGER NOT NULL DEFAULT 0,
  paid_minor    INTEGER NOT NULL DEFAULT 0,
  status        TEXT NOT NULL DEFAULT 'brouillon',
  approved_by   INTEGER REFERENCES users(id),
  transaction_id INTEGER REFERENCES financial_transactions(id),
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farmer_settlement_items (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  settlement_id INTEGER NOT NULL REFERENCES farmer_settlements(id) ON DELETE CASCADE,
  allocation_id INTEGER NOT NULL REFERENCES farmer_allocations(id),
  gross_minor   INTEGER NOT NULL DEFAULT 0,
  commission_minor INTEGER NOT NULL DEFAULT 0,
  net_minor     INTEGER NOT NULL DEFAULT 0,
  UNIQUE(allocation_id)   -- an allocation can only be settled once
);

CREATE TABLE IF NOT EXISTS budgets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  department_id INTEGER REFERENCES departments(id),
  project_id    INTEGER REFERENCES projects(id),
  category      TEXT,
  period_year   INTEGER,
  planned_minor INTEGER NOT NULL DEFAULT 0,
  actual_minor  INTEGER NOT NULL DEFAULT 0,
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS check_records (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  check_number  TEXT,
  bank_name     TEXT,
  beneficiary   TEXT,
  amount_minor  INTEGER NOT NULL,
  issue_date    TEXT,
  due_date      TEXT,
  status        TEXT NOT NULL DEFAULT 'en_attente',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- --- HR ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendance (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id),
  day         TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'present',
  hours       REAL NOT NULL DEFAULT 8,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reference   TEXT UNIQUE NOT NULL,
  employee_id INTEGER NOT NULL REFERENCES employees(id),
  leave_type  TEXT,
  start_date  TEXT,
  end_date    TEXT,
  status      TEXT NOT NULL DEFAULT 'en_attente',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS salary_records (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reference   TEXT UNIQUE NOT NULL,
  employee_id INTEGER NOT NULL REFERENCES employees(id),
  period      TEXT,
  amount_minor INTEGER NOT NULL DEFAULT 0,
  advance_minor INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'brouillon',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- --- Platform ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reference     TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  category      TEXT,
  entity        TEXT,
  entity_id     INTEGER,
  file_path     TEXT,
  mime_type     TEXT,
  size_bytes    INTEGER,
  uploaded_by   INTEGER REFERENCES users(id),
  archived_at   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER REFERENCES users(id),
  type        TEXT,
  title       TEXT NOT NULL,
  body        TEXT,
  link        TEXT,
  is_read     INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, is_read);

CREATE TABLE IF NOT EXISTS calendar_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  event_type  TEXT,
  start_at    TEXT,
  end_at      TEXT,
  department_id INTEGER REFERENCES departments(id),
  employee_id INTEGER REFERENCES employees(id),
  entity      TEXT,
  entity_id   INTEGER,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS company_settings (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  name        TEXT NOT NULL DEFAULT 'AGRO ERP',
  logo_url    TEXT,
  address     TEXT,
  phone       TEXT,
  email       TEXT,
  tax_id      TEXT,
  default_tax_rate REAL NOT NULL DEFAULT 0.19,
  primary_color TEXT,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saved_reports (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  report_type TEXT NOT NULL,
  config      TEXT,
  created_by  INTEGER REFERENCES users(id),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

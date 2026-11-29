import type { Router } from 'express';
import { z } from 'zod';
import { crudRouter } from '../http/crud.js';
import type { RequestContext } from '../http/context.js';

// --- Common zod field helpers ----------------------------------------------
const s = z.string().trim();
const os = z.string().trim().optional();
const oi = z.coerce.number().int().optional();
const money = z.coerce.number().int().optional();

type Cols = Record<string, unknown>;

export interface ResourceMount {
  module: string;
  router: Router;
}

const mounts: ResourceMount[] = [];
function mount(module: string, router: Router): void {
  mounts.push({ module, router });
}

// --- Departments ------------------------------------------------------------
mount(
  'departments',
  crudRouter({
    module: 'departments',
    table: 'departments',
    referencePrefix: undefined,
    referenceColumn: 'code',
    searchColumns: ['code', 'name_fr', 'name_ar', 'description'],
    sortable: ['code', 'name_fr', 'created_at'],
    defaultSort: 'code',
    createSchema: z.object({
      code: s,
      name_fr: s,
      name_ar: s,
      description: os,
      manager_id: oi,
      budget_minor: money,
      is_active: oi,
    }),
    updateSchema: z
      .object({
        name_fr: os,
        name_ar: os,
        description: os,
        manager_id: oi,
        budget_minor: money,
        is_active: oi,
      })
      .partial(),
  }),
);

// --- Farmers ----------------------------------------------------------------
mount(
  'farmers',
  crudRouter({
    module: 'farmers',
    table: 'farmers',
    referencePrefix: 'AGR',
    searchColumns: ['reference', 'first_name', 'last_name', 'phone', 'wilaya', 'commune', 'company_name'],
    sortable: ['reference', 'last_name', 'status', 'created_at'],
    defaultSort: 'created_at',
    sensitiveFields: [
      { field: 'national_id', permKey: 'farmers.identity.view' },
    ],
    scope: {
      assigned: (c: RequestContext) => ({ clause: 't.responsible_id = ?', params: [c.employeeId] }),
      department: (c: RequestContext) => ({ clause: 't.department_id = ?', params: [c.departmentId] }),
    },
    createSchema: z.object({
      first_name: s,
      last_name: s,
      phone: os,
      phone_secondary: os,
      email: os,
      legal_status: os,
      company_name: os,
      national_id: os,
      address: os,
      wilaya: os,
      commune: os,
      locale: os,
      main_activity: os,
      specialties: os,
      experience_years: oi,
      acquisition_source: os,
      category: os,
      priority: os,
      department_id: oi,
      responsible_id: oi,
      status: os,
      tags: os,
      notes: os,
    }),
    updateSchema: z
      .object({
        first_name: os,
        last_name: os,
        phone: os,
        phone_secondary: os,
        email: os,
        legal_status: os,
        company_name: os,
        national_id: os,
        address: os,
        wilaya: os,
        commune: os,
        main_activity: os,
        specialties: os,
        experience_years: oi,
        category: os,
        priority: os,
        department_id: oi,
        responsible_id: oi,
        status: os,
        tags: os,
        notes: os,
      })
      .partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'prospect', registered_at: new Date().toISOString() }),
  }),
);

// --- Farms ------------------------------------------------------------------
mount(
  'farms',
  crudRouter({
    module: 'farms',
    table: 'farms',
    referencePrefix: 'EXP',
    searchColumns: ['reference', 'name', 'wilaya', 'commune'],
    sortable: ['reference', 'name', 'created_at'],
    defaultSort: 'created_at',
    scope: {
      assigned: (c: RequestContext) => ({
        clause: 't.farmer_id IN (SELECT id FROM farmers WHERE responsible_id = ?)',
        params: [c.employeeId],
      }),
      department: (c: RequestContext) => ({
        clause: 't.farmer_id IN (SELECT id FROM farmers WHERE department_id = ?)',
        params: [c.departmentId],
      }),
    },
    createSchema: z.object({
      farmer_id: z.coerce.number().int(),
      name: s,
      address: os,
      wilaya: os,
      commune: os,
      gps_lat: z.coerce.number().optional(),
      gps_lng: z.coerce.number().optional(),
      total_area_m2: money,
      cultivated_area_m2: money,
      tenure_type: os,
      water_source: os,
      irrigation: os,
      infrastructure: os,
      notes: os,
    }),
    updateSchema: z
      .object({
        name: os,
        address: os,
        wilaya: os,
        commune: os,
        gps_lat: z.coerce.number().optional(),
        gps_lng: z.coerce.number().optional(),
        total_area_m2: money,
        cultivated_area_m2: money,
        tenure_type: os,
        water_source: os,
        irrigation: os,
        infrastructure: os,
        notes: os,
      })
      .partial(),
  }),
);

// --- Parcels ----------------------------------------------------------------
mount(
  'parcels',
  crudRouter({
    module: 'parcels',
    table: 'parcels',
    referenceColumn: 'code',
    searchColumns: ['code', 'soil_type', 'current_crop'],
    sortable: ['code', 'created_at'],
    defaultSort: 'created_at',
    createSchema: z.object({
      code: s,
      farm_id: z.coerce.number().int(),
      area_m2: money,
      soil_type: os,
      current_crop: os,
      irrigation_method: os,
      notes: os,
    }),
    updateSchema: z.object({ area_m2: money, soil_type: os, current_crop: os, irrigation_method: os, notes: os }).partial(),
  }),
);

// --- Clients ----------------------------------------------------------------
mount(
  'clients',
  crudRouter({
    module: 'clients',
    table: 'clients',
    referencePrefix: 'CLI',
    searchColumns: ['reference', 'name', 'contact_person', 'phone', 'wilaya', 'activity'],
    sortable: ['reference', 'name', 'status', 'created_at'],
    defaultSort: 'created_at',
    sensitiveFields: [{ field: 'credit_limit_minor', permKey: 'clients.financial.view' }],
    scope: {
      assigned: (c: RequestContext) => ({ clause: 't.commercial_id = ?', params: [c.employeeId] }),
    },
    createSchema: z.object({
      client_type: os,
      name: s,
      contact_person: os,
      phone: os,
      email: os,
      address: os,
      wilaya: os,
      commune: os,
      activity: os,
      tax_id: os,
      category: os,
      commercial_id: oi,
      payment_terms: os,
      credit_limit_minor: money,
      status: os,
      notes: os,
    }),
    updateSchema: z
      .object({
        client_type: os,
        name: os,
        contact_person: os,
        phone: os,
        email: os,
        address: os,
        wilaya: os,
        commune: os,
        activity: os,
        tax_id: os,
        category: os,
        commercial_id: oi,
        payment_terms: os,
        credit_limit_minor: money,
        status: os,
        notes: os,
      })
      .partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'prospect' }),
  }),
);

// --- Suppliers --------------------------------------------------------------
mount(
  'suppliers',
  crudRouter({
    module: 'suppliers',
    table: 'suppliers',
    referencePrefix: 'FRN',
    searchColumns: ['reference', 'name', 'category', 'phone', 'wilaya'],
    sortable: ['reference', 'name', 'created_at'],
    defaultSort: 'created_at',
    sensitiveFields: [{ field: 'bank_rib', permKey: 'suppliers.financial.view' }],
    createSchema: z.object({
      name: s,
      category: os,
      contact_person: os,
      phone: os,
      email: os,
      address: os,
      wilaya: os,
      tax_id: os,
      bank_rib: os,
      payment_terms: os,
      rating: oi,
      status: os,
      notes: os,
    }),
    updateSchema: z
      .object({
        name: os,
        category: os,
        contact_person: os,
        phone: os,
        email: os,
        address: os,
        wilaya: os,
        tax_id: os,
        bank_rib: os,
        payment_terms: os,
        rating: oi,
        status: os,
        notes: os,
      })
      .partial(),
  }),
);

// --- Partners ---------------------------------------------------------------
mount(
  'partners',
  crudRouter({
    module: 'partners',
    table: 'partners',
    referencePrefix: 'PRT',
    searchColumns: ['reference', 'name', 'category', 'coverage'],
    sortable: ['reference', 'name', 'created_at'],
    defaultSort: 'created_at',
    createSchema: z.object({
      name: s,
      category: os,
      specialties: os,
      contact_person: os,
      phone: os,
      email: os,
      coverage: os,
      status: os,
      notes: os,
    }),
    updateSchema: z.object({ name: os, category: os, specialties: os, contact_person: os, phone: os, email: os, coverage: os, status: os, notes: os }).partial(),
  }),
);

// --- Service requests -------------------------------------------------------
mount(
  'requests',
  crudRouter({
    module: 'requests',
    table: 'service_requests',
    entity: 'service_request',
    referencePrefix: 'DEM',
    searchColumns: ['reference', 'subject', 'request_type'],
    sortable: ['reference', 'status', 'priority', 'created_at'],
    defaultSort: 'created_at',
    scope: {
      assigned: (c: RequestContext) => ({ clause: 't.assigned_id = ?', params: [c.employeeId] }),
      department: (c: RequestContext) => ({ clause: 't.department_id = ?', params: [c.departmentId] }),
    },
    createSchema: z.object({
      source: os,
      request_type: os,
      subject: s,
      description: os,
      priority: os,
      farmer_id: oi,
      client_id: oi,
      department_id: oi,
      assigned_id: oi,
      received_at: os,
      due_at: os,
      status: os,
    }),
    updateSchema: z.object({ request_type: os, subject: os, description: os, priority: os, department_id: oi, assigned_id: oi, due_at: os, status: os, resolution: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'nouvelle', received_at: (data.received_at as string) ?? new Date().toISOString() }),
  }),
);

// --- Field visits -----------------------------------------------------------
mount(
  'visits',
  crudRouter({
    module: 'visits',
    table: 'field_visits',
    entity: 'field_visit',
    referencePrefix: 'VIS',
    searchColumns: ['reference', 'purpose'],
    sortable: ['reference', 'status', 'scheduled_at', 'created_at'],
    defaultSort: 'scheduled_at',
    scope: { assigned: (c: RequestContext) => ({ clause: 't.specialist_id = ?', params: [c.employeeId] }) },
    createSchema: z.object({
      farmer_id: oi,
      farm_id: oi,
      project_id: oi,
      department_id: oi,
      specialist_id: oi,
      purpose: os,
      scheduled_at: os,
      findings: os,
      recommendations: os,
      travel_expense_minor: money,
      status: os,
    }),
    updateSchema: z.object({ specialist_id: oi, purpose: os, scheduled_at: os, completed_at: os, findings: os, recommendations: os, travel_expense_minor: money, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'planifiee' }),
  }),
);

// --- Technical studies ------------------------------------------------------
mount(
  'studies',
  crudRouter({
    module: 'studies',
    table: 'technical_studies',
    entity: 'technical_study',
    referencePrefix: 'ETU',
    searchColumns: ['reference', 'title', 'summary'],
    sortable: ['reference', 'status', 'created_at'],
    defaultSort: 'created_at',
    scope: { assigned: (c: RequestContext) => ({ clause: 't.specialist_id = ?', params: [c.employeeId] }) },
    createSchema: z.object({
      farmer_id: oi,
      farm_id: oi,
      department_id: oi,
      specialist_id: oi,
      title: s,
      summary: os,
      feasibility: os,
      estimated_cost_minor: money,
      status: os,
    }),
    updateSchema: z.object({ title: os, summary: os, feasibility: os, estimated_cost_minor: money, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'brouillon' }),
  }),
);

// --- Contracts --------------------------------------------------------------
mount(
  'contracts',
  crudRouter({
    module: 'contracts',
    table: 'contracts',
    referencePrefix: 'CTR',
    searchColumns: ['reference', 'title', 'contract_type'],
    sortable: ['reference', 'status', 'start_date', 'created_at'],
    defaultSort: 'created_at',
    scope: {
      assigned: (c: RequestContext) => ({ clause: 't.responsible_id = ?', params: [c.employeeId] }),
      department: (c: RequestContext) => ({ clause: 't.department_id = ?', params: [c.departmentId] }),
    },
    createSchema: z.object({
      title: s,
      contract_type: os,
      farmer_id: oi,
      client_id: oi,
      partner_id: oi,
      quotation_id: oi,
      department_id: oi,
      responsible_id: oi,
      start_date: os,
      end_date: os,
      value_minor: money,
      commission_rate: z.coerce.number().optional(),
      commission_basis: os,
      payment_terms: os,
      scope: os,
      status: os,
    }),
    updateSchema: z.object({ title: os, contract_type: os, department_id: oi, responsible_id: oi, start_date: os, end_date: os, value_minor: money, commission_rate: z.coerce.number().optional(), payment_terms: os, scope: os, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'brouillon' }),
  }),
);

// --- Projects ---------------------------------------------------------------
mount(
  'projects',
  crudRouter({
    module: 'projects',
    table: 'projects',
    referencePrefix: 'PRJ',
    searchColumns: ['reference', 'title', 'description'],
    sortable: ['reference', 'status', 'priority', 'planned_end', 'created_at'],
    defaultSort: 'created_at',
    scope: {
      assigned: (c: RequestContext) => ({
        clause: '(t.manager_id = ? OR t.id IN (SELECT project_id FROM project_members WHERE employee_id = ?))',
        params: [c.employeeId, c.employeeId],
      }),
      department: (c: RequestContext) => ({ clause: 't.department_id = ?', params: [c.departmentId] }),
    },
    createSchema: z.object({
      title: s,
      description: os,
      farmer_id: oi,
      client_id: oi,
      contract_id: oi,
      farm_id: oi,
      department_id: oi,
      manager_id: oi,
      project_type: os,
      priority: os,
      start_date: os,
      planned_end: os,
      planned_budget_minor: money,
      status: os,
    }),
    updateSchema: z.object({ title: os, description: os, department_id: oi, manager_id: oi, project_type: os, priority: os, start_date: os, planned_end: os, actual_end: os, planned_budget_minor: money, progress: oi, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'planifie' }),
  }),
);

// --- Tasks ------------------------------------------------------------------
mount(
  'tasks',
  crudRouter({
    module: 'tasks',
    table: 'tasks',
    referencePrefix: 'TCH',
    searchColumns: ['reference', 'title', 'description'],
    sortable: ['reference', 'status', 'priority', 'due_date', 'created_at'],
    defaultSort: 'created_at',
    scope: { assigned: (c: RequestContext) => ({ clause: 't.assignee_id = ?', params: [c.employeeId] }) },
    createSchema: z.object({
      title: s,
      description: os,
      project_id: oi,
      department_id: oi,
      assignee_id: oi,
      priority: os,
      start_date: os,
      due_date: os,
      weight: oi,
      status: os,
    }),
    updateSchema: z.object({ title: os, description: os, assignee_id: oi, priority: os, start_date: os, due_date: os, weight: oi, progress: oi, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'a_faire' }),
  }),
);

// --- Interventions ----------------------------------------------------------
mount(
  'interventions',
  crudRouter({
    module: 'interventions',
    table: 'interventions',
    referencePrefix: 'INT',
    searchColumns: ['reference', 'subject', 'diagnosis'],
    sortable: ['reference', 'status', 'urgency', 'created_at'],
    defaultSort: 'created_at',
    scope: { assigned: (c: RequestContext) => ({ clause: 't.technician_id = ?', params: [c.employeeId] }) },
    createSchema: z.object({
      subject: s,
      project_id: oi,
      farm_id: oi,
      equipment_id: oi,
      urgency: os,
      technician_id: oi,
      scheduled_at: os,
      diagnosis: os,
      action_taken: os,
      cost_minor: money,
      status: os,
    }),
    updateSchema: z.object({ subject: os, urgency: os, technician_id: oi, scheduled_at: os, completed_at: os, diagnosis: os, action_taken: os, cost_minor: money, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'planifiee' }),
  }),
);

// --- Production cycles (crops) ---------------------------------------------
mount(
  'crops',
  crudRouter({
    module: 'crops',
    table: 'production_cycles',
    entity: 'production_cycle',
    referencePrefix: 'CYC',
    searchColumns: ['reference', 'crop_type', 'variety'],
    sortable: ['reference', 'status', 'expected_harvest', 'created_at'],
    defaultSort: 'created_at',
    createSchema: z.object({
      farmer_id: oi,
      farm_id: oi,
      parcel_id: oi,
      crop_type: s,
      variety: os,
      planted_at: os,
      expected_harvest: os,
      area_m2: money,
      expected_yield_kg: money,
      status: os,
    }),
    updateSchema: z.object({ crop_type: os, variety: os, planted_at: os, expected_harvest: os, area_m2: money, expected_yield_kg: money, actual_yield_kg: money, status: os, notes: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'en_cours' }),
  }),
);

// --- Harvests ---------------------------------------------------------------
mount(
  'harvests',
  crudRouter({
    module: 'harvests',
    table: 'harvests',
    referencePrefix: 'REC',
    searchColumns: ['reference', 'batch_ref', 'quality_grade'],
    sortable: ['reference', 'status', 'harvested_at', 'created_at'],
    defaultSort: 'created_at',
    createSchema: z.object({
      cycle_id: oi,
      farmer_id: oi,
      product_id: oi,
      harvested_at: os,
      quantity_kg: money,
      quality_grade: os,
      loss_kg: money,
      batch_ref: os,
      status: os,
    }),
    updateSchema: z.object({ harvested_at: os, quantity_kg: money, quality_grade: os, loss_kg: money, batch_ref: os, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'enregistree' }),
  }),
);

// --- Products / catalog -----------------------------------------------------
mount(
  'catalog',
  crudRouter({
    module: 'catalog',
    table: 'products',
    entity: 'product',
    referencePrefix: 'PRD',
    searchColumns: ['reference', 'name_fr', 'name_ar'],
    sortable: ['reference', 'name_fr', 'created_at'],
    defaultSort: 'name_fr',
    createSchema: z.object({
      name_fr: s,
      name_ar: s,
      category_id: oi,
      kind: os,
      unit: os,
      purchase_price_minor: money,
      selling_price_minor: money,
      is_published: oi,
    }),
    updateSchema: z.object({ name_fr: os, name_ar: os, category_id: oi, kind: os, unit: os, purchase_price_minor: money, selling_price_minor: money, is_published: oi }).partial(),
  }),
);

// --- Farmer offers ----------------------------------------------------------
mount(
  'offers',
  crudRouter({
    module: 'offers',
    table: 'farmer_offers',
    entity: 'farmer_offer',
    referencePrefix: 'OFR',
    searchColumns: ['reference', 'label', 'wilaya', 'quality'],
    sortable: ['reference', 'status', 'created_at'],
    defaultSort: 'created_at',
    createSchema: z.object({
      farmer_id: z.coerce.number().int(),
      product_id: oi,
      label: s,
      quantity: z.coerce.number().optional(),
      unit: os,
      proposed_price_minor: money,
      available_from: os,
      expires_at: os,
      quality: os,
      wilaya: os,
      status: os,
    }),
    updateSchema: z.object({ label: os, quantity: z.coerce.number().optional(), unit: os, proposed_price_minor: money, available_from: os, expires_at: os, quality: os, wilaya: os, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'brouillon' }),
  }),
);

// --- Customer demands -------------------------------------------------------
mount(
  'demands',
  crudRouter({
    module: 'demands',
    table: 'customer_demands',
    entity: 'customer_demand',
    referencePrefix: 'BES',
    searchColumns: ['reference', 'label', 'wilaya'],
    sortable: ['reference', 'status', 'urgency', 'created_at'],
    defaultSort: 'created_at',
    scope: { assigned: (c: RequestContext) => ({ clause: 't.owner_id = ?', params: [c.employeeId] }) },
    createSchema: z.object({
      client_id: z.coerce.number().int(),
      product_id: oi,
      label: s,
      quantity: z.coerce.number().optional(),
      unit: os,
      target_price_minor: money,
      quality: os,
      wilaya: os,
      delivery_date: os,
      urgency: os,
      owner_id: oi,
      status: os,
    }),
    updateSchema: z.object({ label: os, quantity: z.coerce.number().optional(), unit: os, target_price_minor: money, quality: os, wilaya: os, delivery_date: os, urgency: os, owner_id: oi, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'nouvelle' }),
  }),
);

// --- Warehouses -------------------------------------------------------------
mount(
  'warehouses',
  crudRouter({
    module: 'warehouses',
    table: 'warehouses',
    referenceColumn: 'code',
    searchColumns: ['code', 'name', 'location'],
    sortable: ['code', 'name', 'created_at'],
    defaultSort: 'code',
    createSchema: z.object({ code: s, name: s, location: os }),
    updateSchema: z.object({ name: os, location: os }).partial(),
  }),
);

// --- Inventory items --------------------------------------------------------
mount(
  'inventory',
  crudRouter({
    module: 'inventory',
    table: 'inventory_items',
    entity: 'inventory_item',
    referenceColumn: 'sku',
    searchColumns: ['sku', 'name_fr', 'name_ar', 'category'],
    sortable: ['sku', 'name_fr', 'created_at'],
    defaultSort: 'name_fr',
    createSchema: z.object({
      sku: s,
      name_fr: s,
      name_ar: s,
      unit: os,
      category: os,
      owner_type: os,
      owner_farmer_id: oi,
      min_stock: money,
      purchase_price_minor: money,
      selling_price_minor: money,
    }),
    updateSchema: z.object({ name_fr: os, name_ar: os, unit: os, category: os, min_stock: money, purchase_price_minor: money, selling_price_minor: money }).partial(),
  }),
);

// --- Equipment --------------------------------------------------------------
mount(
  'equipment',
  crudRouter({
    module: 'equipment',
    table: 'equipment',
    referencePrefix: 'EQP',
    searchColumns: ['reference', 'name', 'category', 'serial'],
    sortable: ['reference', 'name', 'availability', 'created_at'],
    defaultSort: 'created_at',
    createSchema: z.object({
      name: s,
      category: os,
      serial: os,
      owner_type: os,
      farm_id: oi,
      project_id: oi,
      acquisition_cost_minor: money,
      condition: os,
      availability: os,
    }),
    updateSchema: z.object({ name: os, category: os, serial: os, condition: os, availability: os, farm_id: oi, project_id: oi }).partial(),
  }),
);

// --- Vehicles ---------------------------------------------------------------
mount(
  'vehicles',
  crudRouter({
    module: 'vehicles',
    table: 'vehicles',
    referencePrefix: 'VEH',
    searchColumns: ['reference', 'registration', 'model', 'vehicle_type'],
    sortable: ['reference', 'availability', 'created_at'],
    defaultSort: 'created_at',
    createSchema: z.object({ registration: os, model: os, vehicle_type: os, capacity_kg: oi, driver_id: oi, insurance_expiry: os, availability: os }),
    updateSchema: z.object({ registration: os, model: os, vehicle_type: os, capacity_kg: oi, driver_id: oi, insurance_expiry: os, availability: os }).partial(),
  }),
);

// --- Drivers ----------------------------------------------------------------
mount(
  'drivers',
  crudRouter({
    module: 'drivers',
    table: 'drivers',
    referencePrefix: 'CHF',
    searchColumns: ['reference', 'name', 'phone'],
    sortable: ['reference', 'name', 'created_at'],
    defaultSort: 'name',
    createSchema: z.object({ name: s, phone: os, employee_id: oi, is_external: oi }),
    updateSchema: z.object({ name: os, phone: os, employee_id: oi, is_external: oi }).partial(),
  }),
);

// --- Deliveries -------------------------------------------------------------
mount(
  'deliveries',
  crudRouter({
    module: 'deliveries',
    table: 'deliveries',
    referencePrefix: 'LIV',
    searchColumns: ['reference', 'destination'],
    sortable: ['reference', 'status', 'planned_at', 'created_at'],
    defaultSort: 'planned_at',
    scope: { own: (c: RequestContext) => ({ clause: 't.driver_id IN (SELECT id FROM drivers WHERE employee_id = ?)', params: [c.employeeId] }) },
    createSchema: z.object({ order_id: oi, client_id: oi, vehicle_id: oi, driver_id: oi, destination: os, planned_at: os, transport_cost_minor: money, status: os }),
    updateSchema: z.object({ vehicle_id: oi, driver_id: oi, destination: os, planned_at: os, delivered_at: os, transport_cost_minor: money, status: os }).partial(),
    transformCreate: (data) => ({ ...data, status: (data.status as string) ?? 'planifiee' }),
  }),
);

export const resourceRouters = mounts;

/* eslint-disable no-console */
import { getDb, run, scalar, transaction } from './connection.js';
import { migrate } from './migrate.js';
import { hashPassword } from '../auth/password.js';
import { clearAccountCache, postTransaction } from '../domain/ledger.js';
import { recordCashOpeningBalance, recordBankOpeningBalance, recordTransfer } from '../domain/cash.js';
import { buildSettlement, approveSettlement, paySettlement } from '../domain/settlement.js';
import { TEMPLATES, getTemplate } from '../../../shared/roles.js';
import { WILAYAS, COMMUNES } from '../data/reference.js';

// --- Deterministic PRNG (mulberry32) so re-seeds are reproducible -----------
function makeRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = makeRng(20260101);
const rand = () => rng();
const randInt = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)] as T;
const chance = (p: number) => rand() < p;
const money = (major: number) => Math.round(major * 100);

function dayOffset(days: number): string {
  const d = new Date();
  d.setUTCHours(12, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}
const dateOnly = (iso: string) => iso.slice(0, 10);

function ins(sql: string, params: unknown[]): number {
  return run(sql, params).lastInsertRowid;
}

// --- Name pools (fictional) -------------------------------------------------
const FIRST_M = ['Ahmed', 'Mohamed', 'Karim', 'Sofiane', 'Yacine', 'Rachid', 'Omar', 'Bilal', 'Nabil', 'Toufik', 'Djamel', 'Hamza', 'Reda', 'Walid', 'Samir'];
const FIRST_F = ['Amina', 'Fatima', 'Nadia', 'Leila', 'Sara', 'Yasmine', 'Hanane', 'Meriem', 'Imane', 'Dalila', 'Souad', 'Nawel'];
const LAST = ['Benali', 'Belkacem', 'Haddad', 'Boudjema', 'Cherif', 'Khelifi', 'Mansouri', 'Saidi', 'Zeroual', 'Brahimi', 'Hamidi', 'Toumi', 'Larbi', 'Ferhat', 'Bouzid', 'Messaoudi', 'Ouali', 'Rahmani', 'Djebbar', 'Slimani'];
const CROPS = ['Tomate', 'Pomme de terre', 'Oignon', 'Poivron', 'Olivier', 'Dattier', 'Oranger', 'Blé', 'Orge', 'Pastèque'];
const COMPANY_TYPES = ['Grossiste', 'Détaillant', 'Supermarché', 'Restaurant', 'Usine', 'Distributeur'];

function fullName(): { first: string; last: string } {
  return { first: chance(0.75) ? pick(FIRST_M) : pick(FIRST_F), last: pick(LAST) };
}
function phone(): string {
  return `0${pick(['5', '6', '7'])}${randInt(10, 99)}${randInt(100, 999)}${randInt(100, 999)}`;
}
function wilaya(): { name: string; commune: string } {
  const w = pick(WILAYAS);
  const communes = COMMUNES[w.name_fr] ?? [w.name_fr];
  return { name: w.name_fr, commune: pick(communes) };
}

export function seed(): void {
  const already = scalar<number>(`SELECT COUNT(*) FROM users`) ?? 0;
  if (already > 0) {
    console.log('• Database already seeded — skipping (use db:reset to rebuild).');
    return;
  }

  transaction(() => {
    seedCore();
  });
  console.log('✔ Seed complete.');
}

function seedCore(): void {
  clearAccountCache();

  // --- Company settings ----------------------------------------------------
  run(`UPDATE company_settings SET name = 'AGRO ERP (Démo)', address = 'Zone d''activité, Alger', phone = '021 00 00 00', email = 'contact@agro.demo', default_tax_rate = 0.19, primary_color = '#176A51' WHERE id = 1`, []);

  // --- Chart of accounts ---------------------------------------------------
  const acc = (code: string, fr: string, ar: string, type: string) =>
    ins(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,?)`, [code, fr, ar, type]);
  acc('AR', 'Créances clients', 'ذمم العملاء', 'asset');
  acc('INVENTORY', 'Stock', 'المخزون', 'asset');
  acc('TRANSFER_TRANSIT', 'Virements en transit', 'تحويلات قيد التنفيذ', 'asset');
  acc('AP', 'Dettes fournisseurs', 'ذمم الموردين', 'liability');
  acc('FARMER_PAYABLE', 'Dettes agriculteurs', 'مستحقات الفلاحين', 'liability');
  acc('CUSTOMER_DEPOSIT', 'Acomptes clients', 'تسبيقات العملاء', 'liability');
  acc('TAX_PAYABLE', 'TVA à payer', 'الرسم على القيمة المضافة', 'liability');
  acc('OPENING_EQUITY', "Capitaux d'ouverture", 'رأس المال الافتتاحي', 'equity');
  acc('COMMISSION_INCOME', 'Revenus de commissions', 'إيرادات العمولات', 'income');
  acc('SALES_INCOME', 'Ventes de marchandises', 'مبيعات البضائع', 'income');
  acc('SERVICE_INCOME', 'Prestations de services', 'إيرادات الخدمات', 'income');
  acc('COGS', 'Coût des marchandises vendues', 'تكلفة البضاعة المباعة', 'expense');
  acc('OPERATING_EXPENSE', "Charges d'exploitation", 'مصاريف التشغيل', 'expense');
  acc('BANK_FEES', 'Frais bancaires', 'رسوم بنكية', 'expense');
  acc('SALARY_EXPENSE', 'Charges salariales', 'أعباء الأجور', 'expense');

  // --- Departments (8) -----------------------------------------------------
  const deptSpec: [string, string, string][] = [
    ['D1', 'Gestion des affaires', 'إدارة الأعمال'],
    ['D2', 'Agriculture et irrigation', 'الفلاحة والري'],
    ['D3', 'Élevage animal', 'تربية الماشية'],
    ['D4', 'Aviculture', 'تربية الدواجن'],
    ['D5', 'Industrie et fournitures', 'الصناعة والتجهيزات'],
    ['D6', 'Électricité industrielle intelligente', 'الكهرباء الصناعية الذكية'],
    ['D7', 'Logistique et livraison', 'اللوجستيك والتوصيل'],
    ['D8', 'Bâtiment et travaux publics', 'البناء والأشغال العمومية'],
  ];
  const deptIds = deptSpec.map(([code, fr, ar]) =>
    ins(`INSERT INTO departments (code, name_fr, name_ar, budget_minor, is_active) VALUES (?,?,?,?,1)`, [code, fr, ar, money(randInt(500, 5000) * 1000)]),
  );

  // --- Employees (30) ------------------------------------------------------
  const jobs = ['Directeur', 'Réceptionniste', 'Comptable', 'Caissier', 'Commercial', 'Chef de projet', 'Ingénieur agronome', 'Technicien', 'Magasinier', 'Logisticien', 'Chauffeur', 'Responsable RH'];
  const employeeIds: number[] = [];
  const engineers: number[] = [];
  const technicians: number[] = [];
  const commercials: number[] = [];
  const managers: number[] = [];
  for (let i = 0; i < 30; i++) {
    const n = fullName();
    const job = i === 0 ? 'Directeur' : pick(jobs);
    const dept = pick(deptIds);
    const id = ins(
      `INSERT INTO employees (reference, first_name, last_name, job_title, department_id, phone, email, hire_date, employment_type, salary_minor, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,'actif',?)`,
      [`EMP-2026-${String(i + 1).padStart(4, '0')}`, n.first, n.last, job, dept, phone(), `emp${i + 1}@agro.demo`, dateOnly(dayOffset(-randInt(200, 1500))), 'CDI', money(randInt(40, 160) * 1000), dayOffset(-randInt(200, 1500))],
    );
    employeeIds.push(id);
    if (job === 'Ingénieur agronome') engineers.push(id);
    if (job === 'Technicien') technicians.push(id);
    if (job === 'Commercial') commercials.push(id);
    if (job === 'Chef de projet' || job === 'Directeur') managers.push(id);
  }
  if (engineers.length === 0) engineers.push(employeeIds[1]!);
  if (commercials.length === 0) commercials.push(employeeIds[2]!);
  if (managers.length === 0) managers.push(employeeIds[0]!);
  // Assign department managers.
  deptIds.forEach((d, i) => run(`UPDATE departments SET manager_id = ? WHERE id = ?`, [employeeIds[i % employeeIds.length], d]));

  // --- Users (admins + demo workers) --------------------------------------
  const mkUser = (email: string, pass: string, type: string, fullname: string, employeeId: number | null, templateId: string | null, farmerId: number | null = null, clientId: number | null = null) =>
    ins(`INSERT INTO users (email, password_hash, account_type, full_name, employee_id, farmer_id, client_id, template_id, is_active) VALUES (?,?,?,?,?,?,?,?,1)`, [
      email.toLowerCase(),
      hashPassword(pass),
      type,
      fullname,
      employeeId,
      farmerId,
      clientId,
      templateId,
    ]);

  const applyTemplate = (userId: number, templateId: string) => {
    const tpl = getTemplate(templateId);
    if (!tpl) return;
    for (const grant of tpl.grants) {
      run(`INSERT OR IGNORE INTO user_permissions (user_id, perm_key, scope, effect, source) VALUES (?,?,?, 'allow', 'template')`, [userId, grant.key, grant.scope]);
    }
  };

  // Admins (3)
  mkUser('admin@agro.demo', 'DemoAdmin2026!', 'ADMIN', 'Administrateur Démo', employeeIds[0]!, null);
  mkUser('admin2@agro.demo', 'DemoAdmin2026!', 'ADMIN', 'Direction Générale', employeeIds[0]!, null);

  // Demo workers with specific templates, linked to representative employees.
  const engineerEmp = engineers[0]!;
  const commercialEmp = commercials[0]!;
  const accountantEmp = employeeIds[2]!;
  const cashierEmp = employeeIds[3]!;

  const uWorker = mkUser('worker@agro.demo', 'DemoWorker2026!', 'WORKER', 'Employé Réception', employeeIds[1]!, 'receptionniste');
  applyTemplate(uWorker, 'receptionniste');
  const uComptable = mkUser('comptable@agro.demo', 'DemoComptable2026!', 'WORKER', 'Comptable Démo', accountantEmp, 'comptable');
  applyTemplate(uComptable, 'comptable');
  const uIngenieur = mkUser('ingenieur@agro.demo', 'DemoIngenieur2026!', 'WORKER', 'Ingénieur Agronome', engineerEmp, 'ingenieur');
  applyTemplate(uIngenieur, 'ingenieur');
  const uCaissier = mkUser('caissier@agro.demo', 'DemoCaisse2026!', 'WORKER', 'Caissier Démo', cashierEmp, 'caissier');
  applyTemplate(uCaissier, 'caissier');

  // A few more workers with assorted templates to test isolation.
  const extraTemplates = ['commercial', 'chef_projet', 'magasinier', 'logisticien', 'technicien', 'auditeur'];
  extraTemplates.forEach((tid, i) => {
    const emp = employeeIds[(i + 4) % employeeIds.length]!;
    const uid = mkUser(`${tid}@agro.demo`, 'DemoWorker2026!', 'WORKER', `${tid} démo`, emp, tid);
    applyTemplate(uid, tid);
  });

  // --- Farmers (50) --------------------------------------------------------
  const farmerIds: number[] = [];
  const farmerStatuses = ['prospect', 'inscription', 'etude', 'actif', 'actif', 'actif', 'suspendu', 'inactif'];
  for (let i = 0; i < 50; i++) {
    const n = fullName();
    const w = wilaya();
    const createdAt = dayOffset(-randInt(5, 200));
    const id = ins(
      `INSERT INTO farmers (reference, first_name, last_name, phone, email, national_id, address, wilaya, commune, main_activity, specialties, experience_years, category, priority, department_id, responsible_id, status, registered_at, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `AGR-2026-${String(i + 1).padStart(4, '0')}`,
        n.first,
        n.last,
        phone(),
        chance(0.5) ? `${n.first.toLowerCase()}.${n.last.toLowerCase()}@mail.demo` : null,
        `FICT-${randInt(100000, 999999)}`,
        `${randInt(1, 200)} Rue des Vergers`,
        w.name,
        w.commune,
        pick(CROPS),
        pick(CROPS),
        randInt(1, 30),
        pick(['A', 'B', 'C']),
        pick(['basse', 'normale', 'haute']),
        pick([deptIds[1]!, deptIds[2]!, deptIds[3]!]),
        pick(engineers),
        pick(farmerStatuses),
        createdAt,
        createdAt,
      ],
    );
    farmerIds.push(id);
  }

  // Farmer demo account (linked to an active farmer).
  const demoFarmerId = farmerIds[0]!;
  run(`UPDATE farmers SET status = 'actif' WHERE id = ?`, [demoFarmerId]);
  mkUser('agriculteur@agro.demo', 'DemoAgriculteur2026!', 'FARMER', 'Agriculteur Démo', null, null, demoFarmerId, null);
  mkUser('agriculteur2@agro.demo', 'DemoAgriculteur2026!', 'FARMER', 'Agriculteur Démo 2', null, null, farmerIds[1]!, null);

  // --- Farms (70) + Parcels (120) -----------------------------------------
  const farmIds: number[] = [];
  for (let i = 0; i < 70; i++) {
    const farmerId = pick(farmerIds);
    const w = wilaya();
    const total = randInt(5000, 120000);
    const id = ins(
      `INSERT INTO farms (reference, farmer_id, name, address, wilaya, commune, gps_lat, gps_lng, total_area_m2, cultivated_area_m2, tenure_type, water_source, irrigation, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `EXP-2026-${String(i + 1).padStart(4, '0')}`,
        farmerId,
        `Exploitation ${pick(['El Baraka', 'Essalem', 'El Amel', 'Ennour', 'El Widad'])} ${i + 1}`,
        `Lieu-dit ${w.commune}`,
        w.name,
        w.commune,
        36 + rand(),
        2 + rand() * 4,
        total,
        Math.round(total * (0.5 + rand() * 0.4)),
        pick(['propriété', 'location', 'concession']),
        pick(['forage', 'puits', 'réseau', 'barrage']),
        pick(['goutte-à-goutte', 'aspersion', 'gravitaire']),
        dayOffset(-randInt(5, 200)),
      ],
    );
    farmIds.push(id);
  }
  for (let i = 0; i < 120; i++) {
    const farmId = pick(farmIds);
    ins(`INSERT INTO parcels (code, farm_id, area_m2, soil_type, current_crop, irrigation_method) VALUES (?,?,?,?,?,?)`, [
      `P${String(i + 1).padStart(3, '0')}`,
      farmId,
      randInt(1000, 40000),
      pick(['argileux', 'sableux', 'limoneux', 'franc']),
      pick(CROPS),
      pick(['goutte-à-goutte', 'aspersion', 'gravitaire']),
    ]);
  }

  // --- Clients (40) + demo client -----------------------------------------
  const clientIds: number[] = [];
  for (let i = 0; i < 40; i++) {
    const w = wilaya();
    const type = pick(COMPANY_TYPES);
    const name = `${type} ${pick(['El Fath', 'Essaada', 'El Mawed', 'Ennakhil', 'El Baraka'])} ${i + 1}`;
    const id = ins(
      `INSERT INTO clients (reference, client_type, name, contact_person, phone, email, address, wilaya, commune, activity, category, commercial_id, payment_terms, credit_limit_minor, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `CLI-2026-${String(i + 1).padStart(4, '0')}`,
        type.toLowerCase(),
        name,
        fullName().first + ' ' + fullName().last,
        phone(),
        `contact${i + 1}@client.demo`,
        `${randInt(1, 100)} Bd Central`,
        w.name,
        w.commune,
        type,
        pick(['A', 'B', 'C']),
        pick(commercials),
        pick(['30 jours', 'comptant', '60 jours']),
        money(randInt(100, 2000) * 1000),
        pick(['prospect', 'actif', 'actif', 'actif', 'suspendu']),
        dayOffset(-randInt(5, 200)),
      ],
    );
    clientIds.push(id);
  }
  const demoClientId = clientIds[0]!;
  run(`UPDATE clients SET status = 'actif' WHERE id = ?`, [demoClientId]);
  mkUser('client@agro.demo', 'DemoClient2026!', 'CLIENT', 'Client Démo', null, null, null, demoClientId);
  mkUser('client2@agro.demo', 'DemoClient2026!', 'CLIENT', 'Client Démo 2', null, null, null, clientIds[1]!);

  // --- Suppliers (20) + Partners (15) -------------------------------------
  const supplierIds: number[] = [];
  for (let i = 0; i < 20; i++) {
    const id = ins(`INSERT INTO suppliers (reference, name, category, contact_person, phone, email, wilaya, bank_rib, payment_terms, rating, status) VALUES (?,?,?,?,?,?,?,?,?,?,'actif')`, [
      `FRN-2026-${String(i + 1).padStart(4, '0')}`,
      `Fournisseur ${pick(['AgriPro', 'IrriTech', 'SemencePlus', 'MatAgri', 'FertilDz'])} ${i + 1}`,
      pick(['semences', 'engrais', 'matériel', 'irrigation', 'emballage']),
      fullName().first + ' ' + fullName().last,
      phone(),
      `fournisseur${i + 1}@sup.demo`,
      wilaya().name,
      `00799999${randInt(1000000000, 9999999999)}`,
      pick(['30 jours', 'comptant']),
      randInt(2, 5),
    ]);
    supplierIds.push(id);
  }
  for (let i = 0; i < 15; i++) {
    ins(`INSERT INTO partners (reference, name, category, specialties, contact_person, phone, coverage, status) VALUES (?,?,?,?,?,?,?,'actif')`, [
      `PRT-2026-${String(i + 1).padStart(4, '0')}`,
      `Partenaire ${pick(['TransDz', 'LabAgro', 'CertiBio', 'HydroServ'])} ${i + 1}`,
      pick(['transport', 'laboratoire', 'certification', 'maintenance']),
      pick(['analyses', 'logistique', 'conseil']),
      fullName().first + ' ' + fullName().last,
      phone(),
      pick(['nationale', 'régionale', 'locale']),
    ]);
  }

  // --- Products (60: products + services) ---------------------------------
  const catIds = ['Légumes', 'Fruits', 'Céréales', 'Produits animaux', 'Intrants', 'Services'].map((c) =>
    ins(`INSERT INTO product_categories (name_fr, name_ar) VALUES (?,?)`, [c, c]),
  );
  const productIds: number[] = [];
  const productArabic: Record<string, string> = { Tomate: 'طماطم', 'Pomme de terre': 'بطاطا', Oignon: 'بصل', Poivron: 'فلفل', Olivier: 'زيتون', Dattier: 'تمر', Oranger: 'برتقال', Blé: 'قمح', Orge: 'شعير', Pastèque: 'بطيخ' };
  for (let i = 0; i < 45; i++) {
    const crop = pick(CROPS);
    const id = ins(`INSERT INTO products (reference, name_fr, name_ar, category_id, kind, unit, purchase_price_minor, selling_price_minor, is_published) VALUES (?,?,?,?,?,?,?,?,?)`, [
      `PRD-2026-${String(i + 1).padStart(4, '0')}`,
      crop,
      productArabic[crop] ?? crop,
      pick(catIds),
      'product',
      'kg',
      money(randInt(30, 120)),
      money(randInt(60, 200)),
      chance(0.7) ? 1 : 0,
    ]);
    productIds.push(id);
  }
  const SERVICES = ['Étude agricole', 'Installation irrigation', 'Maintenance', 'Transport', 'Conseil technique', 'Construction'];
  for (let i = 0; i < 15; i++) {
    ins(`INSERT INTO products (reference, name_fr, name_ar, category_id, kind, unit, purchase_price_minor, selling_price_minor, is_published) VALUES (?,?,?,?,?,?,?,?,1)`, [
      `PRD-2026-${String(i + 46).padStart(4, '0')}`,
      pick(SERVICES),
      'خدمة',
      catIds[5]!,
      'service',
      'prestation',
      0,
      money(randInt(5, 80) * 1000),
    ]);
  }

  // --- Requests (80) -------------------------------------------------------
  const reqTypes = ['consultation', 'irrigation', 'equipement', 'commercialisation', 'transport', 'maintenance', 'financement'];
  const reqStatuses = ['nouvelle', 'affectee', 'traitement', 'acceptee', 'resolue', 'en_attente'];
  for (let i = 0; i < 80; i++) {
    const useFarmer = chance(0.7);
    ins(
      `INSERT INTO service_requests (reference, source, request_type, subject, priority, farmer_id, client_id, department_id, assigned_id, received_at, due_at, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `DEM-2026-${String(i + 1).padStart(4, '0')}`,
        pick(['telephone', 'bureau', 'en_ligne', 'referral']),
        pick(reqTypes),
        `Demande de ${pick(reqTypes)}`,
        pick(['basse', 'normale', 'haute', 'urgente']),
        useFarmer ? pick(farmerIds) : null,
        useFarmer ? null : pick(clientIds),
        pick(deptIds),
        pick(employeeIds),
        dateOnly(dayOffset(-randInt(1, 120))),
        dateOnly(dayOffset(randInt(1, 30))),
        pick(reqStatuses),
        dayOffset(-randInt(1, 120)),
      ],
    );
  }

  // --- Visits (60) + Studies (35) -----------------------------------------
  for (let i = 0; i < 60; i++) {
    const farmerId = pick(farmerIds);
    const future = chance(0.4);
    ins(
      `INSERT INTO field_visits (reference, farmer_id, farm_id, department_id, specialist_id, purpose, scheduled_at, completed_at, findings, recommendations, travel_expense_minor, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `VIS-2026-${String(i + 1).padStart(4, '0')}`,
        farmerId,
        pick(farmIds),
        pick(deptIds),
        chance(0.5) ? pick(engineers) : pick(technicians.length ? technicians : engineers),
        pick(['Diagnostic parcelle', 'Contrôle irrigation', 'Suivi culture', 'Évaluation récolte']),
        dateOnly(dayOffset(future ? randInt(1, 40) : -randInt(1, 120))),
        future ? null : dateOnly(dayOffset(-randInt(1, 120))),
        future ? null : 'Observations relevées sur le terrain.',
        future ? null : 'Recommandations techniques fournies.',
        money(randInt(500, 5000)),
        future ? 'planifiee' : 'realisee',
        dayOffset(-randInt(1, 120)),
      ],
    );
  }
  for (let i = 0; i < 35; i++) {
    ins(`INSERT INTO technical_studies (reference, farmer_id, department_id, specialist_id, title, summary, feasibility, estimated_cost_minor, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`, [
      `ETU-2026-${String(i + 1).padStart(4, '0')}`,
      pick(farmerIds),
      pick(deptIds),
      pick(engineers),
      `Étude ${pick(['irrigation', 'faisabilité', 'production', 'rentabilité'])}`,
      'Synthèse de l\'étude technique.',
      pick(['favorable', 'favorable sous conditions', 'à revoir']),
      money(randInt(50, 500) * 1000),
      pick(['brouillon', 'en_revue', 'approuvee', 'approuvee']),
      dayOffset(-randInt(1, 150)),
    ]);
  }

  // --- Quotations (45) + Contracts (30) -----------------------------------
  for (let i = 0; i < 45; i++) {
    const subtotal = money(randInt(50, 800) * 1000);
    const tax = Math.round(subtotal * 0.19);
    const qid = ins(
      `INSERT INTO quotations (reference, farmer_id, client_id, commercial_id, issued_at, expires_at, subtotal_minor, tax_minor, total_minor, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `DEV-2026-${String(i + 1).padStart(4, '0')}`,
        chance(0.6) ? pick(farmerIds) : null,
        chance(0.6) ? pick(clientIds) : null,
        pick(commercials),
        dateOnly(dayOffset(-randInt(1, 120))),
        dateOnly(dayOffset(randInt(5, 45))),
        subtotal,
        tax,
        subtotal + tax,
        pick(['brouillon', 'envoye', 'accepte', 'accepte', 'refuse']),
        dayOffset(-randInt(1, 120)),
      ],
    );
    const nItems = randInt(1, 4);
    for (let j = 0; j < nItems; j++) {
      const qty = randInt(1, 50);
      const price = money(randInt(500, 5000));
      ins(`INSERT INTO quotation_items (quotation_id, label, quantity, unit, unit_price_minor, line_total_minor) VALUES (?,?,?,?,?,?)`, [qid, pick(SERVICES), qty, 'unité', price, qty * price]);
    }
  }

  const contractStatuses = ['brouillon', 'en_validation', 'approuve', 'attente_signature', 'signe', 'actif', 'actif', 'termine'];
  const contractIds: number[] = [];
  for (let i = 0; i < 30; i++) {
    const farmerId = pick(farmerIds);
    const status = pick(contractStatuses);
    const signed = ['signe', 'actif', 'termine'].includes(status);
    const id = ins(
      `INSERT INTO contracts (reference, title, contract_type, farmer_id, department_id, responsible_id, start_date, end_date, value_minor, commission_rate, commission_basis, status, signed_at, signed_snapshot, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `CTR-2026-${String(i + 1).padStart(4, '0')}`,
        `Contrat ${pick(['accompagnement', 'commercialisation', 'prestation', 'fourniture'])}`,
        pick(['accompagnement', 'commercialisation', 'prestation', 'commission', 'fourniture']),
        farmerId,
        pick(deptIds),
        pick(managers),
        dateOnly(dayOffset(-randInt(30, 300))),
        dateOnly(dayOffset(randInt(10, 300))),
        money(randInt(100, 2000) * 1000),
        pick([0.05, 0.08, 0.1, 0.12]),
        'net',
        status,
        signed ? dateOnly(dayOffset(-randInt(10, 200))) : null,
        signed ? 'Texte figé du contrat signé (démo).' : null,
        dayOffset(-randInt(30, 300)),
      ],
    );
    contractIds.push(id);
  }

  // --- Projects (25) + members + Tasks (150) + interventions --------------
  const projectStatuses = ['planifie', 'en_cours', 'en_cours', 'en_cours', 'en_retard', 'suspendu', 'termine'];
  const projectIds: number[] = [];
  for (let i = 0; i < 25; i++) {
    const status = pick(projectStatuses);
    const budget = money(randInt(200, 3000) * 1000);
    const id = ins(
      `INSERT INTO projects (reference, title, description, farmer_id, contract_id, farm_id, department_id, manager_id, project_type, priority, start_date, planned_end, planned_budget_minor, actual_expense_minor, progress, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `PRJ-2026-${String(i + 1).padStart(4, '0')}`,
        `Projet ${pick(['Irrigation', 'Serre', 'Plantation', 'Élevage', 'Installation solaire'])} ${i + 1}`,
        'Projet de développement agricole (démo).',
        pick(farmerIds),
        pick(contractIds),
        pick(farmIds),
        pick(deptIds),
        pick(managers),
        pick(['irrigation', 'construction', 'production', 'installation']),
        pick(['basse', 'normale', 'haute']),
        dateOnly(dayOffset(-randInt(10, 200))),
        dateOnly(dayOffset(randInt(10, 200))),
        budget,
        Math.round(budget * rand() * 0.8),
        status === 'termine' ? 100 : randInt(0, 90),
        status,
        dayOffset(-randInt(10, 200)),
      ],
    );
    projectIds.push(id);
    const teamSize = randInt(2, 5);
    const used = new Set<number>();
    for (let t = 0; t < teamSize; t++) {
      const emp = pick(employeeIds);
      if (used.has(emp)) continue;
      used.add(emp);
      run(`INSERT OR IGNORE INTO project_members (project_id, employee_id, role) VALUES (?,?,?)`, [id, emp, pick(['membre', 'responsable', 'support'])]);
    }
  }

  const taskStatuses = ['a_faire', 'en_cours', 'en_cours', 'en_attente', 'bloquee', 'terminee', 'terminee'];
  for (let i = 0; i < 150; i++) {
    const status = pick(taskStatuses);
    const overdue = chance(0.2);
    ins(
      `INSERT INTO tasks (reference, title, description, project_id, department_id, assignee_id, priority, start_date, due_date, weight, progress, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `TCH-2026-${String(i + 1).padStart(4, '0')}`,
        pick(['Préparer le terrain', 'Commander le matériel', 'Installer la pompe', 'Suivi culture', 'Rapport de visite', 'Contrôle qualité']),
        'Tâche opérationnelle (démo).',
        pick(projectIds),
        pick(deptIds),
        pick(employeeIds),
        pick(['basse', 'normale', 'haute']),
        dateOnly(dayOffset(-randInt(1, 60))),
        dateOnly(dayOffset(overdue ? -randInt(1, 30) : randInt(1, 40))),
        randInt(1, 5),
        status === 'terminee' ? 100 : randInt(0, 80),
        status,
        dayOffset(-randInt(1, 90)),
      ],
    );
  }
  for (let i = 0; i < 20; i++) {
    ins(`INSERT INTO interventions (reference, subject, project_id, farm_id, urgency, technician_id, scheduled_at, diagnosis, cost_minor, status) VALUES (?,?,?,?,?,?,?,?,?,?)`, [
      `INT-2026-${String(i + 1).padStart(4, '0')}`,
      pick(['Panne pompe', 'Maintenance', 'Réparation électrique', 'Incident irrigation']),
      pick(projectIds),
      pick(farmIds),
      pick(['normale', 'haute', 'urgente']),
      technicians.length ? pick(technicians) : pick(engineers),
      dateOnly(dayOffset(-randInt(1, 60))),
      'Diagnostic technique (démo).',
      money(randInt(5, 60) * 1000),
      pick(['planifiee', 'en_cours', 'resolue', 'resolue']),
    ]);
  }

  // --- Production cycles (60) + harvests (50) ------------------------------
  const cycleIds: number[] = [];
  for (let i = 0; i < 60; i++) {
    const farmerId = pick(farmerIds);
    const expected = randInt(500, 20000);
    const done = chance(0.5);
    const id = ins(
      `INSERT INTO production_cycles (reference, farmer_id, farm_id, crop_type, variety, planted_at, expected_harvest, area_m2, expected_yield_kg, actual_yield_kg, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `CYC-2026-${String(i + 1).padStart(4, '0')}`,
        farmerId,
        pick(farmIds),
        pick(CROPS),
        pick(['locale', 'hybride', 'bio']),
        dateOnly(dayOffset(-randInt(30, 200))),
        dateOnly(dayOffset(done ? -randInt(1, 30) : randInt(1, 90))),
        randInt(1000, 50000),
        expected,
        done ? Math.round(expected * (0.7 + rand() * 0.4)) : null,
        done ? 'recolte' : 'en_cours',
        dayOffset(-randInt(30, 200)),
      ],
    );
    cycleIds.push(id);
  }
  for (let i = 0; i < 50; i++) {
    const qty = randInt(300, 15000);
    ins(`INSERT INTO harvests (reference, cycle_id, farmer_id, product_id, harvested_at, quantity_kg, quality_grade, loss_kg, batch_ref, status) VALUES (?,?,?,?,?,?,?,?,?,?)`, [
      `REC-2026-${String(i + 1).padStart(4, '0')}`,
      pick(cycleIds),
      pick(farmerIds),
      pick(productIds),
      dateOnly(dayOffset(-randInt(1, 90))),
      qty,
      pick(['A', 'B', 'C']),
      Math.round(qty * rand() * 0.1),
      `LOT-${randInt(1000, 9999)}`,
      pick(['enregistree', 'controlee', 'stockee']),
    ]);
  }

  // --- Offers (45) + Demands (40) -----------------------------------------
  const offerIds: number[] = [];
  for (let i = 0; i < 45; i++) {
    const farmerId = pick(farmerIds);
    const status = pick(['brouillon', 'en_validation', 'approuvee', 'publiee', 'publiee']);
    const id = ins(
      `INSERT INTO farmer_offers (reference, farmer_id, product_id, label, quantity, unit, proposed_price_minor, available_from, expires_at, quality, wilaya, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `OFR-2026-${String(i + 1).padStart(4, '0')}`,
        farmerId,
        pick(productIds),
        pick(CROPS),
        randInt(500, 20000),
        'kg',
        money(randInt(40, 160)),
        dateOnly(dayOffset(-randInt(1, 40))),
        dateOnly(dayOffset(randInt(10, 60))),
        pick(['A', 'B', 'C']),
        wilaya().name,
        status,
        dayOffset(-randInt(1, 60)),
      ],
    );
    offerIds.push(id);
  }
  for (let i = 0; i < 40; i++) {
    ins(`INSERT INTO customer_demands (reference, client_id, product_id, label, quantity, unit, target_price_minor, quality, wilaya, delivery_date, urgency, owner_id, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, [
      `BES-2026-${String(i + 1).padStart(4, '0')}`,
      pick(clientIds),
      pick(productIds),
      pick(CROPS),
      randInt(500, 30000),
      'kg',
      money(randInt(60, 200)),
      pick(['A', 'B']),
      wilaya().name,
      dateOnly(dayOffset(randInt(5, 60))),
      pick(['normale', 'haute', 'urgente']),
      pick(commercials),
      pick(['nouvelle', 'en_cours', 'matchee']),
      dayOffset(-randInt(1, 60)),
    ]);
  }

  // --- Warehouses + inventory + stock movements ---------------------------
  const whIds = [
    ['W1', 'Entrepôt central', 'Alger'],
    ['W2', 'Entrepôt Blida', 'Blida'],
    ['W3', 'Chambre froide', 'Alger'],
  ].map(([code, name, loc]) => ins(`INSERT INTO warehouses (code, name, location) VALUES (?,?,?)`, [code, name, loc]));
  const itemIds: number[] = [];
  for (let i = 0; i < 30; i++) {
    const id = ins(`INSERT INTO inventory_items (sku, name_fr, name_ar, unit, category, owner_type, min_stock, purchase_price_minor, selling_price_minor) VALUES (?,?,?,?,?,?,?,?,?)`, [
      `SKU-${String(i + 1).padStart(4, '0')}`,
      pick(['Engrais NPK', 'Semences tomate', 'Tuyau PE', 'Goutteur', 'Caisse plastique', 'Film plastique', 'Pompe immergée']),
      'مادة',
      pick(['sac', 'unité', 'rouleau', 'caisse']),
      pick(['intrants', 'irrigation', 'emballage', 'matériel']),
      'company',
      randInt(5, 50),
      money(randInt(200, 5000)),
      money(randInt(300, 7000)),
    ]);
    itemIds.push(id);
  }
  for (let i = 0; i < 150; i++) {
    const type = pick(['entry', 'entry', 'exit', 'transfer_in', 'adjustment']);
    ins(`INSERT INTO stock_movements (reference, item_id, warehouse_id, movement_type, quantity, unit_cost_minor, owner_type, employee_id, reason, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`, [
      `MVT-2026-${String(i + 1).padStart(4, '0')}`,
      pick(itemIds),
      pick(whIds),
      type,
      randInt(5, 200),
      money(randInt(200, 5000)),
      'company',
      pick(employeeIds),
      pick(['réception', 'sortie projet', 'réassort', 'inventaire']),
      dayOffset(-randInt(1, 120)),
    ]);
  }

  // --- Vehicles (8) + Drivers (6) + Deliveries (30) -----------------------
  const vehicleIds: number[] = [];
  for (let i = 0; i < 8; i++) {
    vehicleIds.push(
      ins(`INSERT INTO vehicles (reference, registration, model, vehicle_type, capacity_kg, insurance_expiry, availability) VALUES (?,?,?,?,?,?,?)`, [
        `VEH-2026-${String(i + 1).padStart(4, '0')}`,
        `${randInt(10000, 99999)}-${randInt(100, 999)}-16`,
        pick(['Iveco Daily', 'Renault Master', 'Isuzu NPR', 'JAC']),
        pick(['camion', 'camionnette', 'frigorifique']),
        randInt(1000, 8000),
        dateOnly(dayOffset(randInt(30, 300))),
        pick(['disponible', 'en_mission', 'maintenance']),
      ]),
    );
  }
  const driverIds: number[] = [];
  for (let i = 0; i < 6; i++) {
    const n = fullName();
    driverIds.push(ins(`INSERT INTO drivers (reference, name, phone, is_external) VALUES (?,?,?,?)`, [`CHF-2026-${String(i + 1).padStart(4, '0')}`, `${n.first} ${n.last}`, phone(), chance(0.3) ? 1 : 0]));
  }
  for (let i = 0; i < 30; i++) {
    ins(`INSERT INTO deliveries (reference, client_id, vehicle_id, driver_id, destination, planned_at, delivered_at, transport_cost_minor, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`, [
      `LIV-2026-${String(i + 1).padStart(4, '0')}`,
      pick(clientIds),
      pick(vehicleIds),
      pick(driverIds),
      wilaya().commune,
      dateOnly(dayOffset(-randInt(1, 40))),
      chance(0.6) ? dateOnly(dayOffset(-randInt(1, 30))) : null,
      money(randInt(2, 30) * 1000),
      pick(['planifiee', 'en_cours', 'livree', 'livree', 'partielle']),
      dayOffset(-randInt(1, 60)),
    ]);
  }

  // =========================================================================
  // FINANCE — balanced, derived from posted transactions
  // =========================================================================
  seedFinance({ farmerIds, clientIds, offerIds, productIds, uCaissier, cashierEmp });

  // --- Notifications + complaints + budgets + attendance ------------------
  for (let i = 0; i < 30; i++) {
    ins(`INSERT INTO notifications (user_id, type, title, body, link, is_read, created_at) VALUES (?,?,?,?,?,?,?)`, [
      null,
      pick(['assignment', 'approval', 'alert', 'info']),
      pick(['Nouvelle demande reçue', 'Contrat à valider', 'Tâche en retard', 'Facture impayée', 'Visite planifiée']),
      'Notification de démonstration.',
      pick(['/requests', '/contracts', '/tasks', '/finance/invoices', '/visits']),
      chance(0.4) ? 1 : 0,
      dayOffset(-randInt(0, 30)),
    ]);
  }
  for (let i = 0; i < 20; i++) {
    ins(`INSERT INTO complaints (reference, category, priority, farmer_id, client_id, assigned_id, subject, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)`, [
      `RCL-2026-${String(i + 1).padStart(4, '0')}`,
      pick(['qualité', 'retard', 'facturation', 'livraison']),
      pick(['normale', 'haute']),
      chance(0.5) ? pick(farmerIds) : null,
      chance(0.5) ? pick(clientIds) : null,
      pick(employeeIds),
      pick(['Produit non conforme', 'Retard de livraison', 'Erreur de facture']),
      pick(['nouvelle', 'affectee', 'en_cours', 'resolue']),
      dayOffset(-randInt(1, 60)),
    ]);
  }
  for (let i = 0; i < 8; i++) {
    ins(`INSERT INTO budgets (reference, name, department_id, category, period_year, planned_minor, actual_minor) VALUES (?,?,?,?,?,?,?)`, [
      `BUD-2026-${String(i + 1).padStart(4, '0')}`,
      `Budget ${deptSpec[i]?.[1] ?? 'Département'} 2026`,
      deptIds[i]!,
      pick(['exploitation', 'investissement', 'personnel']),
      2026,
      money(randInt(1000, 8000) * 1000),
      money(randInt(500, 6000) * 1000),
    ]);
  }
  for (const emp of employeeIds.slice(0, 15)) {
    for (let d = 0; d < 10; d++) {
      ins(`INSERT INTO attendance (employee_id, day, status, hours) VALUES (?,?,?,?)`, [emp, dateOnly(dayOffset(-d)), chance(0.9) ? 'present' : pick(['conge', 'absent']), 8]);
    }
  }

  console.log('  • Demo accounts ready (see README). Ledger entries posted.');
}

// --- Finance seed (separated for readability) ------------------------------
function seedFinance(ctx: { farmerIds: number[]; clientIds: number[]; offerIds: number[]; productIds: number[]; uCaissier: number; cashierEmp: number }): void {
  // Cash registers + their ledger accounts.
  const cashSpecs = [
    ['CAI-001', 'Caisse principale', 'Siège', 800000],
    ['CAI-002', 'Caisse commerciale', 'Agence commerciale', 300000],
    ['CAI-003', 'Petite caisse', 'Bureau', 50000],
  ] as const;
  const cashRegisterIds: number[] = [];
  cashSpecs.forEach(([ref, label, loc, opening]) => {
    const accId = ins(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,'asset')`, [`CASH_${ref}`, `Caisse ${label}`, 'صندوق']);
    const regId = ins(`INSERT INTO cash_registers (reference, label, location, account_id, status) VALUES (?,?,?,?, 'ouverte')`, [ref, label, loc, accId]);
    cashRegisterIds.push(regId);
    recordCashOpeningBalance(regId, money(opening), dateOnly(dayOffset(-180)), null);
  });

  // Cash register access for the demo cashier (scope 'assigned').
  run(`INSERT OR IGNORE INTO cash_register_access (user_id, cash_register_id) VALUES (?,?)`, [ctx.uCaissier, cashRegisterIds[0]!]);

  // Bank accounts + accounts.
  const bankSpecs = [
    ['BNK-001', 'BEA Compte courant', 'BEA', 2000000],
    ['BNK-002', 'BADR Compte exploitation', 'BADR', 1200000],
  ] as const;
  const bankAccountIds: number[] = [];
  bankSpecs.forEach(([ref, label, bank, opening]) => {
    const accId = ins(`INSERT INTO financial_accounts (code, name_fr, name_ar, type) VALUES (?,?,?,'asset')`, [`BANK_${ref}`, `Banque ${label}`, 'بنك']);
    const bId = ins(`INSERT INTO bank_accounts (reference, label, bank_name, rib, account_id, statement_balance_minor, status) VALUES (?,?,?,?,?,?, 'actif')`, [ref, label, bank, `007999990000${randInt(100000, 999999)}`, accId, money(opening)]);
    bankAccountIds.push(bId);
    recordBankOpeningBalance(bId, money(opening), dateOnly(dayOffset(-180)));
  });

  const mainCash = cashRegisterIds[0]!;
  const commCash = cashRegisterIds[1]!;
  const mainBank = bankAccountIds[0]!;

  // Spread some generic receipts/expenses over the last 6 months.
  for (let m = 5; m >= 0; m--) {
    const d = new Date();
    d.setUTCDate(15);
    d.setUTCMonth(d.getUTCMonth() - m);
    const date = d.toISOString().slice(0, 10);
    // Service income receipts into commercial cash.
    for (let k = 0; k < 4; k++) {
      const amt = money(randInt(20, 120) * 1000);
      postTransaction({
        origin: 'cash',
        postingDate: date,
        description: 'Encaissement prestation',
        category: 'service',
        cashRegisterId: commCash,
        lines: [
          { accountCode: `CASH_CAI-002`, debitMinor: amt },
          { accountCode: 'SERVICE_INCOME', creditMinor: amt },
        ],
      });
    }
    // Operating expenses from main cash.
    for (let k = 0; k < 3; k++) {
      const amt = money(randInt(5, 40) * 1000);
      postTransaction({
        origin: 'cash',
        postingDate: date,
        description: 'Charge d\'exploitation',
        category: pick(['carburant', 'fournitures', 'entretien']),
        cashRegisterId: mainCash,
        lines: [
          { accountCode: 'OPERATING_EXPENSE', debitMinor: amt },
          { accountCode: `CASH_CAI-001`, creditMinor: amt },
        ],
      });
    }
  }

  // Example internal transfer: 40,000 DZD cash -> bank (treasury unchanged).
  recordTransfer({ fromType: 'cash', fromId: mainCash, toType: 'bank', toId: mainBank, amountMinor: money(40000), feeMinor: money(200), transferDate: dateOnly(dayOffset(-20)) });

  // --- Client invoices (AR) + payments ------------------------------------
  const invoiceIds: { id: number; total: number; clientId: number }[] = [];
  for (let i = 0; i < 60; i++) {
    const clientId = pick(ctx.clientIds);
    const subtotal = money(randInt(30, 600) * 1000);
    const tax = Math.round(subtotal * 0.19);
    const total = subtotal + tax;
    const issue = dateOnly(dayOffset(-randInt(5, 150)));
    const id = ins(
      `INSERT INTO invoices (reference, invoice_type, client_id, issue_date, due_date, subtotal_minor, tax_minor, total_minor, paid_minor, status, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [`FAC-2026-${String(i + 1).padStart(4, '0')}`, 'client', clientId, issue, dateOnly(dayOffset(-randInt(0, 120))), subtotal, tax, total, 0, 'emise', issue],
    );
    ins(`INSERT INTO invoice_items (invoice_id, label, quantity, unit_price_minor, tax_rate, line_total_minor) VALUES (?,?,?,?,?,?)`, [id, 'Marchandises agricoles', 1, subtotal, 0.19, subtotal]);
    // Issue posting: debit AR, credit SALES_INCOME + TAX_PAYABLE.
    postTransaction({
      origin: 'invoice',
      postingDate: issue,
      description: `Facture client`,
      category: 'vente',
      clientId,
      invoiceId: id,
      lines: [
        { accountCode: 'AR', debitMinor: total },
        { accountCode: 'SALES_INCOME', creditMinor: subtotal },
        { accountCode: 'TAX_PAYABLE', creditMinor: tax },
      ],
    });
    invoiceIds.push({ id, total, clientId });
  }
  // Pay a subset of invoices (full or partial) -> debit cash/bank, credit AR.
  for (const inv of invoiceIds) {
    if (chance(0.55)) {
      const partial = chance(0.3);
      const amount = partial ? Math.round(inv.total * (0.3 + rand() * 0.4)) : inv.total;
      const useBank = chance(0.5);
      const payRef = `PAY-2026-${inv.id}`;
      const txId = postTransaction({
        origin: 'payment',
        postingDate: dateOnly(dayOffset(-randInt(0, 60))),
        description: 'Encaissement facture',
        category: 'encaissement',
        clientId: inv.clientId,
        invoiceId: inv.id,
        cashRegisterId: useBank ? null : mainCash,
        bankAccountId: useBank ? mainBank : null,
        lines: [
          useBank ? { accountCode: `BANK_BNK-001`, debitMinor: amount } : { accountCode: `CASH_CAI-001`, debitMinor: amount },
          { accountCode: 'AR', creditMinor: amount },
        ],
      });
      const payId = ins(`INSERT INTO payments (reference, direction, counterparty_type, counterparty_id, amount_minor, allocated_minor, payment_method, payment_date, transaction_id) VALUES (?,?,?,?,?,?,?,?,?)`, [
        payRef,
        'in',
        'client',
        inv.clientId,
        amount,
        amount,
        useBank ? 'virement' : 'especes',
        dateOnly(dayOffset(-randInt(0, 60))),
        txId,
      ]);
      ins(`INSERT INTO payment_allocations (payment_id, invoice_id, amount_minor) VALUES (?,?,?)`, [payId, inv.id, amount]);
      run(`UPDATE invoices SET paid_minor = ?, status = ? WHERE id = ?`, [amount, amount >= inv.total ? 'payee' : 'partiellement_payee', inv.id]);
    } else if (chance(0.3)) {
      run(`UPDATE invoices SET status = 'en_retard' WHERE id = ?`, [inv.id]);
    }
  }

  // --- Agency scenario: farmer-owned goods sold to clients ----------------
  // For several farmers, create a confirmed order allocation + customer receipt
  // that credits FARMER_PAYABLE (net) and COMMISSION_INCOME (fee). Then settle.
  const AGENCY_RATE = 0.08;
  const settlementFarmers = ctx.farmerIds.slice(2, 14); // distinct from demo farmer
  for (let i = 0; i < settlementFarmers.length; i++) {
    const farmerId = settlementFarmers[i]!;
    const clientId = pick(ctx.clientIds);
    const orderRef = `CMD-2026-${String(i + 1).padStart(4, '0')}`;
    const qty = randInt(500, 5000);
    const farmerUnitPrice = money(randInt(50, 120));
    const farmerGross = farmerUnitPrice * qty;
    const commission = Math.round(farmerGross * AGENCY_RATE);
    const farmerNet = farmerGross - commission;

    const orderId = ins(
      `INSERT INTO sales_orders (reference, client_id, commercial_id, order_date, model, subtotal_minor, tax_minor, total_minor, status, created_at)
       VALUES (?,?,?,?, 'agency', ?,0,?, 'cloturee', ?)`,
      [orderRef, clientId, null, dateOnly(dayOffset(-randInt(20, 120))), farmerGross, farmerGross, dayOffset(-randInt(20, 120))],
    );
    const itemId = ins(`INSERT INTO sales_order_items (order_id, label, quantity, unit, unit_price_minor, line_total_minor) VALUES (?,?,?,?,?,?)`, [orderId, 'Produits agriculteur (consignation)', qty, 'kg', farmerUnitPrice, farmerGross]);
    ins(`INSERT INTO farmer_allocations (order_item_id, order_id, farmer_id, quantity, farmer_price_minor, confirmed, settled) VALUES (?,?,?,?,?,1,0)`, [itemId, orderId, farmerId, qty, farmerUnitPrice]);

    // Customer pays the company for the farmer's goods (agency):
    // debit CASH, credit COMMISSION_INCOME (fee) + FARMER_PAYABLE (net).
    postTransaction({
      origin: 'cash',
      postingDate: dateOnly(dayOffset(-randInt(5, 60))),
      description: 'Encaissement vente agriculteur (agence)',
      category: 'vente_agence',
      cashRegisterId: commCash,
      clientId,
      farmerId,
      lines: [
        { accountCode: `CASH_CAI-002`, debitMinor: farmerGross },
        { accountCode: 'COMMISSION_INCOME', creditMinor: commission },
        { accountCode: 'FARMER_PAYABLE', creditMinor: farmerNet },
      ],
    });

    // Build + approve + (sometimes) pay the settlement, same commission rate.
    const settlementId = buildSettlement(farmerId, { commissionRate: AGENCY_RATE });
    approveSettlement(settlementId, null as unknown as number);
    if (i < 7) {
      // Pay 7 settlements; leave the rest approved/pending for the alert.
      paySettlement({ settlementId, accountType: i % 2 === 0 ? 'cash' : 'bank', cashRegisterId: mainCash, bankAccountId: mainBank, postedBy: null });
    }
  }

  // --- Direct resale example (separate revenue + COGS) --------------------
  for (let i = 0; i < 4; i++) {
    const clientId = pick(ctx.clientIds);
    const sale = money(randInt(80, 300) * 1000);
    const cost = Math.round(sale * 0.65);
    const date = dateOnly(dayOffset(-randInt(10, 90)));
    const orderId = ins(`INSERT INTO sales_orders (reference, client_id, order_date, model, subtotal_minor, tax_minor, total_minor, status, created_at) VALUES (?,?,?, 'resale', ?,0,?, 'cloturee', ?)`, [
      `CMD-2026-${String(100 + i)}`,
      clientId,
      date,
      sale,
      sale,
      date,
    ]);
    ins(`INSERT INTO sales_order_items (order_id, label, quantity, unit, unit_price_minor, line_total_minor) VALUES (?,?,?,?,?,?)`, [orderId, 'Marchandises (revente directe)', 1, 'lot', sale, sale]);
    // Sale: debit cash, credit SALES_INCOME. Cost: debit COGS, credit AP.
    postTransaction({ origin: 'cash', postingDate: date, description: 'Vente revente directe', category: 'vente', cashRegisterId: commCash, clientId, lines: [{ accountCode: `CASH_CAI-002`, debitMinor: sale }, { accountCode: 'SALES_INCOME', creditMinor: sale }] });
    postTransaction({ origin: 'expense', postingDate: date, description: 'Coût marchandises vendues', category: 'cogs', lines: [{ accountCode: 'COGS', debitMinor: cost }, { accountCode: 'AP', creditMinor: cost }] });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  migrate();
  getDb();
  seed();
}

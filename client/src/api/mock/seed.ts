/**
 * Constant demo data for the whole application.
 *
 * This file replaces every database connection: the client no longer talks to
 * the Express/libSQL backend. All interfaces are driven by the constant data
 * below, so the app can be opened and tested standalone (no server, no DB).
 *
 * Money is stored in integer centimes (DZD). Everything here is fictional.
 */

import type { SessionUser } from '@shared/types';
import { getTemplate } from '@shared/roles';

export type Row = { id: number; [k: string]: unknown };

// ---------------------------------------------------------------------------
// Reference / lookup data
// ---------------------------------------------------------------------------

export const wilayas = [
  { code: '16', name_fr: 'Alger', name_ar: 'الجزائر' },
  { code: '09', name_fr: 'Blida', name_ar: 'البليدة' },
  { code: '42', name_fr: 'Tipaza', name_ar: 'تيبازة' },
  { code: '06', name_fr: 'Béjaïa', name_ar: 'بجاية' },
  { code: '19', name_fr: 'Sétif', name_ar: 'سطيف' },
  { code: '31', name_fr: 'Oran', name_ar: 'وهران' },
  { code: '25', name_fr: 'Constantine', name_ar: 'قسنطينة' },
  { code: '47', name_fr: 'Ghardaïa', name_ar: 'غرداية' },
  { code: '13', name_fr: 'Tlemcen', name_ar: 'تلمسان' },
];

export const departments: Row[] = [
  { id: 1, code: 'DG', name_fr: 'Direction générale', name_ar: 'الإدارة العامة', manager_id: 1, budget_minor: 1_200_000_00, description: 'Pilotage et stratégie' },
  { id: 2, code: 'AGR', name_fr: 'Suivi agronomique', name_ar: 'المتابعة الزراعية', manager_id: 3, budget_minor: 850_000_00, description: 'Ingénieurs et techniciens' },
  { id: 3, code: 'COM', name_fr: 'Commercial', name_ar: 'التجارة', manager_id: 4, budget_minor: 640_000_00, description: 'Ventes et mise en relation' },
  { id: 4, code: 'FIN', name_fr: 'Finances', name_ar: 'المالية', manager_id: 5, budget_minor: 430_000_00, description: 'Comptabilité et trésorerie' },
  { id: 5, code: 'LOG', name_fr: 'Logistique', name_ar: 'اللوجستيك', manager_id: 7, budget_minor: 520_000_00, description: 'Transport et livraisons' },
  { id: 6, code: 'STK', name_fr: 'Achats et stock', name_ar: 'المشتريات والمخزون', manager_id: 8, budget_minor: 480_000_00, description: 'Magasin et approvisionnement' },
];

export const employees: Row[] = [
  { id: 1, reference: 'EMP-0001', first_name: 'Yacine', last_name: 'Benali', job_title: 'Directeur général', department_id: 1, phone: '0550 11 22 33', email: 'y.benali@agro.demo', salary_minor: 280_000_00, status: 'actif' },
  { id: 2, reference: 'EMP-0002', first_name: 'Amel', last_name: 'Haddad', job_title: 'Réceptionniste', department_id: 1, phone: '0551 22 33 44', email: 'a.haddad@agro.demo', salary_minor: 55_000_00, status: 'actif' },
  { id: 3, reference: 'EMP-0003', first_name: 'Karim', last_name: 'Messaoudi', job_title: 'Ingénieur agronome', department_id: 2, phone: '0552 33 44 55', email: 'k.messaoudi@agro.demo', salary_minor: 95_000_00, status: 'actif' },
  { id: 4, reference: 'EMP-0004', first_name: 'Nadia', last_name: 'Cherif', job_title: 'Responsable commercial', department_id: 3, phone: '0553 44 55 66', email: 'n.cherif@agro.demo', salary_minor: 110_000_00, status: 'actif' },
  { id: 5, reference: 'EMP-0005', first_name: 'Sofiane', last_name: 'Belkacem', job_title: 'Comptable', department_id: 4, phone: '0554 55 66 77', email: 's.belkacem@agro.demo', salary_minor: 90_000_00, status: 'actif' },
  { id: 6, reference: 'EMP-0006', first_name: 'Lamia', last_name: 'Zeroual', job_title: 'Caissière', department_id: 4, phone: '0555 66 77 88', email: 'l.zeroual@agro.demo', salary_minor: 52_000_00, status: 'actif' },
  { id: 7, reference: 'EMP-0007', first_name: 'Rachid', last_name: 'Boudiaf', job_title: 'Responsable logistique', department_id: 5, phone: '0556 77 88 99', email: 'r.boudiaf@agro.demo', salary_minor: 88_000_00, status: 'actif' },
  { id: 8, reference: 'EMP-0008', first_name: 'Samira', last_name: 'Ould Ali', job_title: 'Magasinière', department_id: 6, phone: '0557 88 99 00', email: 's.ouldali@agro.demo', salary_minor: 60_000_00, status: 'actif' },
];

export const productCategories: Row[] = [
  { id: 1, name_fr: 'Légumes', name_ar: 'خضروات' },
  { id: 2, name_fr: 'Fruits', name_ar: 'فواكه' },
  { id: 3, name_fr: 'Céréales', name_ar: 'حبوب' },
  { id: 4, name_fr: 'Intrants', name_ar: 'مدخلات' },
];

export const cashRegisters: Row[] = [
  { id: 1, reference: 'CAI-01', label: 'Caisse principale', location: 'Siège Alger', balance_minor: 1_350_000_00, status: 'ouverte' },
  { id: 2, reference: 'CAI-02', label: 'Caisse marché de gros', location: 'Semmar', balance_minor: 420_000_00, status: 'ouverte' },
];

export const bankAccounts: Row[] = [
  { id: 1, reference: 'BNK-01', label: 'Compte courant BEA', bank_name: 'BEA', book_balance_minor: 8_450_000_00, statement_balance_minor: 8_612_000_00, status: 'actif' },
  { id: 2, reference: 'BNK-02', label: 'Compte BADR agricole', bank_name: 'BADR', book_balance_minor: 3_120_000_00, statement_balance_minor: 3_120_000_00, status: 'actif' },
];

export const templatesLookup = [
  { id: 'comptable', labelFr: 'Comptable', labelAr: 'محاسب', descriptionFr: 'Comptabilité, factures, banque' },
  { id: 'ingenieur', labelFr: 'Ingénieur agronome', labelAr: 'مهندس زراعي', descriptionFr: 'Suivi technique' },
  { id: 'caissier', labelFr: 'Caissier', labelAr: 'أمين الصندوق', descriptionFr: 'Caisse assignée' },
  { id: 'commercial', labelFr: 'Commercial', labelAr: 'مكلف بالتجارة', descriptionFr: 'Clients, offres, devis' },
];

export const lookups = {
  departments: departments.map((d) => ({ id: d.id as number, code: d.code as string, name_fr: d.name_fr as string, name_ar: d.name_ar as string })),
  employees: employees.map((e) => ({ id: e.id as number, reference: e.reference as string, name: `${e.first_name} ${e.last_name}`, job_title: e.job_title as string, department_id: e.department_id as number })),
  productCategories: productCategories.map((c) => ({ id: c.id as number, name_fr: c.name_fr as string, name_ar: c.name_ar as string })),
  cashRegisters: cashRegisters.map((c) => ({ id: c.id as number, reference: c.reference as string, label: c.label as string })),
  bankAccounts: bankAccounts.map((b) => ({ id: b.id as number, reference: b.reference as string, label: b.label as string })),
  templates: templatesLookup,
  wilayas,
};

// ---------------------------------------------------------------------------
// Master-data modules (consumed by the generic CRUD list/detail pages)
// ---------------------------------------------------------------------------

export const farmers: Row[] = [
  { id: 1, reference: 'AGR-0001', first_name: 'Mohamed', last_name: 'Saïdi', phone: '0661 10 20 30', email: 'm.saidi@ferme.demo', wilaya: 'Blida', commune: 'Mouzaïa', main_activity: 'Maraîchage', experience_years: 12, category: 'A', department_id: 2, responsible_id: 3, priority: 'haute', status: 'actif', notes: 'Producteur de tomates sous serre.' },
  { id: 2, reference: 'AGR-0002', first_name: 'Fatima', last_name: 'Benmansour', phone: '0661 11 21 31', email: 'f.benmansour@ferme.demo', wilaya: 'Tipaza', commune: 'Hadjout', main_activity: 'Arboriculture', experience_years: 8, category: 'B', department_id: 2, responsible_id: 3, priority: 'normale', status: 'actif', notes: 'Agrumes et oliviers.' },
  { id: 3, reference: 'AGR-0003', first_name: 'Ali', last_name: 'Gharbi', phone: '0661 12 22 32', email: 'a.gharbi@ferme.demo', wilaya: 'Sétif', commune: 'Aïn Arnat', main_activity: 'Céréaliculture', experience_years: 20, category: 'A', department_id: 2, responsible_id: 3, priority: 'normale', status: 'etude', notes: 'Blé dur et orge.' },
  { id: 4, reference: 'AGR-0004', first_name: 'Houria', last_name: 'Lalaoui', phone: '0661 13 23 33', email: 'h.lalaoui@ferme.demo', wilaya: 'Béjaïa', commune: 'Amizour', main_activity: 'Oléiculture', experience_years: 15, category: 'B', department_id: 2, responsible_id: 3, priority: 'basse', status: 'inscription', notes: 'Huile d’olive extra vierge.' },
  { id: 5, reference: 'AGR-0005', first_name: 'Omar', last_name: 'Ferhat', phone: '0661 14 24 34', email: 'o.ferhat@ferme.demo', wilaya: 'Ghardaïa', commune: 'Métlili', main_activity: 'Phoeniciculture', experience_years: 25, category: 'A', department_id: 2, responsible_id: 3, priority: 'haute', status: 'actif', notes: 'Dattes Deglet Nour.' },
  { id: 6, reference: 'AGR-0006', first_name: 'Djamila', last_name: 'Khelifi', phone: '0661 15 25 35', email: 'd.khelifi@ferme.demo', wilaya: 'Alger', commune: 'Rouiba', main_activity: 'Aviculture', experience_years: 6, category: 'C', department_id: 2, responsible_id: 3, priority: 'normale', status: 'prospect', notes: 'Élevage de poulet de chair.' },
];

export const farms: Row[] = [
  { id: 1, reference: 'EXP-0001', farmer_id: 1, name: 'Ferme El Baraka', wilaya: 'Blida', commune: 'Mouzaïa', total_area_m2: 42000, cultivated_area_m2: 36000, water_source: 'Forage', irrigation: 'Goutte-à-goutte', notes: '' },
  { id: 2, reference: 'EXP-0002', farmer_id: 2, name: 'Domaine Ennour', wilaya: 'Tipaza', commune: 'Hadjout', total_area_m2: 68000, cultivated_area_m2: 60000, water_source: 'Barrage', irrigation: 'Aspersion', notes: '' },
  { id: 3, reference: 'EXP-0003', farmer_id: 3, name: 'Ferme Les Hauts Plateaux', wilaya: 'Sétif', commune: 'Aïn Arnat', total_area_m2: 150000, cultivated_area_m2: 140000, water_source: 'Pluvial', irrigation: 'Pivot', notes: '' },
  { id: 4, reference: 'EXP-0004', farmer_id: 5, name: 'Palmeraie Métlili', wilaya: 'Ghardaïa', commune: 'Métlili', total_area_m2: 90000, cultivated_area_m2: 72000, water_source: 'Forage profond', irrigation: 'Submersion', notes: '' },
];

export const clients: Row[] = [
  { id: 1, reference: 'CLI-0001', name: 'Supérette El Djenina', client_type: 'détaillant', contact_person: 'Hakim B.', phone: '0770 10 20 30', email: 'contact@djenina.demo', wilaya: 'Alger', activity: 'Distribution', commercial_id: 4, credit_limit_minor: 500_000_00, status: 'actif', notes: '' },
  { id: 2, reference: 'CLI-0002', name: 'Marché de gros Semmar', client_type: 'grossiste', contact_person: 'Said M.', phone: '0770 11 21 31', email: 'achat@semmar.demo', wilaya: 'Alger', activity: 'Gros', commercial_id: 4, credit_limit_minor: 2_000_000_00, status: 'actif', notes: '' },
  { id: 3, reference: 'CLI-0003', name: 'Conserverie Soummam', client_type: 'usine', contact_person: 'Lynda K.', phone: '0770 12 22 32', email: 'appro@soummam.demo', wilaya: 'Béjaïa', activity: 'Agroalimentaire', commercial_id: 4, credit_limit_minor: 3_500_000_00, status: 'actif', notes: '' },
  { id: 4, reference: 'CLI-0004', name: 'Restaurant Le Jardin', client_type: 'restaurant', contact_person: 'Walid T.', phone: '0770 13 23 33', email: 'chef@lejardin.demo', wilaya: 'Oran', activity: 'Restauration', commercial_id: 4, credit_limit_minor: 300_000_00, status: 'prospect', notes: '' },
];

export const suppliers: Row[] = [
  { id: 1, reference: 'FRN-0001', name: 'Agrifourniture DZ', category: 'Intrants', contact_person: 'Nabil R.', phone: '0661 90 80 70', email: 'vente@agrifourniture.demo', wilaya: 'Alger', payment_terms: '30 jours', rating: 4, status: 'actif' },
  { id: 2, reference: 'FRN-0002', name: 'Semences du Tell', category: 'Semences', contact_person: 'Farid H.', phone: '0661 91 81 71', email: 'contact@semences-tell.demo', wilaya: 'Sétif', payment_terms: 'Comptant', rating: 5, status: 'actif' },
  { id: 3, reference: 'FRN-0003', name: 'Emballages Mitidja', category: 'Emballage', contact_person: 'Yasmine D.', phone: '0661 92 82 72', email: 'ventes@emb-mitidja.demo', wilaya: 'Blida', payment_terms: '15 jours', rating: 3, status: 'actif' },
];

export const partners: Row[] = [
  { id: 1, reference: 'PRT-0001', name: 'Chambre d’agriculture de Blida', category: 'Institution', specialties: 'Formation, conseil', contact_person: 'Mme Belaid', phone: '025 40 50 60', coverage: 'Régionale', status: 'actif' },
  { id: 2, reference: 'PRT-0002', name: 'Laboratoire AgroAnalyse', category: 'Laboratoire', specialties: 'Analyse de sol, eau', contact_person: 'Dr Saâd', phone: '021 50 60 70', coverage: 'Nationale', status: 'actif' },
];

export const requests: Row[] = [
  { id: 1, reference: 'DEM-0001', subject: 'Analyse de sol parcelle nord', request_type: 'étude', description: 'Demande d’analyse pédologique.', priority: 'haute', department_id: 2, assigned_id: 3, due_at: '2026-12-10', status: 'traitement' },
  { id: 2, reference: 'DEM-0002', subject: 'Approvisionnement en semences', request_type: 'achat', description: 'Semences de tomate hybride.', priority: 'normale', department_id: 6, assigned_id: 8, due_at: '2026-12-05', status: 'affectee' },
  { id: 3, reference: 'DEM-0003', subject: 'Réclamation livraison tardive', request_type: 'réclamation', description: 'Retard de livraison marché de gros.', priority: 'urgente', department_id: 5, assigned_id: 7, due_at: '2026-12-02', status: 'nouvelle' },
  { id: 4, reference: 'DEM-0004', subject: 'Visite de suivi arboriculture', request_type: 'visite', description: 'Contrôle sanitaire des agrumes.', priority: 'normale', department_id: 2, assigned_id: 3, due_at: '2026-12-08', status: 'acceptee' },
];

export const visits: Row[] = [
  { id: 1, reference: 'VIS-0001', farmer_id: 1, farm_id: 1, specialist_id: 3, department_id: 2, purpose: 'Diagnostic maladie tomate', scheduled_at: '2026-12-03', recommendations: 'Traitement fongicide préventif.', status: 'planifiee' },
  { id: 2, reference: 'VIS-0002', farmer_id: 2, farm_id: 2, specialist_id: 3, department_id: 2, purpose: 'Suivi irrigation agrumes', scheduled_at: '2026-12-04', recommendations: 'Ajuster la fréquence d’arrosage.', status: 'planifiee' },
  { id: 3, reference: 'VIS-0003', farmer_id: 5, farm_id: 4, specialist_id: 3, department_id: 2, purpose: 'Contrôle qualité dattes', scheduled_at: '2026-11-20', recommendations: 'Calibrage conforme.', status: 'terminee' },
];

export const studies: Row[] = [
  { id: 1, reference: 'ETU-0001', title: 'Étude de faisabilité serre multichapelle', farmer_id: 1, specialist_id: 3, summary: 'Installation de 2000 m² de serres.', estimated_cost_minor: 4_200_000_00, status: 'en_cours' },
  { id: 2, reference: 'ETU-0002', title: 'Plan de fertilisation oliveraie', farmer_id: 4, specialist_id: 3, summary: 'Programme de fertilisation sur 3 ans.', estimated_cost_minor: 650_000_00, status: 'termine' },
];

export const contracts: Row[] = [
  { id: 1, reference: 'CTR-0001', title: 'Accompagnement technique El Baraka', contract_type: 'accompagnement', farmer_id: 1, responsible_id: 3, start_date: '2026-01-15', end_date: '2026-12-31', value_minor: 1_800_000_00, status: 'actif' },
  { id: 2, reference: 'CTR-0002', title: 'Commercialisation agrumes Ennour', contract_type: 'commercialisation', farmer_id: 2, responsible_id: 4, start_date: '2026-03-01', end_date: '2027-02-28', value_minor: 5_400_000_00, status: 'signe' },
  { id: 3, reference: 'CTR-0003', title: 'Commission dattes Métlili', contract_type: 'commission', farmer_id: 5, responsible_id: 4, start_date: '2026-09-01', end_date: '2027-01-31', value_minor: 3_200_000_00, status: 'actif' },
  { id: 4, reference: 'CTR-0004', title: 'Fourniture emballages', contract_type: 'fourniture', farmer_id: 3, responsible_id: 1, start_date: '2026-06-01', end_date: '2026-12-31', value_minor: 900_000_00, status: 'brouillon' },
];

export const projects: Row[] = [
  { id: 1, reference: 'PRJ-0001', title: 'Modernisation irrigation El Baraka', farmer_id: 1, department_id: 2, manager_id: 3, start_date: '2026-02-01', planned_end: '2026-12-15', planned_budget_minor: 2_500_000_00, progress: 65, priority: 'haute', status: 'en_cours' },
  { id: 2, reference: 'PRJ-0002', title: 'Plantation oliveraie Amizour', farmer_id: 4, department_id: 2, manager_id: 3, start_date: '2026-03-10', planned_end: '2026-11-30', planned_budget_minor: 1_200_000_00, progress: 90, priority: 'normale', status: 'en_retard' },
  { id: 3, reference: 'PRJ-0003', title: 'Unité de conditionnement dattes', farmer_id: 5, department_id: 3, manager_id: 4, start_date: '2026-09-15', planned_end: '2027-02-01', planned_budget_minor: 3_800_000_00, progress: 25, priority: 'haute', status: 'planifie' },
];

export const tasks: Row[] = [
  { id: 1, reference: 'TSK-0001', title: 'Installer les goutteurs secteur A', project_id: 1, assignee_id: 3, priority: 'haute', due_date: '2026-12-05', description: '', status: 'en_cours' },
  { id: 2, reference: 'TSK-0002', title: 'Commander les plants d’oliviers', project_id: 2, assignee_id: 8, priority: 'normale', due_date: '2026-11-25', description: '', status: 'terminee' },
  { id: 3, reference: 'TSK-0003', title: 'Valider le plan de l’unité', project_id: 3, assignee_id: 4, priority: 'haute', due_date: '2026-12-12', description: '', status: 'a_faire' },
  { id: 4, reference: 'TSK-0004', title: 'Analyse de l’eau de forage', project_id: 1, assignee_id: 3, priority: 'normale', due_date: '2026-11-28', description: '', status: 'bloquee' },
];

export const interventions: Row[] = [
  { id: 1, reference: 'INT-0001', subject: 'Réparation pompe immergée', technician_id: 3, urgency: 'urgente', diagnosis: 'Roulement défectueux.', cost_minor: 85_000_00, status: 'terminee' },
  { id: 2, reference: 'INT-0002', subject: 'Entretien tracteur', technician_id: 8, urgency: 'normale', diagnosis: 'Vidange et filtres.', cost_minor: 32_000_00, status: 'en_cours' },
];

export const parcels: Row[] = [
  { id: 1, code: 'P-A1', farm_id: 1, area_m2: 12000, soil_type: 'Argilo-limoneux', current_crop: 'Tomate', irrigation_method: 'Goutte-à-goutte' },
  { id: 2, code: 'P-A2', farm_id: 1, area_m2: 9000, soil_type: 'Limoneux', current_crop: 'Poivron', irrigation_method: 'Goutte-à-goutte' },
  { id: 3, code: 'P-B1', farm_id: 2, area_m2: 30000, soil_type: 'Sableux', current_crop: 'Oranger', irrigation_method: 'Aspersion' },
  { id: 4, code: 'P-D1', farm_id: 4, area_m2: 40000, soil_type: 'Sableux', current_crop: 'Palmier dattier', irrigation_method: 'Submersion' },
];

export const crops: Row[] = [
  { id: 1, reference: 'CYC-0001', crop_type: 'Tomate', variety: 'Zahra F1', farmer_id: 1, farm_id: 1, planted_at: '2026-09-01', expected_harvest: '2026-12-15', expected_yield_kg: 48000, actual_yield_kg: 31000, status: 'en_cours' },
  { id: 2, reference: 'CYC-0002', crop_type: 'Orange', variety: 'Thomson', farmer_id: 2, farm_id: 2, planted_at: '2021-02-01', expected_harvest: '2026-12-20', expected_yield_kg: 120000, actual_yield_kg: 0, status: 'en_cours' },
  { id: 3, reference: 'CYC-0003', crop_type: 'Datte', variety: 'Deglet Nour', farmer_id: 5, farm_id: 4, planted_at: '2015-03-01', expected_harvest: '2026-11-10', expected_yield_kg: 60000, actual_yield_kg: 58000, status: 'termine' },
];

export const harvests: Row[] = [
  { id: 1, reference: 'REC-0001', cycle_id: 3, farmer_id: 5, harvested_at: '2026-11-10', quantity_kg: 58000, quality_grade: 'A', batch_ref: 'LOT-DN-01', status: 'stocke' },
  { id: 2, reference: 'REC-0002', cycle_id: 1, farmer_id: 1, harvested_at: '2026-11-22', quantity_kg: 12000, quality_grade: 'B', batch_ref: 'LOT-TM-07', status: 'vendu' },
];

export const catalog: Row[] = [
  { id: 1, reference: 'CAT-0001', name_fr: 'Tomate fraîche', name_ar: 'طماطم طازجة', kind: 'product', unit: 'kg', purchase_price_minor: 60_00, selling_price_minor: 95_00, is_published: 1 },
  { id: 2, reference: 'CAT-0002', name_fr: 'Datte Deglet Nour', name_ar: 'دقلة نور', kind: 'product', unit: 'kg', purchase_price_minor: 400_00, selling_price_minor: 650_00, is_published: 1 },
  { id: 3, reference: 'CAT-0003', name_fr: 'Orange Thomson', name_ar: 'برتقال طومسون', kind: 'product', unit: 'kg', purchase_price_minor: 70_00, selling_price_minor: 120_00, is_published: 1 },
  { id: 4, reference: 'CAT-0004', name_fr: 'Conseil agronomique', name_ar: 'استشارة زراعية', kind: 'service', unit: 'visite', purchase_price_minor: 0, selling_price_minor: 8000_00, is_published: 0 },
];

export const offers: Row[] = [
  { id: 1, reference: 'OFF-0001', farmer_id: 1, label: 'Tomate catégorie B', quantity: 12000, unit: 'kg', proposed_price_minor: 85_00, wilaya: 'Blida', status: 'publiee' },
  { id: 2, reference: 'OFF-0002', farmer_id: 5, label: 'Dattes Deglet Nour', quantity: 40000, unit: 'kg', proposed_price_minor: 600_00, wilaya: 'Ghardaïa', status: 'publiee' },
  { id: 3, reference: 'OFF-0003', farmer_id: 2, label: 'Oranges Thomson', quantity: 80000, unit: 'kg', proposed_price_minor: 110_00, wilaya: 'Tipaza', status: 'brouillon' },
];

export const demands: Row[] = [
  { id: 1, reference: 'DMC-0001', client_id: 2, label: 'Tomate fraîche', quantity: 10000, target_price_minor: 90_00, urgency: 'haute', status: 'ouverte' },
  { id: 2, reference: 'DMC-0002', client_id: 3, label: 'Dattes conditionnées', quantity: 20000, target_price_minor: 630_00, urgency: 'normale', status: 'en_relation' },
];

export const inventory: Row[] = [
  { id: 1, sku: 'ART-0001', name_fr: 'Engrais NPK 20-20-20', name_ar: 'سماد', unit: 'sac 25kg', category: 'Intrants', min_stock: 20, purchase_price_minor: 4200_00, selling_price_minor: 4800_00 },
  { id: 2, sku: 'ART-0002', name_fr: 'Caisse plastique 20kg', name_ar: 'صندوق بلاستيكي', unit: 'unité', category: 'Emballage', min_stock: 200, purchase_price_minor: 350_00, selling_price_minor: 450_00 },
  { id: 3, sku: 'ART-0003', name_fr: 'Semence tomate hybride', name_ar: 'بذور طماطم', unit: 'sachet', category: 'Semences', min_stock: 50, purchase_price_minor: 1800_00, selling_price_minor: 2200_00 },
];

export const warehouses: Row[] = [
  { id: 1, code: 'DEP-01', name: 'Entrepôt central Alger', location: 'Zone industrielle Oued Smar' },
  { id: 2, code: 'DEP-02', name: 'Chambre froide Blida', location: 'Mouzaïa' },
];

export const equipment: Row[] = [
  { id: 1, reference: 'MAT-0001', name: 'Tracteur Massey Ferguson', category: 'Traction', serial: 'MF-2026-01', acquisition_cost_minor: 4_800_000_00, condition: 'Bon', availability: 'disponible' },
  { id: 2, reference: 'MAT-0002', name: 'Pompe immergée 5 CV', category: 'Irrigation', serial: 'PI-2025-14', acquisition_cost_minor: 180_000_00, condition: 'Moyen', availability: 'maintenance' },
  { id: 3, reference: 'MAT-0003', name: 'Chariot élévateur', category: 'Manutention', serial: 'CH-2024-03', acquisition_cost_minor: 2_100_000_00, condition: 'Bon', availability: 'en_mission' },
];

export const vehicles: Row[] = [
  { id: 1, reference: 'VEH-0001', registration: '00123-116-16', model: 'Renault Master', vehicle_type: 'Fourgon', capacity_kg: 1500, insurance_expiry: '2027-03-01', availability: 'disponible' },
  { id: 2, reference: 'VEH-0002', registration: '04567-114-09', model: 'Isuzu NPR', vehicle_type: 'Camion frigo', capacity_kg: 3500, insurance_expiry: '2026-12-20', availability: 'en_mission' },
];

export const drivers: Row[] = [
  { id: 1, reference: 'CHF-0001', name: 'Brahim Taleb', phone: '0661 44 55 66', is_external: 0 },
  { id: 2, reference: 'CHF-0002', name: 'Transport Express (sous-traitant)', phone: '0770 77 88 99', is_external: 1 },
];

export const deliveries: Row[] = [
  { id: 1, reference: 'LIV-0001', client_id: 2, destination: 'Marché de gros Semmar', planned_at: '2026-12-02', transport_cost_minor: 18_000_00, status: 'planifiee' },
  { id: 2, reference: 'LIV-0002', client_id: 3, destination: 'Conserverie Soummam, Béjaïa', planned_at: '2026-12-04', transport_cost_minor: 42_000_00, status: 'en_cours' },
  { id: 3, reference: 'LIV-0003', client_id: 1, destination: 'Supérette El Djenina, Alger', planned_at: '2026-11-28', transport_cost_minor: 9_500_00, status: 'livree' },
];

// Finance list modules ------------------------------------------------------

export const invoices: Row[] = [
  {
    id: 1, reference: 'FAC-0001', counterparty: 'Marché de gros Semmar', issue_date: '2026-11-10', due_date: '2026-12-10',
    subtotal_minor: 1_140_000_00, tax_rate: 0, tax_minor: 0, total_minor: 1_140_000_00, paid_minor: 1_140_000_00, outstanding_minor: 0, status: 'payee',
    lines: [{ label: 'Pommes de terre Spunta (vrac)', quantity: 38_000, unit: 'kg', unit_price_minor: 30_00, line_total_minor: 1_140_000_00 }],
    payments: [{ date: '2026-11-12', amount_minor: 1_140_000_00, method: 'virement' }],
  },
  {
    id: 2, reference: 'FAC-0002', counterparty: 'Conserverie Soummam', issue_date: '2026-11-15', due_date: '2026-12-15',
    subtotal_minor: 2_600_000_00, tax_rate: 0, tax_minor: 0, total_minor: 2_600_000_00, paid_minor: 1_000_000_00, outstanding_minor: 1_600_000_00, status: 'partiellement_payee',
    lines: [{ label: 'Tomates industrielles', quantity: 65_000, unit: 'kg', unit_price_minor: 40_00, line_total_minor: 2_600_000_00 }],
    payments: [{ date: '2026-11-18', amount_minor: 1_000_000_00, method: 'virement' }],
  },
  {
    id: 3, reference: 'FAC-0003', counterparty: 'Supérette El Djenina', issue_date: '2026-11-20', due_date: '2026-11-27',
    subtotal_minor: 320_000_00, tax_rate: 0, tax_minor: 0, total_minor: 320_000_00, paid_minor: 0, outstanding_minor: 320_000_00, status: 'en_retard',
    lines: [{ label: 'Œufs de consommation (plateaux)', quantity: 800, unit: 'plateau', unit_price_minor: 400_00, line_total_minor: 320_000_00 }],
    payments: [],
  },
];

export const expenses: Row[] = [
  { id: 1, reference: 'DEP-0001', category: 'Carburant', beneficiary: 'Naftal', expense_date: '2026-11-18', amount_minor: 65_000_00, status: 'comptabilisee' },
  { id: 2, reference: 'DEP-0002', category: 'Intrants', beneficiary: 'Agrifourniture DZ', expense_date: '2026-11-19', amount_minor: 210_000_00, status: 'validee' },
  { id: 3, reference: 'DEP-0003', category: 'Maintenance', beneficiary: 'Atelier Mécanique Centre', expense_date: '2026-11-21', amount_minor: 48_000_00, status: 'brouillon' },
];

export const budgets: Row[] = [
  { id: 1, reference: 'BUD-0001', name: 'Budget agronomique 2026', department: 'Suivi agronomique', planned_minor: 850_000_00, actual_minor: 540_000_00, remaining_minor: 310_000_00 },
  { id: 2, reference: 'BUD-0002', name: 'Budget logistique 2026', department: 'Logistique', planned_minor: 520_000_00, actual_minor: 410_000_00, remaining_minor: 110_000_00 },
];

export const settlements: Row[] = [
  { id: 1, reference: 'REG-0001', farmer_id: 5, farmer_name: 'Omar Ferhat', farmer_ref: 'AGR-0005', gross_minor: 3_480_000_00, commission_minor: 278_400_00, net_payable_minor: 3_201_600_00, paid_minor: 3_201_600_00, status: 'paye' },
  { id: 2, reference: 'REG-0002', farmer_id: 1, farmer_name: 'Mohamed Saïdi', farmer_ref: 'AGR-0001', gross_minor: 1_020_000_00, commission_minor: 81_600_00, net_payable_minor: 938_400_00, paid_minor: 0, status: 'approuve' },
  { id: 3, reference: 'REG-0003', farmer_id: 2, farmer_name: 'Fatima Benmansour', farmer_ref: 'AGR-0002', gross_minor: 2_200_000_00, commission_minor: 176_000_00, net_payable_minor: 2_024_000_00, paid_minor: 0, status: 'brouillon' },
];

export const orders: Row[] = [
  { id: 1, reference: 'CMD-0001', client_id: 2, client_name: 'Marché de gros Semmar', product: 'Pommes de terre Spunta', quantity: 38000, unit: 'kg', order_date: '2026-11-08', delivery_date: '2026-11-28', total_minor: 1_140_000_00, status: 'livree' },
  { id: 2, reference: 'CMD-0002', client_id: 3, client_name: 'Conserverie Soummam', product: 'Tomates industrielles', quantity: 65000, unit: 'kg', order_date: '2026-11-12', delivery_date: '2026-12-04', total_minor: 2_600_000_00, status: 'en_preparation' },
  { id: 3, reference: 'CMD-0003', client_id: 1, client_name: 'Supérette El Djenina', product: 'Œufs de consommation', quantity: 800, unit: 'plateau', order_date: '2026-11-20', delivery_date: '2026-12-02', total_minor: 320_000_00, status: 'confirmee' },
];

// ---------------------------------------------------------------------------
// Operations: consultations & quotations (service lifecycle)
// ---------------------------------------------------------------------------

export const consultations: Row[] = [
  { id: 1, reference: 'CONS-0001', subject: 'Diagnostic irrigation goutte-à-goutte', counterparty: 'Mohamed Saïdi', counterparty_type: 'agriculteur', scheduled_at: '2026-12-03', responsible_id: 3, department_id: 2, notes: 'Baisse de rendement tomate sous serre.', status: 'planifie' },
  { id: 2, reference: 'CONS-0002', subject: 'Étude de faisabilité verger agrumes', counterparty: 'Fatima Benmansour', counterparty_type: 'agriculteur', scheduled_at: '2026-11-27', responsible_id: 3, department_id: 2, notes: 'Extension de 2 ha.', status: 'termine' },
  { id: 3, reference: 'CONS-0003', subject: 'Besoin aliment volaille', counterparty: 'Djamila Khelifi', counterparty_type: 'agriculteur', scheduled_at: '2026-12-06', responsible_id: 3, department_id: 4, notes: '', status: 'planifie' },
];

export const quotations: Row[] = [
  { id: 1, reference: 'DEV-0001', counterparty: 'Conserverie Soummam', object: 'Fourniture tomates industrielles', subtotal_minor: 2_600_000_00, tax_rate: 0, total_minor: 2_600_000_00, validity_date: '2026-12-20', responsible_id: 4, status: 'accepte' },
  { id: 2, reference: 'DEV-0002', counterparty: 'Restaurant Le Jardin', object: 'Panier maraîcher hebdomadaire', subtotal_minor: 180_000_00, tax_rate: 0.09, total_minor: 196_200_00, validity_date: '2026-12-10', responsible_id: 4, status: 'envoye' },
  { id: 3, reference: 'DEV-0003', counterparty: 'Supérette El Djenina', object: 'Œufs de consommation', subtotal_minor: 320_000_00, tax_rate: 0, total_minor: 320_000_00, validity_date: '2026-12-05', responsible_id: 4, status: 'brouillon' },
];

// ---------------------------------------------------------------------------
// Production: irrigation, livestock, poultry
// ---------------------------------------------------------------------------

export const irrigation: Row[] = [
  { id: 1, reference: 'IRR-0001', farm_id: 1, farm_name: 'Ferme El Baraka', system: 'Goutte-à-goutte', water_source: 'Forage', area_m2: 36000, schedule: 'Quotidien 06:00', water_use_m3: 1800, maintenance_due: '2026-12-15', status: 'actif' },
  { id: 2, reference: 'IRR-0002', farm_id: 2, farm_name: 'Domaine Ennour', system: 'Aspersion', water_source: 'Barrage', area_m2: 60000, schedule: '3×/semaine', water_use_m3: 4200, maintenance_due: '2026-12-02', status: 'maintenance' },
  { id: 3, reference: 'IRR-0003', farm_id: 4, farm_name: 'Palmeraie Métlili', system: 'Submersion', water_source: 'Forage profond', area_m2: 72000, schedule: 'Bimensuel', water_use_m3: 9000, maintenance_due: '2027-01-10', status: 'actif' },
];

export const livestock: Row[] = [
  { id: 1, reference: 'ELV-0001', farm_id: 2, farm_name: 'Domaine Ennour', species: 'Bovin', breed: 'Montbéliarde', head_count: 24, births: 3, deaths: 1, feed_cost_minor: 420_000_00, status: 'actif' },
  { id: 2, reference: 'ELV-0002', farm_id: 3, farm_name: 'Ferme Les Hauts Plateaux', species: 'Ovin', breed: 'Ouled Djellal', head_count: 180, births: 22, deaths: 4, feed_cost_minor: 650_000_00, status: 'actif' },
];

export const poultry: Row[] = [
  { id: 1, reference: 'AVI-0001', farm_id: 1, farm_name: 'Ferme El Baraka', batch: 'Lot poulet chair A', initial_count: 5000, current_count: 4820, mortality: 180, feed_consumed_kg: 9200, avg_weight_g: 1850, status: 'en_cours' },
  { id: 2, reference: 'AVI-0002', farm_id: 1, farm_name: 'Ferme El Baraka', batch: 'Lot pondeuses B', initial_count: 3000, current_count: 2960, mortality: 40, eggs_per_day: 2650, avg_weight_g: 1600, status: 'en_cours' },
];

// ---------------------------------------------------------------------------
// Commercial: sales & returns; Purchasing
// ---------------------------------------------------------------------------

export const sales: Row[] = [
  { id: 1, reference: 'VNT-0001', type: 'vente', client_name: 'Marché de gros Semmar', order_ref: 'CMD-0001', sale_date: '2026-11-28', amount_minor: 1_140_000_00, status: 'livree' },
  { id: 2, reference: 'VNT-0002', type: 'vente', client_name: 'Conserverie Soummam', order_ref: 'CMD-0002', sale_date: '2026-12-04', amount_minor: 1_000_000_00, status: 'partielle' },
  { id: 3, reference: 'RET-0001', type: 'retour', client_name: 'Supérette El Djenina', order_ref: 'CMD-0003', sale_date: '2026-11-29', amount_minor: 18_000_00, status: 'accepte' },
];

export const purchases: Row[] = [
  { id: 1, reference: 'ACH-0001', supplier_name: 'Agrifourniture DZ', object: 'Semences pomme de terre', amount_minor: 480_000_00, request_date: '2026-11-10', status: 'recu' },
  { id: 2, reference: 'ACH-0002', supplier_name: 'Naftal', object: 'Carburant tracteurs', amount_minor: 120_000_00, request_date: '2026-11-18', status: 'approuve' },
  { id: 3, reference: 'ACH-0003', supplier_name: 'Comptoir Avicole', object: 'Aliment démarrage volaille', amount_minor: 260_000_00, request_date: '2026-11-25', status: 'demande' },
];

// ---------------------------------------------------------------------------
// HR: attendance/leave & payroll (salary = sensitive)
// ---------------------------------------------------------------------------

export const hr_attendance: Row[] = [
  { id: 1, reference: 'PRE-0001', employee_id: 3, type: 'conge', start_date: '2026-12-08', end_date: '2026-12-12', days: 5, reason: 'Congé annuel', status: 'en_validation' },
  { id: 2, reference: 'PRE-0002', employee_id: 4, type: 'presence', start_date: '2026-11-29', end_date: '2026-11-29', hours: 8, reason: '', status: 'approuve' },
  { id: 3, reference: 'PRE-0003', employee_id: 5, type: 'absence', start_date: '2026-11-26', end_date: '2026-11-26', days: 1, reason: 'Maladie', status: 'approuve' },
];

export const hr_payroll: Row[] = [
  { id: 1, reference: 'PAY-0001', employee_id: 3, period: '2026-11', gross_minor: 85_000_00, advance_minor: 20_000_00, net_minor: 65_000_00, status: 'valide' },
  { id: 2, reference: 'PAY-0002', employee_id: 4, period: '2026-11', gross_minor: 72_000_00, advance_minor: 0, net_minor: 72_000_00, status: 'valide' },
  { id: 3, reference: 'PAY-0003', employee_id: 5, period: '2026-11', gross_minor: 68_000_00, advance_minor: 10_000_00, net_minor: 58_000_00, status: 'brouillon' },
];

// ---------------------------------------------------------------------------
// Administration: documents, templates, users
// ---------------------------------------------------------------------------

export const documents: Row[] = [
  { id: 1, reference: 'DOC-0001', name: 'Contrat CT-0002 signé.pdf', category: 'Contrat', related: 'CT-0002', mime: 'application/pdf', size_kb: 420, uploaded_at: '2026-11-22', status: 'actif' },
  { id: 2, reference: 'DOC-0002', name: 'Étude faisabilité verger.pdf', category: 'Étude', related: 'CONS-0002', mime: 'application/pdf', size_kb: 1180, uploaded_at: '2026-11-24', status: 'actif' },
  { id: 3, reference: 'DOC-0003', name: 'Registre commerce agriculteur.jpg', category: 'Pièce', related: 'AGR-0001', mime: 'image/jpeg', size_kb: 760, uploaded_at: '2026-11-15', status: 'actif' },
];

export const templates: Row[] = [
  { id: 1, reference: 'TPL-0001', name_fr: 'Contrat de culture', name_ar: 'عقد زراعة', type: 'contrat', version: 3, status: 'actif' },
  { id: 2, reference: 'TPL-0002', name_fr: 'Devis commercial', name_ar: 'عرض سعر تجاري', type: 'devis', version: 2, status: 'actif' },
  { id: 3, reference: 'TPL-0003', name_fr: 'Rapport de visite', name_ar: 'تقرير زيارة', type: 'visite', version: 1, status: 'brouillon' },
  { id: 4, reference: 'TPL-0004', name_fr: 'Bon de livraison', name_ar: 'وصل تسليم', type: 'livraison', version: 2, status: 'actif' },
];

export const users: Row[] = [
  { id: 1, reference: 'USR-0001', name: 'Administrateur', email: 'admin@agro.demo', account_type: 'ADMIN', role_template: '—', active: 1, last_login: '2026-11-30', status: 'actif' },
  { id: 2, reference: 'USR-0002', name: 'Sofiane Belkacem', email: 'comptable@agro.demo', account_type: 'WORKER', role_template: 'Comptable', active: 1, last_login: '2026-11-29', status: 'actif' },
  { id: 3, reference: 'USR-0003', name: 'Yacine Boumediene', email: 'ingenieur@agro.demo', account_type: 'WORKER', role_template: 'Ingénieur agronome', active: 1, last_login: '2026-11-28', status: 'actif' },
  { id: 4, reference: 'USR-0004', name: 'Karim Haddad', email: 'caissier@agro.demo', account_type: 'WORKER', role_template: 'Caissier', active: 0, last_login: '2026-11-10', status: 'inactif' },
  { id: 5, reference: 'USR-0005', name: 'Mohamed Saïdi', email: 'm.saidi@ferme.demo', account_type: 'FARMER', role_template: '—', active: 1, last_login: '2026-11-27', status: 'actif' },
];

// ---------------------------------------------------------------------------
// The mutable in-memory store — keyed by module id. A fresh copy of the
// constant data so edits made while testing are reflected until page reload.
// ---------------------------------------------------------------------------

export function buildStore(): Record<string, Row[]> {
  const clone = (rows: Row[]) => rows.map((r) => ({ ...r }));
  return {
    farmers: clone(farmers),
    farms: clone(farms),
    clients: clone(clients),
    suppliers: clone(suppliers),
    partners: clone(partners),
    departments: clone(departments),
    requests: clone(requests),
    visits: clone(visits),
    studies: clone(studies),
    contracts: clone(contracts),
    projects: clone(projects),
    tasks: clone(tasks),
    interventions: clone(interventions),
    parcels: clone(parcels),
    crops: clone(crops),
    harvests: clone(harvests),
    catalog: clone(catalog),
    offers: clone(offers),
    demands: clone(demands),
    inventory: clone(inventory),
    warehouses: clone(warehouses),
    equipment: clone(equipment),
    vehicles: clone(vehicles),
    drivers: clone(drivers),
    deliveries: clone(deliveries),
    employees: clone(employees),
    orders: clone(orders),
    consultations: clone(consultations),
    quotations: clone(quotations),
    irrigation: clone(irrigation),
    livestock: clone(livestock),
    poultry: clone(poultry),
    sales: clone(sales),
    purchases: clone(purchases),
    hr_attendance: clone(hr_attendance),
    hr_payroll: clone(hr_payroll),
    documents: clone(documents),
    templates: clone(templates),
    users: clone(users),
  };
}

// ---------------------------------------------------------------------------
// Dashboard / finance / portals / reports / misc payloads
// ---------------------------------------------------------------------------

export const dashboard = {
  kpis: {
    farmers_total: farmers.length,
    farmers_active: farmers.filter((f) => f.status === 'actif').length,
    contracts_active: contracts.filter((c) => c.status === 'actif').length,
    projects_active: projects.filter((p) => p.status === 'en_cours').length,
    projects_delayed: projects.filter((p) => p.status === 'en_retard').length,
    visits_scheduled: visits.filter((v) => v.status === 'planifiee').length,
    tasks_pending: tasks.filter((t) => t.status !== 'terminee').length,
    tasks_overdue: tasks.filter((t) => t.status === 'bloquee').length,
    invoices_unpaid: invoices.filter((i) => i.status !== 'payee').length,
  } as Record<string, number>,
  finance: {
    cash: 1_770_000_00,
    bank: 11_570_000_00,
    receivables: 1_920_000_00,
    farmer_payables: 2_962_400_00,
    revenue_month: 6_340_000_00,
    expense_month: 2_180_000_00,
  } as Record<string, number>,
  charts: {
    revExp: [
      { month: 'Juin', revenue: 4_200_000_00, expense: 1_800_000_00 },
      { month: 'Juil', revenue: 3_900_000_00, expense: 1_700_000_00 },
      { month: 'Août', revenue: 4_800_000_00, expense: 2_100_000_00 },
      { month: 'Sept', revenue: 5_200_000_00, expense: 1_950_000_00 },
      { month: 'Oct', revenue: 5_900_000_00, expense: 2_050_000_00 },
      { month: 'Nov', revenue: 6_340_000_00, expense: 2_180_000_00 },
    ],
    projectsByDept: [
      { name: 'Suivi agronomique', value: 2 },
      { name: 'Commercial', value: 1 },
      { name: 'Logistique', value: 0 },
      { name: 'Finances', value: 0 },
    ],
    productionByCrop: [
      { name: 'Dattes', value: 58000 },
      { name: 'Tomate', value: 31000 },
      { name: 'Orange', value: 24000 },
      { name: 'Olive', value: 12000 },
    ],
  },
  alerts: [
    { type: 'overdue_invoices', label: 'Factures en retard', count: 1, severity: 'danger', link: '/finance/invoices' },
    { type: 'delayed_projects', label: 'Projets en retard', count: 1, severity: 'warning', link: '/projects' },
    { type: 'blocked_tasks', label: 'Tâches bloquées', count: 1, severity: 'warning', link: '/tasks' },
    { type: 'pending_settlements', label: 'Règlements à payer', count: 1, severity: 'info', link: '/finance/settlements' },
    { type: 'low_stock', label: 'Stock bas', count: 1, severity: 'warning', link: '/inventory' },
  ],
};

export const financeOverview = {
  asOf: '2026-11-29',
  period: { from: '2026-11-01', to: '2026-11-29' },
  treasury: { cash: 1_770_000_00, bank: 11_570_000_00, total: 13_340_000_00 },
  receivables: 1_920_000_00,
  supplierPayables: 258_000_00,
  farmerPayables: 2_962_400_00,
  periodFlows: {
    totalIncome: 6_340_000_00,
    commissionIncome: 536_000_00,
    salesIncome: 5_600_000_00,
    serviceIncome: 204_000_00,
    totalExpense: 2_180_000_00,
    operatingExpense: 1_460_000_00,
    cogs: 680_000_00,
    bankFees: 40_000_00,
  },
};

export function cashJournal(registerId: number) {
  const reg = (cashRegisters.find((c) => c.id === registerId) ?? cashRegisters[0])!;
  const base = Number(reg.balance_minor);
  const lines = [
    { id: 1, reference: 'ECR-0001', posting_date: '2026-11-25', description: 'Solde d’ouverture', debit_minor: base - 120_000_00, credit_minor: 0 },
    { id: 2, reference: 'ECR-0002', posting_date: '2026-11-26', description: 'Encaissement vente tomate', debit_minor: 180_000_00, credit_minor: 0 },
    { id: 3, reference: 'ECR-0003', posting_date: '2026-11-27', description: 'Achat carburant', debit_minor: 0, credit_minor: 65_000_00 },
    { id: 4, reference: 'ECR-0004', posting_date: '2026-11-28', description: 'Encaissement client détail', debit_minor: 25_000_00, credit_minor: 0 },
    { id: 5, reference: 'ECR-0005', posting_date: '2026-11-29', description: 'Décaissement frais divers', debit_minor: 0, credit_minor: 20_000_00 },
  ];
  let running = 0;
  const journal = lines.map((l) => {
    running += l.debit_minor - l.credit_minor;
    return { ...l, running_balance_minor: running };
  });
  return {
    register: { id: reg.id as number, reference: reg.reference as string, label: reg.label as string, location: reg.location as string, balance_minor: running },
    journal,
  };
}

// Reports -------------------------------------------------------------------

export interface ReportDef {
  id: string;
  label: string;
  category: string;
  columns: { key: string; label: string; type?: string }[];
}

export const reportsCatalog: ReportDef[] = [
  { id: 'finance_journal', label: 'Journal financier', category: 'Finances', columns: [
    { key: 'date', label: 'Date' }, { key: 'reference', label: 'Référence' }, { key: 'label', label: 'Libellé' }, { key: 'debit', label: 'Débit', type: 'money' }, { key: 'credit', label: 'Crédit', type: 'money' },
  ] },
  { id: 'farmers', label: 'Liste des agriculteurs', category: 'Agriculteurs', columns: [
    { key: 'reference', label: 'Référence' }, { key: 'name', label: 'Nom' }, { key: 'wilaya', label: 'Wilaya' }, { key: 'status', label: 'Statut' },
  ] },
  { id: 'sales', label: 'Ventes par client', category: 'Commercial', columns: [
    { key: 'client', label: 'Client' }, { key: 'orders', label: 'Commandes' }, { key: 'amount', label: 'Montant', type: 'money' },
  ] },
  { id: 'production', label: 'Production par culture', category: 'Production', columns: [
    { key: 'crop', label: 'Culture' }, { key: 'expected_kg', label: 'Prévu (kg)' }, { key: 'actual_kg', label: 'Réel (kg)' },
  ] },
];

export function reportResult(id: string) {
  const report = (reportsCatalog.find((r) => r.id === id) ?? reportsCatalog[0])!;
  if (report.id === 'finance_journal') {
    const rows = [
      { date: '2026-11-26', reference: 'ECR-0002', label: 'Vente tomate', debit: 180_000_00, credit: 0 },
      { date: '2026-11-27', reference: 'ECR-0003', label: 'Achat carburant', debit: 0, credit: 65_000_00 },
      { date: '2026-11-28', reference: 'ECR-0004', label: 'Vente détail', debit: 25_000_00, credit: 0 },
      { date: '2026-11-29', reference: 'ECR-0005', label: 'Frais divers', debit: 0, credit: 20_000_00 },
    ];
    return { report, total: rows.length, totals: { debit: 205_000_00, credit: 85_000_00 }, rows };
  }
  if (report.id === 'farmers') {
    const rows = farmers.map((f) => ({ reference: f.reference, name: `${f.first_name} ${f.last_name}`, wilaya: f.wilaya, status: f.status }));
    return { report, total: rows.length, totals: {}, rows };
  }
  if (report.id === 'sales') {
    const rows = [
      { client: 'Marché de gros Semmar', orders: 1, amount: 1_140_000_00 },
      { client: 'Conserverie Soummam', orders: 1, amount: 2_600_000_00 },
      { client: 'Supérette El Djenina', orders: 1, amount: 320_000_00 },
    ];
    return { report, total: rows.length, totals: { amount: 4_060_000_00 }, rows };
  }
  const rows = crops.map((c) => ({ crop: c.crop_type, expected_kg: c.expected_yield_kg, actual_kg: c.actual_yield_kg }));
  return { report, total: rows.length, totals: {}, rows };
}

// Misc ----------------------------------------------------------------------

export const settings = {
  name: 'AGRO ERP — Société agricole de démonstration',
  address: 'Zone industrielle, Oued Smar, Alger',
  phone: '021 00 00 00',
  email: 'contact@agro.demo',
  tax_id: '000016001234567',
  default_tax_rate: 0.19,
};

export const auditLog: Row[] = [
  { id: 1, created_at: '2026-11-29T09:12:04', actor_name: 'Yacine Benali', action: 'login', module: 'auth', summary: 'Connexion réussie' },
  { id: 2, created_at: '2026-11-29T09:15:22', actor_name: 'Sofiane Belkacem', action: 'create', module: 'finance_invoices', summary: 'Facture FAC-0003 créée' },
  { id: 3, created_at: '2026-11-28T16:40:10', actor_name: 'Nadia Cherif', action: 'update', module: 'clients', summary: 'Client CLI-0004 mis à jour' },
  { id: 4, created_at: '2026-11-28T14:02:51', actor_name: 'Karim Messaoudi', action: 'create', module: 'visits', summary: 'Visite VIS-0002 planifiée' },
  { id: 5, created_at: '2026-11-27T11:30:00', actor_name: 'Lamia Zeroual', action: 'post', module: 'finance_cash', summary: 'Encaissement caisse principale' },
];

export const notifications: Row[] = [
  { id: 1, title: 'Facture en retard', body: 'La facture FAC-0003 est échue depuis 2 jours.', link: '/finance/invoices', is_read: 0, created_at: '2026-11-29T08:00:00' },
  { id: 2, title: 'Projet en retard', body: 'Le projet « Plantation oliveraie Amizour » dépasse son échéance.', link: '/projects', is_read: 0, created_at: '2026-11-28T18:00:00' },
  { id: 3, title: 'Règlement à approuver', body: 'Le règlement REG-0002 est en attente d’approbation.', link: '/finance/settlements', is_read: 1, created_at: '2026-11-27T10:00:00' },
];

// Portals -------------------------------------------------------------------

export const farmerPortal = {
  overview: {
    kpis: { contracts_active: 1, projects: 1, visits_upcoming: 1, expected_production_kg: 48000 },
    balances: { pending_settlement_minor: 938_400_00, paid_total_minor: 3_201_600_00 },
  },
  farms: farms.filter((f) => f.farmer_id === 1),
  contracts: contracts.filter((c) => c.farmer_id === 1),
  projects: projects.filter((p) => p.farmer_id === 1),
  visits: visits.filter((v) => v.farmer_id === 1),
  production: crops.filter((c) => c.farmer_id === 1),
  offers: offers.filter((o) => o.farmer_id === 1),
  settlements: settlements.filter((s) => s.farmer_id === 1),
};

export const clientPortal = {
  overview: {
    kpis: { orders: 2, demands: 1, invoices_unpaid: 2 },
    balances: { outstanding_minor: 1_920_000_00 },
  },
  catalog: catalog.filter((c) => c.is_published === 1),
  orders: orders.filter((o) => o.client_id === 2),
  demands: demands.filter((d) => d.client_id === 2),
  invoices: invoices.filter((i) => i.counterparty === 'Marché de gros Semmar'),
};

// ---------------------------------------------------------------------------
// Demo users (one-click login) + their effective permission keys
// ---------------------------------------------------------------------------

function templateKeys(id: string): string[] {
  const tpl = getTemplate(id);
  return tpl ? tpl.grants.map((g) => g.key) : [];
}

/** Broad "general worker": union of several operational templates. */
function generalWorkerKeys(): string[] {
  const ids = ['receptionniste', 'commercial', 'ingenieur', 'technicien', 'chef_projet', 'magasinier', 'logisticien', 'comptable'];
  const set = new Set<string>();
  for (const id of ids) for (const k of templateKeys(id)) set.add(k);
  return [...set];
}

export interface DemoAccount {
  label: string;
  email: string;
  password: string;
  type: string;
  user: SessionUser;
  /** Employee whose permission page this worker is linked to (for editor demo). */
  templateId?: string | null;
}

const base = (over: Partial<SessionUser>): SessionUser => ({
  id: 0,
  email: '',
  accountType: 'WORKER',
  fullName: '',
  locale: 'fr',
  theme: 'light',
  employeeId: null,
  farmerId: null,
  clientId: null,
  departmentId: null,
  templateId: null,
  isActive: true,
  permissions: [],
  ...over,
});

export const demoAccounts: DemoAccount[] = [
  {
    label: 'Administrateur', email: 'admin@agro.demo', password: 'DemoAdmin2026!', type: 'ADMIN',
    user: base({ id: 1, email: 'admin@agro.demo', accountType: 'ADMIN', fullName: 'Yacine Benali', employeeId: 1, departmentId: 1, permissions: ['*'] }),
  },
  {
    label: 'Employé (général)', email: 'worker@agro.demo', password: 'DemoWorker2026!', type: 'WORKER', templateId: 'commercial',
    user: base({ id: 2, email: 'worker@agro.demo', fullName: 'Amel Haddad', employeeId: 2, departmentId: 1, templateId: 'commercial', permissions: generalWorkerKeys() }),
  },
  {
    label: 'Comptable', email: 'comptable@agro.demo', password: 'DemoComptable2026!', type: 'WORKER', templateId: 'comptable',
    user: base({ id: 5, email: 'comptable@agro.demo', fullName: 'Sofiane Belkacem', employeeId: 5, departmentId: 4, templateId: 'comptable', permissions: [...templateKeys('comptable'), 'employees.salary.view'] }),
  },
  {
    label: 'Ingénieur agronome', email: 'ingenieur@agro.demo', password: 'DemoIngenieur2026!', type: 'WORKER', templateId: 'ingenieur',
    user: base({ id: 3, email: 'ingenieur@agro.demo', fullName: 'Karim Messaoudi', employeeId: 3, departmentId: 2, templateId: 'ingenieur', permissions: templateKeys('ingenieur') }),
  },
  {
    label: 'Caissier', email: 'caissier@agro.demo', password: 'DemoCaisse2026!', type: 'WORKER', templateId: 'caissier',
    user: base({ id: 6, email: 'caissier@agro.demo', fullName: 'Lamia Zeroual', employeeId: 6, departmentId: 4, templateId: 'caissier', permissions: templateKeys('caissier') }),
  },
  {
    label: 'Agriculteur', email: 'agriculteur@agro.demo', password: 'DemoAgriculteur2026!', type: 'FARMER',
    user: base({ id: 20, email: 'agriculteur@agro.demo', accountType: 'FARMER', fullName: 'Mohamed Saïdi', farmerId: 1 }),
  },
  {
    label: 'Client', email: 'client@agro.demo', password: 'DemoClient2026!', type: 'CLIENT',
    user: base({ id: 30, email: 'client@agro.demo', accountType: 'CLIENT', fullName: 'Marché de gros Semmar', clientId: 2 }),
  },
];

/** Public list (no SessionUser) used by the login screen. */
export const demoAccountList = demoAccounts.map((a) => ({ label: a.label, email: a.email, password: a.password, type: a.type }));

/** Employee → assigned template, for the permission-editor demo. */
export const employeeTemplate: Record<number, string | null> = {
  1: null, // DG = admin elsewhere
  2: 'receptionniste',
  3: 'ingenieur',
  4: 'commercial',
  5: 'comptable',
  6: 'caissier',
  7: 'logisticien',
  8: 'magasinier',
};

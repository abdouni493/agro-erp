import type { ReactNode } from 'react';
import { StatusBadge, Money } from '../../components/ui';
import type { LookupData } from '../../api/hooks';

export interface ColumnHelpers {
  locale: 'fr' | 'ar';
  empName: (id: unknown) => string;
  deptName: (id: unknown) => string;
}
export interface ColumnDef {
  key: string;
  labelFr: string;
  labelAr: string;
  align?: 'start' | 'end' | 'center';
  render?: (row: Record<string, unknown>, h: ColumnHelpers) => ReactNode;
}
export interface FieldDef {
  name: string;
  labelFr: string;
  labelAr: string;
  type: 'text' | 'number' | 'money' | 'textarea' | 'date' | 'select' | 'lookup';
  lookup?: keyof LookupData;
  options?: { value: string; labelFr: string; labelAr: string }[];
  required?: boolean;
  colSpan?: 1 | 2;
}
export interface ResourceConfig {
  module: string;
  labelFr: string;
  labelAr: string;
  detail?: 'farmers'; // which modules have a custom detail page
  statusOptions?: string[];
  columns: ColumnDef[];
  fields: FieldDef[];
}

const name = (frKey = 'name'): ColumnDef => ({ key: frKey, labelFr: 'Nom', labelAr: 'الاسم' });
const ref: ColumnDef = { key: 'reference', labelFr: 'Référence', labelAr: 'المرجع' };
const status: ColumnDef = { key: 'status', labelFr: 'Statut', labelAr: 'الحالة', render: (r) => <StatusBadge status={r.status as string} /> };
const moneyCol = (key: string, fr: string, ar: string): ColumnDef => ({ key, labelFr: fr, labelAr: ar, align: 'end', render: (r) => <Money minor={Number(r[key] ?? 0)} /> });
const bilingual = (key: string): ColumnDef => ({ key, labelFr: 'Nom', labelAr: 'الاسم', render: (r, h) => String((h.locale === 'ar' ? r[`${key}_ar`] : r[`${key}_fr`]) ?? r[`${key}_fr`] ?? '') });

const PRIORITY = [
  { value: 'basse', labelFr: 'Basse', labelAr: 'منخفضة' },
  { value: 'normale', labelFr: 'Normale', labelAr: 'عادية' },
  { value: 'haute', labelFr: 'Haute', labelAr: 'عالية' },
  { value: 'urgente', labelFr: 'Urgente', labelAr: 'عاجلة' },
];

export const RESOURCES: Record<string, ResourceConfig> = {
  farmers: {
    module: 'farmers',
    labelFr: 'Agriculteurs',
    labelAr: 'الفلاحون',
    detail: 'farmers',
    statusOptions: ['prospect', 'inscription', 'etude', 'actif', 'suspendu', 'inactif'],
    columns: [
      ref,
      { key: 'name', labelFr: 'Nom', labelAr: 'الاسم', render: (r) => `${r.first_name ?? ''} ${r.last_name ?? ''}`.trim() },
      { key: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية' },
      { key: 'main_activity', labelFr: 'Activité', labelAr: 'النشاط' },
      { key: 'responsible_id', labelFr: 'Responsable', labelAr: 'المسؤول', render: (r, h) => h.empName(r.responsible_id) },
      status,
    ],
    fields: [
      { name: 'first_name', labelFr: 'Prénom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'last_name', labelFr: 'Nom', labelAr: 'اللقب', type: 'text', required: true },
      { name: 'phone', labelFr: 'Téléphone', labelAr: 'الهاتف', type: 'text' },
      { name: 'email', labelFr: 'E-mail', labelAr: 'البريد', type: 'text' },
      { name: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية', type: 'lookup', lookup: 'wilayas' },
      { name: 'commune', labelFr: 'Commune', labelAr: 'البلدية', type: 'text' },
      { name: 'main_activity', labelFr: 'Activité principale', labelAr: 'النشاط الرئيسي', type: 'text' },
      { name: 'experience_years', labelFr: "Années d'expérience", labelAr: 'سنوات الخبرة', type: 'number' },
      { name: 'department_id', labelFr: 'Département', labelAr: 'القسم', type: 'lookup', lookup: 'departments' },
      { name: 'responsible_id', labelFr: 'Responsable', labelAr: 'المسؤول', type: 'lookup', lookup: 'employees' },
      { name: 'priority', labelFr: 'Priorité', labelAr: 'الأولوية', type: 'select', options: PRIORITY },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['prospect', 'inscription', 'etude', 'actif', 'suspendu', 'inactif'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
      { name: 'notes', labelFr: 'Notes', labelAr: 'ملاحظات', type: 'textarea', colSpan: 2 },
    ],
  },
  farms: {
    module: 'farms',
    labelFr: 'Exploitations agricoles',
    labelAr: 'المستثمرات الفلاحية',
    columns: [ref, name(), { key: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية' }, { key: 'total_area_m2', labelFr: 'Surface (m²)', labelAr: 'المساحة', align: 'end', render: (r) => <span className="tnum">{Number(r.total_area_m2 ?? 0).toLocaleString()}</span> }, { key: 'water_source', labelFr: 'Eau', labelAr: 'الماء' }],
    fields: [
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number', required: true },
      { name: 'name', labelFr: 'Nom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية', type: 'lookup', lookup: 'wilayas' },
      { name: 'commune', labelFr: 'Commune', labelAr: 'البلدية', type: 'text' },
      { name: 'total_area_m2', labelFr: 'Surface totale (m²)', labelAr: 'المساحة الكلية', type: 'number' },
      { name: 'cultivated_area_m2', labelFr: 'Surface cultivée (m²)', labelAr: 'المساحة المزروعة', type: 'number' },
      { name: 'water_source', labelFr: "Source d'eau", labelAr: 'مصدر الماء', type: 'text' },
      { name: 'irrigation', labelFr: 'Irrigation', labelAr: 'الري', type: 'text' },
      { name: 'notes', labelFr: 'Notes', labelAr: 'ملاحظات', type: 'textarea', colSpan: 2 },
    ],
  },
  clients: {
    module: 'clients',
    labelFr: 'Clients',
    labelAr: 'العملاء',
    statusOptions: ['prospect', 'actif', 'suspendu', 'inactif'],
    columns: [ref, name(), { key: 'client_type', labelFr: 'Type', labelAr: 'النوع' }, { key: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية' }, { key: 'commercial_id', labelFr: 'Commercial', labelAr: 'التجاري', render: (r, h) => h.empName(r.commercial_id) }, status],
    fields: [
      { name: 'name', labelFr: 'Nom / Raison sociale', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'client_type', labelFr: 'Type', labelAr: 'النوع', type: 'select', options: ['particulier', 'grossiste', 'détaillant', 'supermarché', 'restaurant', 'usine', 'distributeur'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
      { name: 'contact_person', labelFr: 'Contact', labelAr: 'جهة الاتصال', type: 'text' },
      { name: 'phone', labelFr: 'Téléphone', labelAr: 'الهاتف', type: 'text' },
      { name: 'email', labelFr: 'E-mail', labelAr: 'البريد', type: 'text' },
      { name: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية', type: 'lookup', lookup: 'wilayas' },
      { name: 'activity', labelFr: 'Activité', labelAr: 'النشاط', type: 'text' },
      { name: 'commercial_id', labelFr: 'Commercial', labelAr: 'التجاري', type: 'lookup', lookup: 'employees' },
      { name: 'credit_limit_minor', labelFr: 'Limite de crédit', labelAr: 'حد الائتمان', type: 'money' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['prospect', 'actif', 'suspendu', 'inactif'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
      { name: 'notes', labelFr: 'Notes', labelAr: 'ملاحظات', type: 'textarea', colSpan: 2 },
    ],
  },
  suppliers: {
    module: 'suppliers',
    labelFr: 'Fournisseurs',
    labelAr: 'الموردون',
    columns: [ref, name(), { key: 'category', labelFr: 'Catégorie', labelAr: 'الفئة' }, { key: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية' }, { key: 'rating', labelFr: 'Note', labelAr: 'التقييم', align: 'center' }, status],
    fields: [
      { name: 'name', labelFr: 'Nom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'category', labelFr: 'Catégorie', labelAr: 'الفئة', type: 'text' },
      { name: 'contact_person', labelFr: 'Contact', labelAr: 'جهة الاتصال', type: 'text' },
      { name: 'phone', labelFr: 'Téléphone', labelAr: 'الهاتف', type: 'text' },
      { name: 'email', labelFr: 'E-mail', labelAr: 'البريد', type: 'text' },
      { name: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية', type: 'lookup', lookup: 'wilayas' },
      { name: 'payment_terms', labelFr: 'Conditions de paiement', labelAr: 'شروط الدفع', type: 'text' },
      { name: 'rating', labelFr: 'Note (1-5)', labelAr: 'التقييم', type: 'number' },
    ],
  },
  partners: {
    module: 'partners',
    labelFr: 'Partenaires',
    labelAr: 'الشركاء',
    columns: [ref, name(), { key: 'category', labelFr: 'Catégorie', labelAr: 'الفئة' }, { key: 'coverage', labelFr: 'Couverture', labelAr: 'التغطية' }, status],
    fields: [
      { name: 'name', labelFr: 'Nom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'category', labelFr: 'Catégorie', labelAr: 'الفئة', type: 'text' },
      { name: 'specialties', labelFr: 'Spécialités', labelAr: 'التخصصات', type: 'text' },
      { name: 'contact_person', labelFr: 'Contact', labelAr: 'جهة الاتصال', type: 'text' },
      { name: 'phone', labelFr: 'Téléphone', labelAr: 'الهاتف', type: 'text' },
      { name: 'coverage', labelFr: 'Couverture', labelAr: 'التغطية', type: 'text' },
    ],
  },
  departments: {
    module: 'departments',
    labelFr: 'Départements',
    labelAr: 'الأقسام',
    columns: [{ key: 'code', labelFr: 'Code', labelAr: 'الرمز' }, bilingual('name'), { key: 'manager_id', labelFr: 'Responsable', labelAr: 'المسؤول', render: (r, h) => h.empName(r.manager_id) }, moneyCol('budget_minor', 'Budget', 'الميزانية')],
    fields: [
      { name: 'code', labelFr: 'Code', labelAr: 'الرمز', type: 'text', required: true },
      { name: 'name_fr', labelFr: 'Nom (FR)', labelAr: 'الاسم (فرنسية)', type: 'text', required: true },
      { name: 'name_ar', labelFr: 'Nom (AR)', labelAr: 'الاسم (عربية)', type: 'text', required: true },
      { name: 'manager_id', labelFr: 'Responsable', labelAr: 'المسؤول', type: 'lookup', lookup: 'employees' },
      { name: 'budget_minor', labelFr: 'Budget', labelAr: 'الميزانية', type: 'money' },
      { name: 'description', labelFr: 'Description', labelAr: 'الوصف', type: 'textarea', colSpan: 2 },
    ],
  },
  requests: {
    module: 'requests',
    labelFr: 'Demandes',
    labelAr: 'الطلبات',
    statusOptions: ['nouvelle', 'affectee', 'traitement', 'acceptee', 'refusee', 'resolue'],
    columns: [ref, { key: 'subject', labelFr: 'Objet', labelAr: 'الموضوع' }, { key: 'request_type', labelFr: 'Type', labelAr: 'النوع' }, { key: 'assigned_id', labelFr: 'Assigné', labelAr: 'المكلف', render: (r, h) => h.empName(r.assigned_id) }, status],
    fields: [
      { name: 'subject', labelFr: 'Objet', labelAr: 'الموضوع', type: 'text', required: true },
      { name: 'request_type', labelFr: 'Type', labelAr: 'النوع', type: 'text' },
      { name: 'description', labelFr: 'Description', labelAr: 'الوصف', type: 'textarea', colSpan: 2 },
      { name: 'priority', labelFr: 'Priorité', labelAr: 'الأولوية', type: 'select', options: PRIORITY },
      { name: 'department_id', labelFr: 'Département', labelAr: 'القسم', type: 'lookup', lookup: 'departments' },
      { name: 'assigned_id', labelFr: 'Assigné à', labelAr: 'مسند إلى', type: 'lookup', lookup: 'employees' },
      { name: 'due_at', labelFr: 'Échéance', labelAr: 'الأجل', type: 'date' },
    ],
  },
  visits: {
    module: 'visits',
    labelFr: 'Visites sur terrain',
    labelAr: 'الزيارات الميدانية',
    columns: [ref, { key: 'purpose', labelFr: 'Objet', labelAr: 'الهدف' }, { key: 'specialist_id', labelFr: 'Spécialiste', labelAr: 'المختص', render: (r, h) => h.empName(r.specialist_id) }, { key: 'scheduled_at', labelFr: 'Date', labelAr: 'التاريخ' }, status],
    fields: [
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number' },
      { name: 'farm_id', labelFr: 'Exploitation (ID)', labelAr: 'المستثمرة', type: 'number' },
      { name: 'specialist_id', labelFr: 'Spécialiste', labelAr: 'المختص', type: 'lookup', lookup: 'employees' },
      { name: 'department_id', labelFr: 'Département', labelAr: 'القسم', type: 'lookup', lookup: 'departments' },
      { name: 'purpose', labelFr: 'Objet', labelAr: 'الهدف', type: 'text', colSpan: 2 },
      { name: 'scheduled_at', labelFr: 'Date planifiée', labelAr: 'التاريخ المبرمج', type: 'date' },
      { name: 'recommendations', labelFr: 'Recommandations', labelAr: 'التوصيات', type: 'textarea', colSpan: 2 },
    ],
  },
  studies: {
    module: 'studies',
    labelFr: 'Études techniques',
    labelAr: 'الدراسات التقنية',
    columns: [ref, { key: 'title', labelFr: 'Titre', labelAr: 'العنوان' }, { key: 'specialist_id', labelFr: 'Spécialiste', labelAr: 'المختص', render: (r, h) => h.empName(r.specialist_id) }, moneyCol('estimated_cost_minor', 'Coût estimé', 'التكلفة'), status],
    fields: [
      { name: 'title', labelFr: 'Titre', labelAr: 'العنوان', type: 'text', required: true, colSpan: 2 },
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number' },
      { name: 'specialist_id', labelFr: 'Spécialiste', labelAr: 'المختص', type: 'lookup', lookup: 'employees' },
      { name: 'summary', labelFr: 'Résumé', labelAr: 'الملخص', type: 'textarea', colSpan: 2 },
      { name: 'estimated_cost_minor', labelFr: 'Coût estimé', labelAr: 'التكلفة المقدرة', type: 'money' },
    ],
  },
  contracts: {
    module: 'contracts',
    labelFr: 'Contrats',
    labelAr: 'العقود',
    statusOptions: ['brouillon', 'en_validation', 'approuve', 'attente_signature', 'signe', 'actif', 'termine'],
    columns: [ref, { key: 'title', labelFr: 'Titre', labelAr: 'العنوان' }, { key: 'contract_type', labelFr: 'Type', labelAr: 'النوع' }, moneyCol('value_minor', 'Valeur', 'القيمة'), status],
    fields: [
      { name: 'title', labelFr: 'Titre', labelAr: 'العنوان', type: 'text', required: true, colSpan: 2 },
      { name: 'contract_type', labelFr: 'Type', labelAr: 'النوع', type: 'select', options: ['accompagnement', 'commercialisation', 'prestation', 'commission', 'fourniture', 'maintenance', 'transport'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number' },
      { name: 'responsible_id', labelFr: 'Responsable', labelAr: 'المسؤول', type: 'lookup', lookup: 'employees' },
      { name: 'start_date', labelFr: 'Début', labelAr: 'البداية', type: 'date' },
      { name: 'end_date', labelFr: 'Fin', labelAr: 'النهاية', type: 'date' },
      { name: 'value_minor', labelFr: 'Valeur', labelAr: 'القيمة', type: 'money' },
    ],
  },
  projects: {
    module: 'projects',
    labelFr: 'Projets',
    labelAr: 'المشاريع',
    statusOptions: ['planifie', 'en_cours', 'en_retard', 'suspendu', 'termine'],
    columns: [ref, { key: 'title', labelFr: 'Projet', labelAr: 'المشروع' }, { key: 'manager_id', labelFr: 'Chef', labelAr: 'المسؤول', render: (r, h) => h.empName(r.manager_id) }, { key: 'progress', labelFr: 'Avancement', labelAr: 'التقدم', align: 'center', render: (r) => <ProgressBar value={Number(r.progress ?? 0)} /> }, moneyCol('planned_budget_minor', 'Budget', 'الميزانية'), status],
    fields: [
      { name: 'title', labelFr: 'Titre', labelAr: 'العنوان', type: 'text', required: true, colSpan: 2 },
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number' },
      { name: 'department_id', labelFr: 'Département', labelAr: 'القسم', type: 'lookup', lookup: 'departments' },
      { name: 'manager_id', labelFr: 'Chef de projet', labelAr: 'رئيس المشروع', type: 'lookup', lookup: 'employees' },
      { name: 'start_date', labelFr: 'Début', labelAr: 'البداية', type: 'date' },
      { name: 'planned_end', labelFr: 'Échéance', labelAr: 'الأجل', type: 'date' },
      { name: 'planned_budget_minor', labelFr: 'Budget prévu', labelAr: 'الميزانية المتوقعة', type: 'money' },
      { name: 'priority', labelFr: 'Priorité', labelAr: 'الأولوية', type: 'select', options: PRIORITY },
    ],
  },
  tasks: {
    module: 'tasks',
    labelFr: 'Tâches',
    labelAr: 'المهام',
    statusOptions: ['a_faire', 'en_cours', 'en_attente', 'bloquee', 'terminee'],
    columns: [ref, { key: 'title', labelFr: 'Tâche', labelAr: 'المهمة' }, { key: 'assignee_id', labelFr: 'Assigné', labelAr: 'المكلف', render: (r, h) => h.empName(r.assignee_id) }, { key: 'due_date', labelFr: 'Échéance', labelAr: 'الأجل' }, status],
    fields: [
      { name: 'title', labelFr: 'Titre', labelAr: 'العنوان', type: 'text', required: true, colSpan: 2 },
      { name: 'project_id', labelFr: 'Projet (ID)', labelAr: 'المشروع', type: 'number' },
      { name: 'assignee_id', labelFr: 'Assigné à', labelAr: 'مسند إلى', type: 'lookup', lookup: 'employees' },
      { name: 'priority', labelFr: 'Priorité', labelAr: 'الأولوية', type: 'select', options: PRIORITY },
      { name: 'due_date', labelFr: 'Échéance', labelAr: 'الأجل', type: 'date' },
      { name: 'description', labelFr: 'Description', labelAr: 'الوصف', type: 'textarea', colSpan: 2 },
    ],
  },
  interventions: {
    module: 'interventions',
    labelFr: 'Interventions',
    labelAr: 'التدخلات',
    columns: [ref, { key: 'subject', labelFr: 'Objet', labelAr: 'الموضوع' }, { key: 'technician_id', labelFr: 'Technicien', labelAr: 'التقني', render: (r, h) => h.empName(r.technician_id) }, moneyCol('cost_minor', 'Coût', 'التكلفة'), status],
    fields: [
      { name: 'subject', labelFr: 'Objet', labelAr: 'الموضوع', type: 'text', required: true, colSpan: 2 },
      { name: 'technician_id', labelFr: 'Technicien', labelAr: 'التقني', type: 'lookup', lookup: 'employees' },
      { name: 'urgency', labelFr: 'Urgence', labelAr: 'الاستعجال', type: 'select', options: PRIORITY },
      { name: 'diagnosis', labelFr: 'Diagnostic', labelAr: 'التشخيص', type: 'textarea', colSpan: 2 },
      { name: 'cost_minor', labelFr: 'Coût', labelAr: 'التكلفة', type: 'money' },
    ],
  },
  parcels: {
    module: 'parcels',
    labelFr: 'Parcelles',
    labelAr: 'القطع الأرضية',
    columns: [{ key: 'code', labelFr: 'Code', labelAr: 'الرمز' }, { key: 'current_crop', labelFr: 'Culture', labelAr: 'المحصول' }, { key: 'soil_type', labelFr: 'Sol', labelAr: 'التربة' }, { key: 'area_m2', labelFr: 'Surface (m²)', labelAr: 'المساحة', align: 'end', render: (r) => <span className="tnum">{Number(r.area_m2 ?? 0).toLocaleString()}</span> }],
    fields: [
      { name: 'code', labelFr: 'Code', labelAr: 'الرمز', type: 'text', required: true },
      { name: 'farm_id', labelFr: 'Exploitation (ID)', labelAr: 'المستثمرة', type: 'number', required: true },
      { name: 'area_m2', labelFr: 'Surface (m²)', labelAr: 'المساحة', type: 'number' },
      { name: 'soil_type', labelFr: 'Type de sol', labelAr: 'نوع التربة', type: 'text' },
      { name: 'current_crop', labelFr: 'Culture actuelle', labelAr: 'المحصول الحالي', type: 'text' },
      { name: 'irrigation_method', labelFr: "Méthode d'irrigation", labelAr: 'طريقة الري', type: 'text' },
    ],
  },
  crops: {
    module: 'crops',
    labelFr: 'Cultures et cycles',
    labelAr: 'المحاصيل والدورات',
    columns: [ref, { key: 'crop_type', labelFr: 'Culture', labelAr: 'المحصول' }, { key: 'variety', labelFr: 'Variété', labelAr: 'الصنف' }, { key: 'expected_yield_kg', labelFr: 'Rendement (kg)', labelAr: 'المردود', align: 'end', render: (r) => <span className="tnum">{Number(r.expected_yield_kg ?? 0).toLocaleString()}</span> }, status],
    fields: [
      { name: 'crop_type', labelFr: 'Culture', labelAr: 'المحصول', type: 'text', required: true },
      { name: 'variety', labelFr: 'Variété', labelAr: 'الصنف', type: 'text' },
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number' },
      { name: 'farm_id', labelFr: 'Exploitation (ID)', labelAr: 'المستثمرة', type: 'number' },
      { name: 'planted_at', labelFr: 'Plantation', labelAr: 'الزراعة', type: 'date' },
      { name: 'expected_harvest', labelFr: 'Récolte prévue', labelAr: 'الحصاد المتوقع', type: 'date' },
      { name: 'expected_yield_kg', labelFr: 'Rendement attendu (kg)', labelAr: 'المردود المتوقع', type: 'number' },
    ],
  },
  harvests: {
    module: 'harvests',
    labelFr: 'Récoltes et qualité',
    labelAr: 'الحصاد والجودة',
    columns: [ref, { key: 'quantity_kg', labelFr: 'Quantité (kg)', labelAr: 'الكمية', align: 'end', render: (r) => <span className="tnum">{Number(r.quantity_kg ?? 0).toLocaleString()}</span> }, { key: 'quality_grade', labelFr: 'Qualité', labelAr: 'الجودة', align: 'center' }, { key: 'batch_ref', labelFr: 'Lot', labelAr: 'الدفعة' }, status],
    fields: [
      { name: 'cycle_id', labelFr: 'Cycle (ID)', labelAr: 'الدورة', type: 'number' },
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number' },
      { name: 'harvested_at', labelFr: 'Date de récolte', labelAr: 'تاريخ الحصاد', type: 'date' },
      { name: 'quantity_kg', labelFr: 'Quantité (kg)', labelAr: 'الكمية', type: 'number' },
      { name: 'quality_grade', labelFr: 'Qualité (A/B/C)', labelAr: 'الجودة', type: 'text' },
      { name: 'batch_ref', labelFr: 'Référence lot', labelAr: 'مرجع الدفعة', type: 'text' },
    ],
  },
  catalog: {
    module: 'catalog',
    labelFr: 'Catalogue',
    labelAr: 'الكتالوج',
    columns: [ref, bilingual('name'), { key: 'kind', labelFr: 'Type', labelAr: 'النوع' }, { key: 'unit', labelFr: 'Unité', labelAr: 'الوحدة' }, moneyCol('selling_price_minor', 'Prix de vente', 'سعر البيع'), { key: 'is_published', labelFr: 'Publié', labelAr: 'منشور', align: 'center', render: (r) => (r.is_published ? '✓' : '—') }],
    fields: [
      { name: 'name_fr', labelFr: 'Nom (FR)', labelAr: 'الاسم (فرنسية)', type: 'text', required: true },
      { name: 'name_ar', labelFr: 'Nom (AR)', labelAr: 'الاسم (عربية)', type: 'text', required: true },
      { name: 'kind', labelFr: 'Type', labelAr: 'النوع', type: 'select', options: [{ value: 'product', labelFr: 'Produit', labelAr: 'منتج' }, { value: 'service', labelFr: 'Service', labelAr: 'خدمة' }] },
      { name: 'unit', labelFr: 'Unité', labelAr: 'الوحدة', type: 'text' },
      { name: 'purchase_price_minor', labelFr: "Prix d'achat", labelAr: 'سعر الشراء', type: 'money' },
      { name: 'selling_price_minor', labelFr: 'Prix de vente', labelAr: 'سعر البيع', type: 'money' },
      { name: 'is_published', labelFr: 'Publié (1/0)', labelAr: 'منشور', type: 'number' },
    ],
  },
  offers: {
    module: 'offers',
    labelFr: 'Offres des agriculteurs',
    labelAr: 'عروض الفلاحين',
    columns: [ref, { key: 'label', labelFr: 'Produit', labelAr: 'المنتج' }, { key: 'quantity', labelFr: 'Quantité', labelAr: 'الكمية', align: 'end' }, moneyCol('proposed_price_minor', 'Prix proposé', 'السعر المقترح'), { key: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية' }, status],
    fields: [
      { name: 'farmer_id', labelFr: 'Agriculteur (ID)', labelAr: 'الفلاح', type: 'number', required: true },
      { name: 'label', labelFr: 'Produit', labelAr: 'المنتج', type: 'text', required: true },
      { name: 'quantity', labelFr: 'Quantité', labelAr: 'الكمية', type: 'number' },
      { name: 'unit', labelFr: 'Unité', labelAr: 'الوحدة', type: 'text' },
      { name: 'proposed_price_minor', labelFr: 'Prix proposé', labelAr: 'السعر المقترح', type: 'money' },
      { name: 'wilaya', labelFr: 'Wilaya', labelAr: 'الولاية', type: 'lookup', lookup: 'wilayas' },
    ],
  },
  demands: {
    module: 'demands',
    labelFr: 'Demandes des clients',
    labelAr: 'طلبات العملاء',
    columns: [ref, { key: 'label', labelFr: 'Produit', labelAr: 'المنتج' }, { key: 'quantity', labelFr: 'Quantité', labelAr: 'الكمية', align: 'end' }, moneyCol('target_price_minor', 'Prix cible', 'السعر المستهدف'), status],
    fields: [
      { name: 'client_id', labelFr: 'Client (ID)', labelAr: 'العميل', type: 'number', required: true },
      { name: 'label', labelFr: 'Produit', labelAr: 'المنتج', type: 'text', required: true },
      { name: 'quantity', labelFr: 'Quantité', labelAr: 'الكمية', type: 'number' },
      { name: 'target_price_minor', labelFr: 'Prix cible', labelAr: 'السعر المستهدف', type: 'money' },
      { name: 'urgency', labelFr: 'Urgence', labelAr: 'الاستعجال', type: 'select', options: PRIORITY },
    ],
  },
  inventory: {
    module: 'inventory',
    labelFr: 'Articles et mouvements',
    labelAr: 'المواد والحركات',
    columns: [{ key: 'sku', labelFr: 'SKU', labelAr: 'الرمز' }, bilingual('name'), { key: 'category', labelFr: 'Catégorie', labelAr: 'الفئة' }, { key: 'min_stock', labelFr: 'Stock min', labelAr: 'الحد الأدنى', align: 'end' }, moneyCol('purchase_price_minor', "Prix d'achat", 'سعر الشراء')],
    fields: [
      { name: 'sku', labelFr: 'SKU', labelAr: 'الرمز', type: 'text', required: true },
      { name: 'name_fr', labelFr: 'Nom (FR)', labelAr: 'الاسم (فرنسية)', type: 'text', required: true },
      { name: 'name_ar', labelFr: 'Nom (AR)', labelAr: 'الاسم (عربية)', type: 'text', required: true },
      { name: 'unit', labelFr: 'Unité', labelAr: 'الوحدة', type: 'text' },
      { name: 'category', labelFr: 'Catégorie', labelAr: 'الفئة', type: 'text' },
      { name: 'min_stock', labelFr: 'Stock minimum', labelAr: 'الحد الأدنى', type: 'number' },
      { name: 'purchase_price_minor', labelFr: "Prix d'achat", labelAr: 'سعر الشراء', type: 'money' },
      { name: 'selling_price_minor', labelFr: 'Prix de vente', labelAr: 'سعر البيع', type: 'money' },
    ],
  },
  warehouses: {
    module: 'warehouses',
    labelFr: 'Entrepôts',
    labelAr: 'المستودعات',
    columns: [{ key: 'code', labelFr: 'Code', labelAr: 'الرمز' }, name(), { key: 'location', labelFr: 'Emplacement', labelAr: 'الموقع' }],
    fields: [
      { name: 'code', labelFr: 'Code', labelAr: 'الرمز', type: 'text', required: true },
      { name: 'name', labelFr: 'Nom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'location', labelFr: 'Emplacement', labelAr: 'الموقع', type: 'text' },
    ],
  },
  equipment: {
    module: 'equipment',
    labelFr: 'Matériel et équipements',
    labelAr: 'المعدات والتجهيزات',
    columns: [ref, name(), { key: 'category', labelFr: 'Catégorie', labelAr: 'الفئة' }, { key: 'availability', labelFr: 'Disponibilité', labelAr: 'التوفر', render: (r) => <StatusBadge status={r.availability as string} /> }, moneyCol('acquisition_cost_minor', 'Coût', 'التكلفة')],
    fields: [
      { name: 'name', labelFr: 'Nom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'category', labelFr: 'Catégorie', labelAr: 'الفئة', type: 'text' },
      { name: 'serial', labelFr: 'N° de série', labelAr: 'الرقم التسلسلي', type: 'text' },
      { name: 'acquisition_cost_minor', labelFr: "Coût d'acquisition", labelAr: 'تكلفة الاقتناء', type: 'money' },
      { name: 'condition', labelFr: 'État', labelAr: 'الحالة', type: 'text' },
      { name: 'availability', labelFr: 'Disponibilité', labelAr: 'التوفر', type: 'select', options: ['disponible', 'en_mission', 'maintenance'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },
  vehicles: {
    module: 'vehicles',
    labelFr: 'Véhicules',
    labelAr: 'المركبات',
    columns: [ref, { key: 'registration', labelFr: 'Immatriculation', labelAr: 'الترقيم' }, { key: 'model', labelFr: 'Modèle', labelAr: 'الطراز' }, { key: 'capacity_kg', labelFr: 'Capacité (kg)', labelAr: 'الحمولة', align: 'end' }, { key: 'availability', labelFr: 'Disponibilité', labelAr: 'التوفر', render: (r) => <StatusBadge status={r.availability as string} /> }],
    fields: [
      { name: 'registration', labelFr: 'Immatriculation', labelAr: 'الترقيم', type: 'text' },
      { name: 'model', labelFr: 'Modèle', labelAr: 'الطراز', type: 'text' },
      { name: 'vehicle_type', labelFr: 'Type', labelAr: 'النوع', type: 'text' },
      { name: 'capacity_kg', labelFr: 'Capacité (kg)', labelAr: 'الحمولة', type: 'number' },
      { name: 'insurance_expiry', labelFr: 'Expiration assurance', labelAr: 'انتهاء التأمين', type: 'date' },
    ],
  },
  drivers: {
    module: 'drivers',
    labelFr: 'Chauffeurs',
    labelAr: 'السائقون',
    columns: [ref, name(), { key: 'phone', labelFr: 'Téléphone', labelAr: 'الهاتف' }, { key: 'is_external', labelFr: 'Externe', labelAr: 'خارجي', align: 'center', render: (r) => (r.is_external ? '✓' : '—') }],
    fields: [
      { name: 'name', labelFr: 'Nom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'phone', labelFr: 'Téléphone', labelAr: 'الهاتف', type: 'text' },
      { name: 'is_external', labelFr: 'Externe (1/0)', labelAr: 'خارجي', type: 'number' },
    ],
  },
  deliveries: {
    module: 'deliveries',
    labelFr: 'Livraisons et expéditions',
    labelAr: 'التسليمات والشحنات',
    columns: [ref, { key: 'destination', labelFr: 'Destination', labelAr: 'الوجهة' }, { key: 'planned_at', labelFr: 'Date prévue', labelAr: 'التاريخ المتوقع' }, moneyCol('transport_cost_minor', 'Coût transport', 'تكلفة النقل'), status],
    fields: [
      { name: 'client_id', labelFr: 'Client (ID)', labelAr: 'العميل', type: 'number' },
      { name: 'destination', labelFr: 'Destination', labelAr: 'الوجهة', type: 'text' },
      { name: 'planned_at', labelFr: 'Date prévue', labelAr: 'التاريخ المتوقع', type: 'date' },
      { name: 'transport_cost_minor', labelFr: 'Coût transport', labelAr: 'تكلفة النقل', type: 'money' },
    ],
  },

  // --- Operations: consultations & quotations ---
  consultations: {
    module: 'consultations', labelFr: 'Consultations', labelAr: 'الاستشارات',
    statusOptions: ['planifie', 'termine', 'annule'],
    columns: [ref, { key: 'subject', labelFr: 'Objet', labelAr: 'الموضوع' }, { key: 'counterparty', labelFr: 'Tiers', labelAr: 'الطرف' }, { key: 'scheduled_at', labelFr: 'Date', labelAr: 'التاريخ' }, { key: 'responsible_id', labelFr: 'Responsable', labelAr: 'المسؤول', render: (r, h) => h.empName(r.responsible_id) }, status],
    fields: [
      { name: 'subject', labelFr: 'Objet', labelAr: 'الموضوع', type: 'text', required: true, colSpan: 2 },
      { name: 'counterparty', labelFr: 'Tiers', labelAr: 'الطرف', type: 'text', required: true },
      { name: 'counterparty_type', labelFr: 'Type de tiers', labelAr: 'نوع الطرف', type: 'select', options: [{ value: 'agriculteur', labelFr: 'Agriculteur', labelAr: 'فلاح' }, { value: 'client', labelFr: 'Client', labelAr: 'عميل' }] },
      { name: 'scheduled_at', labelFr: 'Date du rendez-vous', labelAr: 'تاريخ الموعد', type: 'date' },
      { name: 'department_id', labelFr: 'Département', labelAr: 'القسم', type: 'lookup', lookup: 'departments' },
      { name: 'responsible_id', labelFr: 'Responsable', labelAr: 'المسؤول', type: 'lookup', lookup: 'employees' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['planifie', 'termine', 'annule'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
      { name: 'notes', labelFr: 'Notes', labelAr: 'ملاحظات', type: 'textarea', colSpan: 2 },
    ],
  },
  quotations: {
    module: 'quotations', labelFr: 'Devis', labelAr: 'عروض الأسعار',
    statusOptions: ['brouillon', 'envoye', 'accepte', 'refuse', 'annule'],
    columns: [ref, { key: 'counterparty', labelFr: 'Client', labelAr: 'العميل' }, { key: 'object', labelFr: 'Objet', labelAr: 'الموضوع' }, moneyCol('total_minor', 'Total TTC', 'الإجمالي'), { key: 'validity_date', labelFr: 'Validité', labelAr: 'الصلاحية' }, status],
    fields: [
      { name: 'counterparty', labelFr: 'Client', labelAr: 'العميل', type: 'text', required: true },
      { name: 'object', labelFr: 'Objet', labelAr: 'الموضوع', type: 'text', required: true, colSpan: 2 },
      { name: 'subtotal_minor', labelFr: 'Montant HT', labelAr: 'المبلغ دون ضريبة', type: 'money', required: true },
      { name: 'total_minor', labelFr: 'Total TTC', labelAr: 'الإجمالي مع الضريبة', type: 'money' },
      { name: 'validity_date', labelFr: 'Date de validité', labelAr: 'تاريخ الصلاحية', type: 'date' },
      { name: 'responsible_id', labelFr: 'Responsable', labelAr: 'المسؤول', type: 'lookup', lookup: 'employees' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['brouillon', 'envoye', 'accepte', 'refuse', 'annule'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },

  // --- Production: irrigation, livestock, poultry ---
  irrigation: {
    module: 'irrigation', labelFr: 'Irrigation', labelAr: 'الري',
    statusOptions: ['actif', 'maintenance', 'inactif'],
    columns: [ref, { key: 'farm_name', labelFr: 'Exploitation', labelAr: 'المستثمرة' }, { key: 'system', labelFr: 'Système', labelAr: 'النظام' }, { key: 'water_source', labelFr: 'Source', labelAr: 'المصدر' }, { key: 'water_use_m3', labelFr: 'Eau (m³)', labelAr: 'الماء', align: 'end', render: (r) => <span className="tnum">{Number(r.water_use_m3 ?? 0).toLocaleString()}</span> }, status],
    fields: [
      { name: 'farm_id', labelFr: 'Exploitation (ID)', labelAr: 'المستثمرة', type: 'number', required: true },
      { name: 'farm_name', labelFr: "Nom de l'exploitation", labelAr: 'اسم المستثمرة', type: 'text' },
      { name: 'system', labelFr: 'Système', labelAr: 'النظام', type: 'select', options: [{ value: 'Goutte-à-goutte', labelFr: 'Goutte-à-goutte', labelAr: 'تنقيط' }, { value: 'Aspersion', labelFr: 'Aspersion', labelAr: 'رش' }, { value: 'Submersion', labelFr: 'Submersion', labelAr: 'غمر' }, { value: 'Pivot', labelFr: 'Pivot', labelAr: 'محوري' }] },
      { name: 'water_source', labelFr: "Source d'eau", labelAr: 'مصدر الماء', type: 'text' },
      { name: 'area_m2', labelFr: 'Surface (m²)', labelAr: 'المساحة', type: 'number' },
      { name: 'schedule', labelFr: 'Programme', labelAr: 'البرنامج', type: 'text' },
      { name: 'water_use_m3', labelFr: 'Consommation (m³)', labelAr: 'الاستهلاك', type: 'number' },
      { name: 'maintenance_due', labelFr: 'Maintenance prévue', labelAr: 'الصيانة المقررة', type: 'date' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['actif', 'maintenance', 'inactif'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },
  livestock: {
    module: 'livestock', labelFr: 'Élevage', labelAr: 'تربية الماشية',
    statusOptions: ['actif', 'vendu', 'inactif'],
    columns: [ref, { key: 'farm_name', labelFr: 'Exploitation', labelAr: 'المستثمرة' }, { key: 'species', labelFr: 'Espèce', labelAr: 'النوع' }, { key: 'breed', labelFr: 'Race', labelAr: 'السلالة' }, { key: 'head_count', labelFr: 'Effectif', labelAr: 'العدد', align: 'end', render: (r) => <span className="tnum">{Number(r.head_count ?? 0).toLocaleString()}</span> }, status],
    fields: [
      { name: 'farm_id', labelFr: 'Exploitation (ID)', labelAr: 'المستثمرة', type: 'number', required: true },
      { name: 'farm_name', labelFr: "Nom de l'exploitation", labelAr: 'اسم المستثمرة', type: 'text' },
      { name: 'species', labelFr: 'Espèce', labelAr: 'النوع', type: 'select', options: [{ value: 'Bovin', labelFr: 'Bovin', labelAr: 'أبقار' }, { value: 'Ovin', labelFr: 'Ovin', labelAr: 'أغنام' }, { value: 'Caprin', labelFr: 'Caprin', labelAr: 'ماعز' }, { value: 'Camelin', labelFr: 'Camelin', labelAr: 'إبل' }] },
      { name: 'breed', labelFr: 'Race', labelAr: 'السلالة', type: 'text' },
      { name: 'head_count', labelFr: 'Effectif', labelAr: 'العدد', type: 'number' },
      { name: 'births', labelFr: 'Naissances', labelAr: 'الولادات', type: 'number' },
      { name: 'deaths', labelFr: 'Mortalité', labelAr: 'النفوق', type: 'number' },
      { name: 'feed_cost_minor', labelFr: 'Coût alimentation', labelAr: 'تكلفة التغذية', type: 'money' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['actif', 'vendu', 'inactif'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },
  poultry: {
    module: 'poultry', labelFr: 'Aviculture', labelAr: 'تربية الدواجن',
    statusOptions: ['en_cours', 'termine', 'vendu'],
    columns: [ref, { key: 'farm_name', labelFr: 'Exploitation', labelAr: 'المستثمرة' }, { key: 'batch', labelFr: 'Lot', labelAr: 'الدفعة' }, { key: 'current_count', labelFr: 'Effectif actuel', labelAr: 'العدد الحالي', align: 'end', render: (r) => <span className="tnum">{Number(r.current_count ?? 0).toLocaleString()}</span> }, { key: 'mortality', labelFr: 'Mortalité', labelAr: 'النفوق', align: 'end' }, status],
    fields: [
      { name: 'farm_id', labelFr: 'Exploitation (ID)', labelAr: 'المستثمرة', type: 'number', required: true },
      { name: 'farm_name', labelFr: "Nom de l'exploitation", labelAr: 'اسم المستثمرة', type: 'text' },
      { name: 'batch', labelFr: 'Lot', labelAr: 'الدفعة', type: 'text', required: true },
      { name: 'initial_count', labelFr: 'Effectif initial', labelAr: 'العدد الأولي', type: 'number' },
      { name: 'current_count', labelFr: 'Effectif actuel', labelAr: 'العدد الحالي', type: 'number' },
      { name: 'mortality', labelFr: 'Mortalité', labelAr: 'النفوق', type: 'number' },
      { name: 'feed_consumed_kg', labelFr: 'Aliment (kg)', labelAr: 'العلف', type: 'number' },
      { name: 'avg_weight_g', labelFr: 'Poids moyen (g)', labelAr: 'الوزن المتوسط', type: 'number' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['en_cours', 'termine', 'vendu'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },

  // --- Commercial: orders, sales ---
  orders: {
    module: 'orders', labelFr: 'Commandes clients', labelAr: 'طلبات العملاء',
    statusOptions: ['brouillon', 'confirmee', 'en_preparation', 'livree', 'annulee'],
    columns: [ref, { key: 'client_name', labelFr: 'Client', labelAr: 'العميل' }, { key: 'product', labelFr: 'Produit', labelAr: 'المنتج' }, { key: 'quantity', labelFr: 'Quantité', labelAr: 'الكمية', align: 'end', render: (r) => <span className="tnum">{Number(r.quantity ?? 0).toLocaleString()} {String(r.unit ?? '')}</span> }, moneyCol('total_minor', 'Total', 'الإجمالي'), status],
    fields: [
      { name: 'client_name', labelFr: 'Client', labelAr: 'العميل', type: 'text', required: true },
      { name: 'product', labelFr: 'Produit', labelAr: 'المنتج', type: 'text', required: true },
      { name: 'quantity', labelFr: 'Quantité', labelAr: 'الكمية', type: 'number' },
      { name: 'unit', labelFr: 'Unité', labelAr: 'الوحدة', type: 'text' },
      { name: 'order_date', labelFr: 'Date commande', labelAr: 'تاريخ الطلب', type: 'date' },
      { name: 'delivery_date', labelFr: 'Date livraison', labelAr: 'تاريخ التسليم', type: 'date' },
      { name: 'total_minor', labelFr: 'Total', labelAr: 'الإجمالي', type: 'money' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['brouillon', 'confirmee', 'en_preparation', 'livree', 'annulee'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },
  sales: {
    module: 'sales', labelFr: 'Ventes et retours', labelAr: 'المبيعات والمرتجعات',
    statusOptions: ['livree', 'partielle', 'accepte', 'annulee'],
    columns: [ref, { key: 'type', labelFr: 'Type', labelAr: 'النوع', render: (r) => <StatusBadge status={r.type as string} /> }, { key: 'client_name', labelFr: 'Client', labelAr: 'العميل' }, { key: 'order_ref', labelFr: 'Commande', labelAr: 'الطلب' }, { key: 'sale_date', labelFr: 'Date', labelAr: 'التاريخ' }, moneyCol('amount_minor', 'Montant', 'المبلغ'), status],
    fields: [
      { name: 'type', labelFr: 'Type', labelAr: 'النوع', type: 'select', required: true, options: [{ value: 'vente', labelFr: 'Vente', labelAr: 'بيع' }, { value: 'retour', labelFr: 'Retour', labelAr: 'إرجاع' }] },
      { name: 'client_name', labelFr: 'Client', labelAr: 'العميل', type: 'text', required: true },
      { name: 'order_ref', labelFr: 'Commande liée', labelAr: 'الطلب المرتبط', type: 'text' },
      { name: 'sale_date', labelFr: 'Date', labelAr: 'التاريخ', type: 'date' },
      { name: 'amount_minor', labelFr: 'Montant', labelAr: 'المبلغ', type: 'money', required: true },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['livree', 'partielle', 'accepte', 'annulee'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },

  // --- Purchasing ---
  purchases: {
    module: 'purchases', labelFr: "Demandes d'achat et commandes", labelAr: 'طلبات الشراء والأوامر',
    statusOptions: ['demande', 'approuve', 'commande', 'recu', 'annule'],
    columns: [ref, { key: 'supplier_name', labelFr: 'Fournisseur', labelAr: 'المورد' }, { key: 'object', labelFr: 'Objet', labelAr: 'الموضوع' }, moneyCol('amount_minor', 'Montant', 'المبلغ'), { key: 'request_date', labelFr: 'Demandé le', labelAr: 'تاريخ الطلب' }, status],
    fields: [
      { name: 'supplier_name', labelFr: 'Fournisseur', labelAr: 'المورد', type: 'text', required: true },
      { name: 'object', labelFr: 'Objet', labelAr: 'الموضوع', type: 'text', required: true, colSpan: 2 },
      { name: 'amount_minor', labelFr: 'Montant', labelAr: 'المبلغ', type: 'money', required: true },
      { name: 'request_date', labelFr: 'Date de demande', labelAr: 'تاريخ الطلب', type: 'date' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['demande', 'approuve', 'commande', 'recu', 'annule'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },

  // --- HR: attendance & payroll ---
  hr_attendance: {
    module: 'hr_attendance', labelFr: 'Présences et congés', labelAr: 'الحضور والعطل',
    statusOptions: ['en_validation', 'approuve', 'refuse'],
    columns: [ref, { key: 'employee_id', labelFr: 'Employé', labelAr: 'الموظف', render: (r, h) => h.empName(r.employee_id) }, { key: 'type', labelFr: 'Type', labelAr: 'النوع', render: (r) => <StatusBadge status={r.type as string} /> }, { key: 'start_date', labelFr: 'Début', labelAr: 'البداية' }, { key: 'end_date', labelFr: 'Fin', labelAr: 'النهاية' }, status],
    fields: [
      { name: 'employee_id', labelFr: 'Employé', labelAr: 'الموظف', type: 'lookup', lookup: 'employees', required: true },
      { name: 'type', labelFr: 'Type', labelAr: 'النوع', type: 'select', required: true, options: [{ value: 'presence', labelFr: 'Présence', labelAr: 'حضور' }, { value: 'conge', labelFr: 'Congé', labelAr: 'عطلة' }, { value: 'absence', labelFr: 'Absence', labelAr: 'غياب' }] },
      { name: 'start_date', labelFr: 'Date de début', labelAr: 'تاريخ البداية', type: 'date' },
      { name: 'end_date', labelFr: 'Date de fin', labelAr: 'تاريخ النهاية', type: 'date' },
      { name: 'days', labelFr: 'Jours', labelAr: 'الأيام', type: 'number' },
      { name: 'reason', labelFr: 'Motif', labelAr: 'السبب', type: 'text', colSpan: 2 },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['en_validation', 'approuve', 'refuse'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },
  hr_payroll: {
    module: 'hr_payroll', labelFr: 'Salaires et avances', labelAr: 'الرواتب والسلف',
    statusOptions: ['brouillon', 'valide', 'paye'],
    columns: [ref, { key: 'employee_id', labelFr: 'Employé', labelAr: 'الموظف', render: (r, h) => h.empName(r.employee_id) }, { key: 'period', labelFr: 'Période', labelAr: 'الفترة' }, moneyCol('gross_minor', 'Brut', 'الإجمالي'), moneyCol('advance_minor', 'Avance', 'السلفة'), moneyCol('net_minor', 'Net', 'الصافي'), status],
    fields: [
      { name: 'employee_id', labelFr: 'Employé', labelAr: 'الموظف', type: 'lookup', lookup: 'employees', required: true },
      { name: 'period', labelFr: 'Période (AAAA-MM)', labelAr: 'الفترة', type: 'text', required: true },
      { name: 'gross_minor', labelFr: 'Salaire brut', labelAr: 'الراتب الإجمالي', type: 'money', required: true },
      { name: 'advance_minor', labelFr: 'Avance', labelAr: 'السلفة', type: 'money' },
      { name: 'net_minor', labelFr: 'Net à payer', labelAr: 'الصافي', type: 'money' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['brouillon', 'valide', 'paye'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },

  // --- Administration: documents, templates, users ---
  documents: {
    module: 'documents', labelFr: 'Documents', labelAr: 'الوثائق',
    statusOptions: ['actif', 'archive'],
    columns: [ref, { key: 'name', labelFr: 'Fichier', labelAr: 'الملف' }, { key: 'category', labelFr: 'Catégorie', labelAr: 'الفئة' }, { key: 'related', labelFr: 'Lié à', labelAr: 'مرتبط بـ' }, { key: 'size_kb', labelFr: 'Taille (Ko)', labelAr: 'الحجم', align: 'end' }, { key: 'uploaded_at', labelFr: 'Ajouté le', labelAr: 'أُضيف في' }],
    fields: [
      { name: 'name', labelFr: 'Nom du fichier', labelAr: 'اسم الملف', type: 'text', required: true, colSpan: 2 },
      { name: 'category', labelFr: 'Catégorie', labelAr: 'الفئة', type: 'select', options: [{ value: 'Contrat', labelFr: 'Contrat', labelAr: 'عقد' }, { value: 'Étude', labelFr: 'Étude', labelAr: 'دراسة' }, { value: 'Pièce', labelFr: 'Pièce justificative', labelAr: 'وثيقة' }, { value: 'Facture', labelFr: 'Facture', labelAr: 'فاتورة' }] },
      { name: 'related', labelFr: 'Référence liée', labelAr: 'المرجع المرتبط', type: 'text' },
      { name: 'uploaded_at', labelFr: "Date d'ajout", labelAr: 'تاريخ الإضافة', type: 'date' },
    ],
  },
  templates: {
    module: 'templates', labelFr: 'Modèles de documents', labelAr: 'نماذج الوثائق',
    statusOptions: ['actif', 'brouillon', 'archive'],
    columns: [ref, bilingual('name'), { key: 'type', labelFr: 'Type', labelAr: 'النوع' }, { key: 'version', labelFr: 'Version', labelAr: 'النسخة', align: 'end' }, status],
    fields: [
      { name: 'name_fr', labelFr: 'Nom (FR)', labelAr: 'الاسم (فرنسي)', type: 'text', required: true },
      { name: 'name_ar', labelFr: 'Nom (AR)', labelAr: 'الاسم (عربي)', type: 'text' },
      { name: 'type', labelFr: 'Type', labelAr: 'النوع', type: 'select', options: [{ value: 'contrat', labelFr: 'Contrat', labelAr: 'عقد' }, { value: 'devis', labelFr: 'Devis', labelAr: 'عرض سعر' }, { value: 'facture', labelFr: 'Facture', labelAr: 'فاتورة' }, { value: 'visite', labelFr: 'Visite', labelAr: 'زيارة' }, { value: 'livraison', labelFr: 'Livraison', labelAr: 'تسليم' }] },
      { name: 'version', labelFr: 'Version', labelAr: 'النسخة', type: 'number' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['actif', 'brouillon', 'archive'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },
  users: {
    module: 'users', labelFr: 'Utilisateurs', labelAr: 'المستخدمون',
    statusOptions: ['actif', 'inactif'],
    columns: [ref, name(), { key: 'email', labelFr: 'E-mail', labelAr: 'البريد' }, { key: 'account_type', labelFr: 'Type de compte', labelAr: 'نوع الحساب' }, { key: 'role_template', labelFr: 'Modèle', labelAr: 'النموذج' }, { key: 'last_login', labelFr: 'Dernière connexion', labelAr: 'آخر دخول' }, status],
    fields: [
      { name: 'name', labelFr: 'Nom', labelAr: 'الاسم', type: 'text', required: true },
      { name: 'email', labelFr: 'E-mail', labelAr: 'البريد', type: 'text', required: true },
      { name: 'account_type', labelFr: 'Type de compte', labelAr: 'نوع الحساب', type: 'select', required: true, options: [{ value: 'ADMIN', labelFr: 'Administrateur', labelAr: 'مدير' }, { value: 'WORKER', labelFr: 'Employé', labelAr: 'موظف' }, { value: 'FARMER', labelFr: 'Agriculteur', labelAr: 'فلاح' }, { value: 'CLIENT', labelFr: 'Client', labelAr: 'عميل' }] },
      { name: 'role_template', labelFr: 'Modèle de rôle', labelAr: 'نموذج الدور', type: 'text' },
      { name: 'status', labelFr: 'Statut', labelAr: 'الحالة', type: 'select', options: ['actif', 'inactif'].map((s) => ({ value: s, labelFr: s, labelAr: s })) },
    ],
  },
};

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-subtle">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, value)}%` }} />
      </div>
      <span className="tnum text-xs text-text-muted">{value}%</span>
    </div>
  );
}

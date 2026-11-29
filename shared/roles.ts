/**
 * Worker permission TEMPLATES (section 25 of the spec).
 *
 * A template is a named preset of permission grants with a default record scope.
 * Admins assign a template to a worker, then override individual grants/denies.
 * Templates are deny-by-default: anything not listed is NOT granted.
 */
import { PERMISSIONS, type Scope } from './permissions.js';

export interface TemplateGrant {
  key: string;
  scope: Scope;
}

export interface PermissionTemplate {
  id: string;
  labelFr: string;
  labelAr: string;
  descriptionFr: string;
  grants: TemplateGrant[];
}

/** Helper: all action keys of a module, optionally excluding some actions. */
function moduleKeys(moduleId: string, exclude: string[] = []): string[] {
  return PERMISSIONS.filter(
    (p) => p.module === moduleId && !exclude.includes(p.action),
  ).map((p) => p.key);
}

/** Helper: specific action keys of a module. */
function pick(moduleId: string, actions: string[]): string[] {
  return actions.map((a) => `${moduleId}.${a}`);
}

function g(keys: string[], scope: Scope): TemplateGrant[] {
  return keys.map((key) => ({ key, scope }));
}

const BASE = ['dashboard.access', 'notifications.access', 'calendar.access'];

export const TEMPLATES: PermissionTemplate[] = [
  {
    id: 'receptionniste',
    labelFr: 'Réceptionniste',
    labelAr: 'موظف الاستقبال',
    descriptionFr: 'Accueil, enregistrement des demandes et des contacts, prise de rendez-vous.',
    grants: [
      ...g(BASE, 'all'),
      ...g(pick('farmers', ['access', 'view', 'create', 'update']), 'all'),
      ...g(pick('clients', ['access', 'view', 'create', 'update']), 'all'),
      ...g(moduleKeys('requests', ['archive', 'restore']), 'all'),
      ...g(pick('visits', ['access', 'view', 'create']), 'all'),
      ...g(pick('consultations', ['access', 'view', 'create']), 'all'),
    ],
  },
  {
    id: 'comptable',
    labelFr: 'Comptable',
    labelAr: 'محاسب',
    descriptionFr: 'Comptabilité, factures, dépenses, banque et rapports financiers (sans caisse opérationnelle).',
    grants: [
      ...g(BASE, 'all'),
      ...g(pick('finance_overview', ['access', 'view_balance', 'export']), 'all'),
      ...g(moduleKeys('finance_invoices'), 'all'),
      ...g(moduleKeys('finance_expenses'), 'all'),
      ...g(pick('finance_bank', ['access', 'view_balance', 'create', 'reconcile', 'export']), 'all'),
      ...g(pick('finance_cash', ['access', 'view_balance', 'approve', 'post', 'export']), 'all'),
      ...g(pick('finance_settlements', ['access', 'view', 'create', 'export']), 'all'),
      ...g(moduleKeys('finance_budgets'), 'all'),
      ...g(pick('reports', ['access', 'export', 'print']), 'all'),
    ],
  },
  {
    id: 'caissier',
    labelFr: 'Caissier',
    labelAr: 'أمين الصندوق',
    descriptionFr: 'Opérations de caisse (encaissements, décaissements, clôture) sur la caisse assignée uniquement.',
    grants: [
      ...g(BASE, 'all'),
      // Cashier works only on his assigned cash register, no bank, no posting.
      ...g(pick('finance_cash', ['access', 'view_balance', 'create', 'close', 'print']), 'assigned'),
    ],
  },
  {
    id: 'commercial',
    labelFr: 'Commercial',
    labelAr: 'مكلف بالتجارة',
    descriptionFr: 'Clients, catalogue, offres, demandes, mise en relation, devis et commandes.',
    grants: [
      ...g(BASE, 'all'),
      ...g(moduleKeys('clients', ['archive', 'restore']), 'assigned'),
      ...g(moduleKeys('catalog', ['archive', 'restore']), 'all'),
      ...g(moduleKeys('offers', ['archive', 'restore']), 'all'),
      ...g(moduleKeys('demands', ['archive', 'restore']), 'assigned'),
      ...g(pick('matching', ['access', 'view', 'approve']), 'all'),
      // Can draft/send quotes but NOT approve above threshold (approve excluded).
      ...g(pick('quotations', ['access', 'view', 'create', 'update', 'send', 'print']), 'assigned'),
      ...g(pick('orders', ['access', 'view', 'create', 'update', 'reserve', 'print']), 'assigned'),
    ],
  },
  {
    id: 'ingenieur',
    labelFr: 'Ingénieur agronome',
    labelAr: 'مهندس زراعي',
    descriptionFr: 'Suivi technique des agriculteurs, exploitations, visites, études et cultures assignés. Aucun accès financier.',
    grants: [
      ...g(BASE, 'all'),
      ...g(pick('farmers', ['access', 'view', 'update']), 'assigned'),
      ...g(pick('farms', ['access', 'view', 'create', 'update']), 'assigned'),
      ...g(pick('parcels', ['access', 'view', 'create', 'update']), 'assigned'),
      ...g(moduleKeys('visits', ['archive', 'restore']), 'assigned'),
      ...g(moduleKeys('studies', ['archive', 'restore']), 'assigned'),
      ...g(moduleKeys('crops', ['archive', 'restore']), 'assigned'),
      ...g(pick('harvests', ['access', 'view', 'create', 'update', 'approve']), 'assigned'),
      ...g(pick('irrigation', ['access', 'view', 'create', 'update']), 'assigned'),
    ],
  },
  {
    id: 'technicien',
    labelFr: 'Technicien',
    labelAr: 'تقني',
    descriptionFr: 'Interventions, visites et maintenance des équipements assignés.',
    grants: [
      ...g(BASE, 'all'),
      ...g(moduleKeys('interventions', ['archive', 'restore']), 'assigned'),
      ...g(pick('visits', ['access', 'view', 'create', 'update']), 'assigned'),
      ...g(pick('equipment', ['access', 'view', 'update']), 'assigned'),
      ...g(pick('tasks', ['access', 'view', 'update']), 'assigned'),
    ],
  },
  {
    id: 'chef_projet',
    labelFr: 'Chef de projet',
    labelAr: 'رئيس مشروع',
    descriptionFr: 'Pilotage des projets, tâches, équipes et visites de ses projets.',
    grants: [
      ...g(BASE, 'all'),
      ...g(moduleKeys('projects', ['archive', 'restore']), 'assigned'),
      ...g(moduleKeys('tasks', ['archive', 'restore']), 'assigned'),
      ...g(pick('visits', ['access', 'view', 'create', 'update', 'approve']), 'assigned'),
      ...g(pick('interventions', ['access', 'view', 'create']), 'assigned'),
      ...g(pick('farmers', ['access', 'view']), 'assigned'),
    ],
  },
  {
    id: 'chef_departement',
    labelFr: 'Chef de département',
    labelAr: 'رئيس قسم',
    descriptionFr: "Supervision des opérations, projets et personnel de son département.",
    grants: [
      ...g(BASE, 'all'),
      ...g(pick('control_center', ['access']), 'department'),
      ...g(moduleKeys('projects', ['archive', 'restore']), 'department'),
      ...g(moduleKeys('tasks', ['archive', 'restore']), 'department'),
      ...g(moduleKeys('requests', ['archive', 'restore']), 'department'),
      ...g(moduleKeys('visits', ['archive', 'restore']), 'department'),
      ...g(moduleKeys('studies', ['archive', 'restore']), 'department'),
      ...g(pick('farmers', ['access', 'view']), 'department'),
      ...g(pick('departments', ['access', 'view', 'update']), 'department'),
    ],
  },
  {
    id: 'magasinier',
    labelFr: 'Magasinier',
    labelAr: 'أمين المخزن',
    descriptionFr: 'Gestion du stock, des entrepôts, des réceptions et des inventaires.',
    grants: [
      ...g(BASE, 'all'),
      ...g(moduleKeys('inventory', ['archive', 'restore']), 'all'),
      ...g(moduleKeys('warehouses', ['archive', 'restore']), 'all'),
      ...g(pick('purchases', ['access', 'view', 'receive']), 'all'),
      ...g(pick('equipment', ['access', 'view', 'update']), 'all'),
    ],
  },
  {
    id: 'logisticien',
    labelFr: 'Logisticien',
    labelAr: 'مكلف باللوجستيك',
    descriptionFr: 'Planification des livraisons, véhicules, chauffeurs et expéditions.',
    grants: [
      ...g(BASE, 'all'),
      ...g(moduleKeys('deliveries', ['archive', 'restore']), 'all'),
      ...g(moduleKeys('vehicles', ['archive', 'restore']), 'all'),
      ...g(moduleKeys('drivers', ['archive', 'restore']), 'all'),
    ],
  },
  {
    id: 'chauffeur',
    labelFr: 'Chauffeur',
    labelAr: 'سائق',
    descriptionFr: 'Consultation et mise à jour de ses propres livraisons.',
    grants: [
      ...g(BASE, 'all'),
      ...g(pick('deliveries', ['access', 'view', 'update']), 'own'),
      ...g(pick('vehicles', ['access', 'view']), 'own'),
    ],
  },
  {
    id: 'responsable_rh',
    labelFr: 'Responsable RH',
    labelAr: 'مسؤول الموارد البشرية',
    descriptionFr: 'Gestion du personnel, présences, congés, salaires et évaluations.',
    grants: [
      ...g(BASE, 'all'),
      ...g(pick('employees', ['access', 'view', 'create', 'update', 'reset_password']), 'all'),
      ...g(moduleKeys('hr_attendance', []), 'all'),
      ...g(moduleKeys('hr_payroll', []), 'all'),
    ],
  },
  {
    id: 'auditeur',
    labelFr: 'Auditeur en lecture seule',
    labelAr: 'مدقق للقراءة فقط',
    descriptionFr: 'Lecture et export de tous les modules, sans aucune modification.',
    grants: [
      // Read + export only, across every module, scope all.
      ...g(
        PERMISSIONS.filter((p) => ['access', 'view', 'view_balance', 'export'].includes(p.action)).map((p) => p.key),
        'all',
      ),
      ...g(pick('audit', ['access', 'view', 'export']), 'all'),
    ],
  },
];

export const TEMPLATE_IDS = TEMPLATES.map((t) => t.id);

export function getTemplate(id: string): PermissionTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

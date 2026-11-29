/**
 * Centralized permission registry.
 *
 * This single source of truth is consumed by BOTH:
 *  - the server authorization service (server/src/permissions/service.ts), and
 *  - the client permission-matrix editor (client/src/pages/EmployeePermissions.tsx).
 *
 * A permission is identified by a stable `key` such as `farmers.create`.
 * Keys are grouped into modules; modules are grouped into sidebar sections.
 *
 * Enforcement rule of thumb:
 *   ADMIN account type  -> full access (bypass), except "last admin" protection.
 *   WORKER account type -> no access by default; only granted keys, within scope.
 *   FARMER / CLIENT     -> use portal endpoints with hard ownership filters.
 */

export type SidebarGroup =
  | 'PILOTAGE'
  | 'RELATIONS'
  | 'OPERATIONS'
  | 'PRODUCTION'
  | 'COMMERCIAL'
  | 'ACHATS_STOCK'
  | 'LOGISTIQUE'
  | 'FINANCES'
  | 'RH'
  | 'ADMINISTRATION';

export interface PermissionDef {
  key: string;
  module: string;
  action: string;
  labelFr: string;
  labelAr: string;
  /** Finance / salary / identity / private documents: UI warns before granting. */
  sensitive?: boolean;
  /** Supports record-level scope (all / department / assigned / own / none). */
  scopable?: boolean;
}

export interface ModuleDef {
  id: string;
  group: SidebarGroup;
  labelFr: string;
  labelAr: string;
  icon: string; // lucide-react icon name
  path?: string; // route for the admin app (if the module has a page)
  scopable?: boolean;
  /** `accessKey` grants entry to the module interface. */
  accessKey: string;
}

export const GROUP_LABELS: Record<SidebarGroup, { fr: string; ar: string }> = {
  PILOTAGE: { fr: 'Pilotage', ar: 'القيادة' },
  RELATIONS: { fr: 'Relations', ar: 'العلاقات' },
  OPERATIONS: { fr: 'Opérations', ar: 'العمليات' },
  PRODUCTION: { fr: 'Production agricole', ar: 'الإنتاج الفلاحي' },
  COMMERCIAL: { fr: 'Commercial', ar: 'التجارة' },
  ACHATS_STOCK: { fr: 'Achats et stock', ar: 'المشتريات والمخزون' },
  LOGISTIQUE: { fr: 'Logistique', ar: 'اللوجستيك' },
  FINANCES: { fr: 'Finances', ar: 'المالية' },
  RH: { fr: 'Ressources humaines', ar: 'الموارد البشرية' },
  ADMINISTRATION: { fr: 'Administration', ar: 'الإدارة' },
};

export const SCOPES = ['all', 'department', 'assigned', 'own', 'selected', 'none'] as const;
export type Scope = (typeof SCOPES)[number];

export const SCOPE_LABELS: Record<Scope, { fr: string; ar: string }> = {
  all: { fr: 'Tous les enregistrements', ar: 'كل السجلات' },
  department: { fr: 'Mon département', ar: 'قسمي' },
  assigned: { fr: 'Mes enregistrements assignés', ar: 'السجلات المسندة إليّ' },
  own: { fr: 'Mes enregistrements', ar: 'سجلاتي' },
  selected: { fr: 'Enregistrements sélectionnés', ar: 'سجلات مختارة' },
  none: { fr: 'Aucun accès', ar: 'بدون وصول' },
};

// --- Standard action label dictionary -------------------------------------
const ACTIONS: Record<string, { fr: string; ar: string; sensitive?: boolean }> = {
  access: { fr: "Accéder à l'interface", ar: 'الدخول إلى الواجهة' },
  view: { fr: 'Consulter', ar: 'استعراض' },
  create: { fr: 'Créer', ar: 'إنشاء' },
  update: { fr: 'Modifier', ar: 'تعديل' },
  archive: { fr: 'Archiver', ar: 'أرشفة' },
  restore: { fr: 'Restaurer', ar: 'استعادة' },
  export: { fr: 'Exporter', ar: 'تصدير' },
  print: { fr: 'Imprimer', ar: 'طباعة' },
  approve: { fr: 'Valider / Approuver', ar: 'الموافقة' },
  assign: { fr: 'Affecter', ar: 'إسناد' },
  convert: { fr: 'Convertir', ar: 'تحويل' },
  send: { fr: 'Envoyer', ar: 'إرسال' },
  activate: { fr: 'Activer', ar: 'تفعيل' },
  cancel: { fr: 'Annuler', ar: 'إلغاء' },
  amend: { fr: 'Amender', ar: 'تعديل ملحق' },
  close: { fr: 'Clôturer', ar: 'إغلاق' },
  publish: { fr: 'Publier', ar: 'نشر' },
  reserve: { fr: 'Réserver', ar: 'حجز' },
  adjust: { fr: 'Ajuster', ar: 'تسوية' },
  receive: { fr: 'Réceptionner', ar: 'استلام' },
  download: { fr: 'Télécharger', ar: 'تنزيل' },
  'financial.view': { fr: 'Voir les données financières', ar: 'عرض البيانات المالية', sensitive: true },
  'identity.view': { fr: "Voir l'identité personnelle", ar: 'عرض الهوية الشخصية', sensitive: true },
  'salary.view': { fr: 'Voir les salaires', ar: 'عرض الرواتب', sensitive: true },
  'permissions.manage': { fr: 'Gérer les permissions', ar: 'إدارة الصلاحيات', sensitive: true },
  reset_password: { fr: 'Réinitialiser le mot de passe', ar: 'إعادة تعيين كلمة المرور', sensitive: true },
  view_balance: { fr: 'Voir les soldes', ar: 'عرض الأرصدة', sensitive: true },
  post: { fr: 'Comptabiliser', ar: 'ترحيل', sensitive: true },
  reverse: { fr: 'Contre-passer', ar: 'عكس القيد', sensitive: true },
  reconcile: { fr: 'Rapprocher', ar: 'تسوية بنكية', sensitive: true },
  settle: { fr: 'Règlement agriculteur', ar: 'تسوية الفلاح', sensitive: true },
};

interface ModuleSpec {
  id: string;
  group: SidebarGroup;
  fr: string;
  ar: string;
  icon: string;
  path?: string;
  scopable?: boolean;
  actions: string[]; // action ids from ACTIONS, in display order
}

// --- Module definitions ----------------------------------------------------
const STD = ['access', 'view', 'create', 'update', 'archive', 'restore', 'export', 'print'];

const MODULE_SPECS: ModuleSpec[] = [
  // PILOTAGE
  { id: 'dashboard', group: 'PILOTAGE', fr: 'Tableau de bord', ar: 'لوحة التحكم', icon: 'LayoutDashboard', path: '/', actions: ['access'] },
  { id: 'control_center', group: 'PILOTAGE', fr: 'Centre de contrôle', ar: 'مركز التحكم', icon: 'Gauge', path: '/control-center', actions: ['access'] },
  { id: 'calendar', group: 'PILOTAGE', fr: 'Calendrier', ar: 'التقويم', icon: 'Calendar', path: '/calendar', actions: ['access'] },
  { id: 'notifications', group: 'PILOTAGE', fr: 'Notifications', ar: 'الإشعارات', icon: 'Bell', path: '/notifications', actions: ['access'] },

  // RELATIONS
  { id: 'farmers', group: 'RELATIONS', fr: 'Agriculteurs', ar: 'الفلاحون', icon: 'Users', path: '/farmers', scopable: true, actions: [...STD, 'financial.view', 'identity.view', 'download'] },
  { id: 'farms', group: 'RELATIONS', fr: 'Exploitations agricoles', ar: 'المستثمرات الفلاحية', icon: 'Trees', path: '/farms', scopable: true, actions: STD },
  { id: 'clients', group: 'RELATIONS', fr: 'Clients', ar: 'العملاء', icon: 'Contact', path: '/clients', scopable: true, actions: [...STD, 'financial.view'] },
  { id: 'suppliers', group: 'RELATIONS', fr: 'Fournisseurs', ar: 'الموردون', icon: 'Truck', path: '/suppliers', actions: [...STD, 'financial.view'] },
  { id: 'partners', group: 'RELATIONS', fr: 'Partenaires', ar: 'الشركاء', icon: 'Handshake', path: '/partners', actions: STD },
  { id: 'requests', group: 'RELATIONS', fr: 'Demandes et réclamations', ar: 'الطلبات والشكاوى', icon: 'Inbox', path: '/requests', scopable: true, actions: [...STD, 'assign', 'convert', 'approve'] },

  // OPERATIONS
  { id: 'consultations', group: 'OPERATIONS', fr: 'Consultations', ar: 'الاستشارات', icon: 'MessagesSquare', path: '/consultations', scopable: true, actions: STD },
  { id: 'visits', group: 'OPERATIONS', fr: 'Visites sur terrain', ar: 'الزيارات الميدانية', icon: 'MapPin', path: '/visits', scopable: true, actions: [...STD, 'approve'] },
  { id: 'studies', group: 'OPERATIONS', fr: 'Études techniques', ar: 'الدراسات التقنية', icon: 'ClipboardList', path: '/studies', scopable: true, actions: [...STD, 'approve'] },
  { id: 'quotations', group: 'OPERATIONS', fr: 'Devis', ar: 'عروض الأسعار', icon: 'FileText', path: '/quotations', scopable: true, actions: [...STD, 'approve', 'send', 'convert'] },
  { id: 'contracts', group: 'OPERATIONS', fr: 'Contrats', ar: 'العقود', icon: 'FileSignature', path: '/contracts', scopable: true, actions: [...STD, 'approve', 'activate', 'cancel', 'amend', 'download'] },
  { id: 'projects', group: 'OPERATIONS', fr: 'Projets', ar: 'المشاريع', icon: 'FolderKanban', path: '/projects', scopable: true, actions: [...STD, 'assign', 'close'] },
  { id: 'tasks', group: 'OPERATIONS', fr: 'Tâches', ar: 'المهام', icon: 'ListTodo', path: '/tasks', scopable: true, actions: [...STD, 'assign'] },
  { id: 'interventions', group: 'OPERATIONS', fr: 'Interventions', ar: 'التدخلات', icon: 'Wrench', path: '/interventions', scopable: true, actions: STD },
  { id: 'departments', group: 'OPERATIONS', fr: 'Départements', ar: 'الأقسام', icon: 'Building2', path: '/departments', actions: STD },

  // PRODUCTION
  { id: 'parcels', group: 'PRODUCTION', fr: 'Parcelles', ar: 'القطع الأرضية', icon: 'Grid3x3', path: '/parcels', scopable: true, actions: STD },
  { id: 'crops', group: 'PRODUCTION', fr: 'Cultures et cycles', ar: 'المحاصيل والدورات', icon: 'Sprout', path: '/crops', scopable: true, actions: [...STD, 'approve'] },
  { id: 'irrigation', group: 'PRODUCTION', fr: 'Irrigation', ar: 'الري', icon: 'Droplets', path: '/irrigation', actions: STD },
  { id: 'livestock', group: 'PRODUCTION', fr: 'Élevage', ar: 'تربية الماشية', icon: 'Beef', path: '/livestock', actions: STD },
  { id: 'poultry', group: 'PRODUCTION', fr: 'Aviculture', ar: 'تربية الدواجن', icon: 'Egg', path: '/poultry', actions: STD },
  { id: 'harvests', group: 'PRODUCTION', fr: 'Récoltes et qualité', ar: 'الحصاد والجودة', icon: 'Wheat', path: '/harvests', scopable: true, actions: [...STD, 'approve'] },

  // COMMERCIAL
  { id: 'catalog', group: 'COMMERCIAL', fr: 'Catalogue', ar: 'الكتالوج', icon: 'LibraryBig', path: '/catalog', actions: [...STD, 'publish'] },
  { id: 'offers', group: 'COMMERCIAL', fr: 'Offres des agriculteurs', ar: 'عروض الفلاحين', icon: 'Tags', path: '/offers', scopable: true, actions: [...STD, 'approve'] },
  { id: 'demands', group: 'COMMERCIAL', fr: 'Demandes des clients', ar: 'طلبات العملاء', icon: 'ShoppingBag', path: '/demands', scopable: true, actions: STD },
  { id: 'matching', group: 'COMMERCIAL', fr: 'Mise en relation', ar: 'المطابقة', icon: 'GitCompareArrows', path: '/matching', actions: ['access', 'view', 'approve'] },
  { id: 'orders', group: 'COMMERCIAL', fr: 'Commandes clients', ar: 'طلبات العملاء', icon: 'ShoppingCart', path: '/orders', scopable: true, actions: [...STD, 'reserve', 'approve'] },
  { id: 'sales', group: 'COMMERCIAL', fr: 'Ventes et retours', ar: 'المبيعات والمرتجعات', icon: 'Receipt', path: '/sales', scopable: true, actions: STD },

  // ACHATS ET STOCK
  { id: 'purchases', group: 'ACHATS_STOCK', fr: "Demandes d'achat et commandes", ar: 'طلبات الشراء والأوامر', icon: 'ClipboardCheck', path: '/purchases', actions: [...STD, 'approve', 'receive'] },
  { id: 'inventory', group: 'ACHATS_STOCK', fr: 'Articles et mouvements', ar: 'المواد والحركات', icon: 'Boxes', path: '/inventory', actions: [...STD, 'adjust'] },
  { id: 'warehouses', group: 'ACHATS_STOCK', fr: 'Entrepôts', ar: 'المستودعات', icon: 'Warehouse', path: '/warehouses', actions: STD },
  { id: 'equipment', group: 'ACHATS_STOCK', fr: 'Matériel et équipements', ar: 'المعدات والتجهيزات', icon: 'Tractor', path: '/equipment', actions: STD },

  // LOGISTIQUE
  { id: 'deliveries', group: 'LOGISTIQUE', fr: 'Livraisons et expéditions', ar: 'التسليمات والشحنات', icon: 'PackageCheck', path: '/deliveries', scopable: true, actions: STD },
  { id: 'vehicles', group: 'LOGISTIQUE', fr: 'Véhicules', ar: 'المركبات', icon: 'Car', path: '/vehicles', actions: STD },
  { id: 'drivers', group: 'LOGISTIQUE', fr: 'Chauffeurs', ar: 'السائقون', icon: 'IdCard', path: '/drivers', actions: STD },

  // FINANCES
  { id: 'finance_overview', group: 'FINANCES', fr: 'Vue financière', ar: 'النظرة المالية', icon: 'Wallet', path: '/finance', actions: ['access', 'view_balance', 'export'] },
  { id: 'finance_cash', group: 'FINANCES', fr: 'Caisse', ar: 'الصندوق', icon: 'Banknote', path: '/finance/cash', scopable: true, actions: ['access', 'view_balance', 'create', 'approve', 'post', 'reverse', 'close', 'export', 'print'] },
  { id: 'finance_bank', group: 'FINANCES', fr: 'Comptes bancaires', ar: 'الحسابات البنكية', icon: 'Landmark', path: '/finance/bank', actions: ['access', 'view_balance', 'create', 'approve', 'reconcile', 'export'] },
  { id: 'finance_invoices', group: 'FINANCES', fr: 'Factures', ar: 'الفواتير', icon: 'ReceiptText', path: '/finance/invoices', scopable: true, actions: [...STD, 'approve'] },
  { id: 'finance_expenses', group: 'FINANCES', fr: 'Dépenses', ar: 'المصاريف', icon: 'TrendingDown', path: '/finance/expenses', actions: [...STD, 'approve'] },
  { id: 'finance_settlements', group: 'FINANCES', fr: 'Règlements agriculteurs', ar: 'تسويات الفلاحين', icon: 'HandCoins', path: '/finance/settlements', actions: ['access', 'view', 'create', 'approve', 'export'] },
  { id: 'finance_budgets', group: 'FINANCES', fr: 'Budgets', ar: 'الميزانيات', icon: 'PiggyBank', path: '/finance/budgets', actions: STD },

  // RH
  { id: 'employees', group: 'RH', fr: 'Employés', ar: 'الموظفون', icon: 'UsersRound', path: '/employees', actions: [...STD, 'permissions.manage', 'salary.view', 'reset_password'] },
  { id: 'hr_attendance', group: 'RH', fr: 'Présences et congés', ar: 'الحضور والعطل', icon: 'CalendarClock', path: '/hr/attendance', actions: [...STD, 'approve'] },
  { id: 'hr_payroll', group: 'RH', fr: 'Salaires et avances', ar: 'الرواتب والسلف', icon: 'Coins', path: '/hr/payroll', actions: ['access', 'view', 'create', 'approve', 'salary.view'] },

  // ADMINISTRATION
  { id: 'reports', group: 'ADMINISTRATION', fr: 'Rapports', ar: 'التقارير', icon: 'BarChart3', path: '/reports', actions: ['access', 'export', 'print'] },
  { id: 'documents', group: 'ADMINISTRATION', fr: 'Documents', ar: 'الوثائق', icon: 'Files', path: '/documents', actions: [...STD, 'download'] },
  { id: 'templates', group: 'ADMINISTRATION', fr: 'Modèles de documents', ar: 'نماذج الوثائق', icon: 'FileStack', path: '/templates', actions: STD },
  { id: 'audit', group: 'ADMINISTRATION', fr: "Journal d'audit", ar: 'سجل التدقيق', icon: 'ScrollText', path: '/audit', actions: ['access', 'view', 'export'] },
  { id: 'users', group: 'ADMINISTRATION', fr: 'Utilisateurs', ar: 'المستخدمون', icon: 'UserCog', path: '/users', actions: [...STD, 'activate'] },
  { id: 'settings', group: 'ADMINISTRATION', fr: 'Paramètres', ar: 'الإعدادات', icon: 'Settings', path: '/settings', actions: ['access', 'view', 'update'] },
];

// --- Build the registry ----------------------------------------------------
export const MODULES: ModuleDef[] = MODULE_SPECS.map((m) => ({
  id: m.id,
  group: m.group,
  labelFr: m.fr,
  labelAr: m.ar,
  icon: m.icon,
  path: m.path,
  scopable: m.scopable,
  accessKey: `${m.id}.access`,
}));

export const PERMISSIONS: PermissionDef[] = MODULE_SPECS.flatMap((m) =>
  m.actions.map((action) => {
    const meta = ACTIONS[action] ?? { fr: action, ar: action };
    return {
      key: `${m.id}.${action}`,
      module: m.id,
      action,
      labelFr: meta.fr,
      labelAr: meta.ar,
      sensitive: meta.sensitive,
      scopable: m.scopable && ['view', 'update', 'archive', 'export', 'financial.view'].includes(action),
    } satisfies PermissionDef;
  }),
);

export const PERMISSION_KEYS: string[] = PERMISSIONS.map((p) => p.key);
const PERMISSION_SET = new Set(PERMISSION_KEYS);

export function isValidPermissionKey(key: string): boolean {
  return PERMISSION_SET.has(key);
}

export function moduleOf(key: string): string {
  return key.slice(0, key.lastIndexOf('.'));
}

/** All permission keys that belong to a module, in display order. */
export function permissionsForModule(moduleId: string): PermissionDef[] {
  return PERMISSIONS.filter((p) => p.module === moduleId);
}

/** Grouped structure for the sidebar + permission tree UI. */
export function modulesByGroup(): Record<SidebarGroup, ModuleDef[]> {
  const out = {} as Record<SidebarGroup, ModuleDef[]>;
  for (const g of Object.keys(GROUP_LABELS) as SidebarGroup[]) out[g] = [];
  for (const m of MODULES) out[m.group].push(m);
  return out;
}

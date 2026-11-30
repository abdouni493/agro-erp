import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from './auth/AuthContext';
import { useI18n } from './i18n';
import { Spinner } from './components/ui';
import { AppShell } from './layout/AppShell';
import { MODULES } from '@shared/permissions';
import { RESOURCES } from './pages/resources/config';

import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { ResourceListPage } from './pages/ResourceListPage';
import { FarmerDetail } from './pages/FarmerDetail';
import { Employees } from './pages/Employees';
import { EmployeePermissions } from './pages/EmployeePermissions';
import { FinanceOverview } from './pages/finance/FinanceOverview';
import { Cash } from './pages/finance/Cash';
import { CaisseDetail } from './pages/finance/CaisseDetail';
import { Bank } from './pages/finance/Bank';
import { Settlements } from './pages/finance/Settlements';
import { FinanceList } from './pages/finance/FinanceList';
import { Invoices } from './pages/finance/Invoices';
import { Reports } from './pages/Reports';
import { ControlCenter } from './pages/ControlCenter';
import { Calendar } from './pages/Calendar';
import { Matching } from './pages/Matching';
import { Settings, Audit, Notifications, Placeholder } from './pages/Misc';
import { FarmerPortal, ClientPortal } from './pages/portals/Portal';

function Guard({ perm, children }: { perm: string; children: ReactNode }) {
  const { can } = useAuth();
  const { t } = useI18n();
  if (!can(perm)) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <ShieldAlert className="h-12 w-12 text-danger/70" />
        <p className="text-lg font-medium text-text">{t('common.accessDenied')}</p>
      </div>
    );
  }
  return <>{children}</>;
}

// Bespoke pages by module id (everything else falls back to ResourceListPage
// or an honest "in development" placeholder).
const BESPOKE: Record<string, ReactNode> = {
  dashboard: <Dashboard />,
  control_center: <ControlCenter />,
  calendar: <Calendar />,
  matching: <Matching />,
  employees: <Employees />,
  finance_overview: <FinanceOverview />,
  finance_cash: <Cash />,
  finance_bank: <Bank />,
  finance_settlements: <Settlements />,
  finance_invoices: <Invoices />,
  finance_expenses: <FinanceList kind="expenses" />,
  finance_budgets: <FinanceList kind="budgets" />,
  reports: <Reports />,
  settings: <Settings />,
  audit: <Audit />,
  notifications: <Notifications />,
};

export function App() {
  const { user, loading } = useAuth();
  const { locale } = useI18n();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Spinner className="h-8 w-8" />
      </div>
    );
  }

  if (!user) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<Login />} />
        </Routes>
      </BrowserRouter>
    );
  }

  if (user.accountType === 'FARMER') {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<FarmerPortal />} />
        </Routes>
      </BrowserRouter>
    );
  }
  if (user.accountType === 'CLIENT') {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="*" element={<ClientPortal />} />
        </Routes>
      </BrowserRouter>
    );
  }

  // ADMIN / WORKER application shell.
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          {MODULES.filter((m) => m.path).map((m) => {
            const element = BESPOKE[m.id] ?? (RESOURCES[m.id] ? <ResourceListPage module={m.id} /> : <Placeholder title={locale === 'ar' ? m.labelAr : m.labelFr} />);
            return <Route key={m.id} path={m.path} element={<Guard perm={m.accessKey}>{element}</Guard>} />;
          })}
          {/* Nested / detail routes */}
          <Route path="/farmers/:id" element={<Guard perm="farmers.view"><FarmerDetail /></Guard>} />
          <Route path="/employees/:id/permissions" element={<Guard perm="employees.view"><EmployeePermissions /></Guard>} />
          <Route path="/finance/cash/:id" element={<Guard perm="finance_cash.view_balance"><CaisseDetail /></Guard>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

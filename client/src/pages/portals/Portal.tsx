import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Leaf, LogOut, Sun, Moon } from 'lucide-react';
import { api } from '../../api/client';
import { useI18n } from '../../i18n';
import { useAuth } from '../../auth/AuthContext';
import { useTheme } from '../../theme/theme';
import { Card, Money, StatusBadge, StatCard, LoadingBlock } from '../../components/ui';

function PortalShell({ title, tabs, active, onTab, children }: { title: string; tabs: { id: string; label: string }[]; active: string; onTab: (id: string) => void; children: ReactNode }) {
  const { user, logout } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const { theme, toggle } = useTheme();
  return (
    <div className="min-h-screen app-canvas">
      <header className="surface-glass sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-4xl items-center gap-3 px-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-card bg-primary text-primary-foreground"><Leaf className="h-5 w-5" /></div>
          <div className="flex-1">
            <div className="font-semibold leading-tight text-text">{title}</div>
            <div className="text-xs text-text-muted">{user?.fullName}</div>
          </div>
          <div className="flex items-center rounded-control border border-border p-0.5 text-sm">
            <button className={`rounded px-2 py-0.5 ${locale === 'fr' ? 'bg-primary text-primary-foreground' : 'text-text-muted'}`} aria-pressed={locale === 'fr'} onClick={() => setLocale('fr')}>FR</button>
            <button className={`rounded px-2 py-0.5 font-arabic ${locale === 'ar' ? 'bg-primary text-primary-foreground' : 'text-text-muted'}`} aria-pressed={locale === 'ar'} onClick={() => setLocale('ar')}>ع</button>
          </div>
          <button className="btn-ghost p-2" onClick={toggle} aria-label="theme">{theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}</button>
          <button className="btn-ghost p-2 text-danger" onClick={() => void logout()} aria-label={t('auth.logout')}><LogOut className="h-5 w-5" /></button>
        </div>
        <div className="mx-auto max-w-4xl overflow-x-auto px-2">
          <div className="flex gap-1 pb-2">
            {tabs.map((tb) => (
              <button key={tb.id} aria-pressed={active === tb.id} onClick={() => onTab(tb.id)} className={`whitespace-nowrap rounded-control px-3 py-1.5 text-sm transition-colors duration-fast ${active === tb.id ? 'bg-brand font-medium text-primary-foreground' : 'text-text-muted hover:bg-surface-subtle'}`}>
                {tb.label}
              </button>
            ))}
          </div>
        </div>
      </header>
      <main key={active} className="route-enter mx-auto max-w-4xl px-4 py-6">{children}</main>
    </div>
  );
}

function ListCards({ rows, title, render }: { rows: Record<string, unknown>[]; title: (r: Record<string, unknown>) => string; render: (r: Record<string, unknown>) => ReactNode }) {
  const { t } = useI18n();
  if (rows.length === 0) return <Card className="p-8 text-center text-sm text-text-muted">{t('common.noResults')}</Card>;
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <Card key={i} className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <div className="truncate font-medium text-text">{title(r)}</div>
            <div className="text-xs text-text-muted">{String(r.reference ?? '')}</div>
          </div>
          <div className="flex items-center gap-3">{render(r)}</div>
        </Card>
      ))}
    </div>
  );
}

// =========================== FARMER PORTAL ================================
export function FarmerPortal() {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState('overview');
  const tabs = [
    { id: 'overview', label: t('dash.title') },
    { id: 'farms', label: t('portal.myFarms') },
    { id: 'contracts', label: t('portal.myContracts') },
    { id: 'projects', label: t('portal.myProjects') },
    { id: 'visits', label: t('portal.myVisits') },
    { id: 'production', label: t('portal.myProduction') },
    { id: 'offers', label: t('portal.myOffers') },
    { id: 'settlements', label: t('portal.mySettlements') },
  ];
  return (
    <PortalShell title={t('portal.farmer.title')} tabs={tabs} active={tab} onTab={setTab}>
      {tab === 'overview' ? <FarmerOverview /> : <FarmerSection section={tab} locale={locale} />}
    </PortalShell>
  );
}

function FarmerOverview() {
  const { t } = useI18n();
  const { data, isLoading } = useQuery({ queryKey: ['portal-farmer-overview'], queryFn: () => api.get<FOverview>('/portal/farmer/overview') });
  interface FOverview { kpis: Record<string, number>; balances: { pending_settlement_minor: number; paid_total_minor: number } }
  if (isLoading || !data) return <LoadingBlock />;
  const k = data.kpis;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <StatCard label={t('portal.myContracts')} value={k.contracts_active} tone="primary" />
      <StatCard label={t('portal.myProjects')} value={k.projects} />
      <StatCard label={t('portal.myVisits')} value={k.visits_upcoming} />
      <StatCard label={t('portal.expectedProduction')} value={`${(k.expected_production_kg ?? 0).toLocaleString()} kg`} />
      <StatCard label={t('portal.pendingSettlement')} value={<Money minor={data.balances.pending_settlement_minor} />} tone="warning" />
      <StatCard label={t('finance.paid')} value={<Money minor={data.balances.paid_total_minor} />} tone="primary" />
    </div>
  );
}

function FarmerSection({ section, locale }: { section: string; locale: 'fr' | 'ar' }) {
  const { data, isLoading } = useQuery({ queryKey: ['portal-farmer', section], queryFn: () => api.get<{ rows: Record<string, unknown>[] }>(`/portal/farmer/${section}`) });
  if (isLoading || !data) return <LoadingBlock />;
  const rows = data.rows;
  if (section === 'farms') return <ListCards rows={rows} title={(r) => String(r.name)} render={(r) => <span className="text-sm text-text-muted">{String(r.wilaya ?? '')}</span>} />;
  if (section === 'contracts') return <ListCards rows={rows} title={(r) => String(r.title)} render={(r) => (<><Money minor={Number(r.value_minor ?? 0)} /><StatusBadge status={String(r.status ?? '')} /></>)} />;
  if (section === 'projects') return <ListCards rows={rows} title={(r) => String(r.title)} render={(r) => (<><span className="tnum text-sm">{String(r.progress ?? 0)}%</span><StatusBadge status={String(r.status ?? '')} /></>)} />;
  if (section === 'visits') return <ListCards rows={rows} title={(r) => String(r.purpose ?? '—')} render={(r) => <StatusBadge status={String(r.status ?? '')} />} />;
  if (section === 'production') return <ListCards rows={rows} title={(r) => String(r.crop_type)} render={(r) => <span className="tnum text-sm">{Number(r.expected_yield_kg ?? 0).toLocaleString()} kg</span>} />;
  if (section === 'offers') return <ListCards rows={rows} title={(r) => String(r.label)} render={(r) => (<><Money minor={Number(r.proposed_price_minor ?? 0)} /><StatusBadge status={String(r.status ?? '')} /></>)} />;
  if (section === 'settlements') return <ListCards rows={rows} title={(r) => `${locale === 'ar' ? 'صافي' : 'Net'}: ${Number(r.net_payable_minor ?? 0) / 100} DA`} render={(r) => (<><Money minor={Number(r.paid_minor ?? 0)} /><StatusBadge status={String(r.status ?? '')} /></>)} />;
  return null;
}

// =========================== CLIENT PORTAL ================================
export function ClientPortal() {
  const { t } = useI18n();
  const [tab, setTab] = useState('overview');
  const tabs = [
    { id: 'overview', label: t('dash.title') },
    { id: 'catalog', label: t('portal.catalog') },
    { id: 'orders', label: t('portal.myOrders') },
    { id: 'demands', label: t('portal.myDemands') },
    { id: 'invoices', label: t('portal.myInvoices') },
  ];
  return (
    <PortalShell title={t('portal.client.title')} tabs={tabs} active={tab} onTab={setTab}>
      {tab === 'overview' ? <ClientOverview /> : <ClientSection section={tab} />}
    </PortalShell>
  );
}

function ClientOverview() {
  const { t } = useI18n();
  const { data, isLoading } = useQuery({ queryKey: ['portal-client-overview'], queryFn: () => api.get<COverview>('/portal/client/overview') });
  interface COverview { kpis: Record<string, number>; balances: { outstanding_minor: number } }
  if (isLoading || !data) return <LoadingBlock />;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
      <StatCard label={t('portal.myOrders')} value={data.kpis.orders} tone="primary" />
      <StatCard label={t('portal.myDemands')} value={data.kpis.demands} />
      <StatCard label={t('dash.kpi.unpaidInvoices')} value={data.kpis.invoices_unpaid} tone="warning" />
      <StatCard label={t('portal.outstanding')} value={<Money minor={data.balances.outstanding_minor} />} tone="danger" />
    </div>
  );
}

function ClientSection({ section }: { section: string }) {
  const { data, isLoading } = useQuery({ queryKey: ['portal-client', section], queryFn: () => api.get<{ rows: Record<string, unknown>[] }>(`/portal/client/${section}`) });
  const { locale } = useI18n();
  if (isLoading || !data) return <LoadingBlock />;
  const rows = data.rows;
  if (section === 'catalog') return <ListCards rows={rows} title={(r) => String(locale === 'ar' ? r.name_ar : r.name_fr)} render={(r) => <Money minor={Number(r.selling_price_minor ?? 0)} />} />;
  if (section === 'orders') return <ListCards rows={rows} title={(r) => String(r.reference)} render={(r) => (<><Money minor={Number(r.total_minor ?? 0)} /><StatusBadge status={String(r.status ?? '')} /></>)} />;
  if (section === 'demands') return <ListCards rows={rows} title={(r) => String(r.label)} render={(r) => <StatusBadge status={String(r.status ?? '')} />} />;
  if (section === 'invoices') return <ListCards rows={rows} title={(r) => String(r.reference)} render={(r) => (<><Money minor={Number(r.total_minor ?? 0)} /><StatusBadge status={String(r.status ?? '')} /></>)} />;
  return null;
}

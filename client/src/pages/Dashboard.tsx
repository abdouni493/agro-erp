import { Fieldscape } from '../components/Fieldscape';
import { useReducedMotion } from '../components/motion';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, PieChart, Pie, Legend } from 'recharts';
import { Users, FileSignature, FolderKanban, Wallet, Landmark, AlertTriangle, TrendingUp, ListTodo, MapPin, ReceiptText } from 'lucide-react';
import { api } from '../api/client';
import { useI18n } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { PageHeader, StatCard, Card, Money, LoadingBlock } from '../components/ui';
import { formatMoney } from '@shared/money';

interface DashboardData {
  kpis: Record<string, number>;
  finance: Record<string, number> | null;
  charts: {
    revExp: { month: string; revenue: number; expense: number }[];
    projectsByDept: { name: string; value: number }[];
    productionByCrop: { name: string; value: number }[];
  };
  alerts: { type: string; label: string; count: number; severity: string; link: string }[];
}

const CHART_COLORS = ['rgb(var(--chart-1))', 'rgb(var(--chart-2))', 'rgb(var(--chart-3))', 'rgb(var(--chart-4))', 'rgb(var(--chart-5))', 'rgb(var(--chart-6))'];

export function Dashboard() {
  const reducedMotion = useReducedMotion();
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get<DashboardData>('/dashboard') });

  if (isLoading || !data) return <LoadingBlock />;
  const k = data.kpis;

  return (
    <>
      <div className="dashboard-hero"><Fieldscape /><PageHeader title={t('dash.title')} subtitle={`${t('dash.subtitle')} — ${user?.fullName}`} icon={<TrendingUp className="h-6 w-6" />} /></div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label={t('dash.kpi.farmers')} value={k.farmers_total} hint={`${k.farmers_active} ${t('dash.kpi.activeFarmers').toLowerCase()}`} tone="primary" icon={<Users className="h-5 w-5" />} />
        <StatCard label={t('dash.kpi.activeContracts')} value={k.contracts_active} icon={<FileSignature className="h-5 w-5" />} />
        <StatCard label={t('dash.kpi.activeProjects')} value={k.projects_active} hint={`${k.projects_delayed} ${t('dash.kpi.delayedProjects').toLowerCase()}`} tone={(k.projects_delayed ?? 0) > 0 ? 'warning' : 'default'} icon={<FolderKanban className="h-5 w-5" />} />
        <StatCard label={t('dash.kpi.scheduledVisits')} value={k.visits_scheduled} icon={<MapPin className="h-5 w-5" />} />
        <StatCard label={t('dash.kpi.pendingTasks')} value={k.tasks_pending} hint={`${k.tasks_overdue} ${t('dash.kpi.overdueTasks').toLowerCase()}`} tone={(k.tasks_overdue ?? 0) > 0 ? 'danger' : 'default'} icon={<ListTodo className="h-5 w-5" />} />
        <StatCard label={t('dash.kpi.unpaidInvoices')} value={k.invoices_unpaid} tone={(k.invoices_unpaid ?? 0) > 0 ? 'warning' : 'default'} icon={<ReceiptText className="h-5 w-5" />} />
      </div>

      {/* Finance KPIs (permission-gated on the server) */}
      {data.finance && (
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label={t('dash.kpi.cash')} value={<Money minor={data.finance.cash} decimals={0} />} tone="primary" icon={<Wallet className="h-5 w-5" />} />
          <StatCard label={t('dash.kpi.bank')} value={<Money minor={data.finance.bank} decimals={0} />} tone="info" icon={<Landmark className="h-5 w-5" />} />
          <StatCard label={t('dash.kpi.receivables')} value={<Money minor={data.finance.receivables} decimals={0} />} />
          <StatCard label={t('dash.kpi.farmerPayables')} value={<Money minor={data.finance.farmer_payables} decimals={0} />} tone="warning" />
          <StatCard label={t('dash.kpi.revenueMonth')} value={<Money minor={data.finance.revenue_month} decimals={0} />} tone="primary" />
          <StatCard label={t('dash.kpi.expenseMonth')} value={<Money minor={data.finance.expense_month} decimals={0} />} tone="danger" />
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Revenue / expense chart */}
        {data.finance && (
          <Card className="chart-panel p-5 lg:col-span-2">
            <h3 className="mb-4 font-semibold text-text">{t('dash.chart.revExp')}</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.charts.revExp}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border))" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: 'rgb(var(--c-text-muted))' }} />
                <YAxis tick={{ fontSize: 11, fill: 'rgb(var(--c-text-muted))' }} tickFormatter={(v) => `${(v / 100000).toFixed(0)}k`} />
                <Tooltip
                  contentStyle={{ background: 'rgb(var(--c-surface))', border: '1px solid rgb(var(--c-border))', borderRadius: 8, color: 'rgb(var(--c-text))' }}
                  formatter={(v: number) => formatMoney(v, locale)}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar isAnimationActive={!reducedMotion} animationDuration={450} dataKey="revenue" name={t('dash.revenue')} fill="rgb(var(--chart-1))" radius={[4, 4, 0, 0]} />
                <Bar isAnimationActive={!reducedMotion} animationDuration={450} dataKey="expense" name={t('dash.expense')} fill="rgb(var(--chart-4))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        )}

        {/* Alerts / control center */}
        <Card className="chart-panel p-5">
          <h3 className="mb-4 flex items-center gap-2 font-semibold text-text">
            <AlertTriangle className="h-4 w-4 text-warning" />
            {t('dash.alerts')}
          </h3>
          {data.alerts.length === 0 ? (
            <p className="py-8 text-center text-sm text-text-muted">{t('dash.noAlerts')}</p>
          ) : (
            <ul className="space-y-2">
              {data.alerts.map((a) => (
                <li key={a.type}>
                  <Link to={a.link} className="flex items-center justify-between rounded-control border border-border px-3 py-2.5 text-sm transition-colors duration-fast hover:bg-surface-subtle">
                    <span className="text-text">{t(`alert.${a.type}`) === `alert.${a.type}` ? a.label : t(`alert.${a.type}`)}</span>
                    <span className={`tnum rounded-full px-2 py-0.5 text-xs font-semibold ${a.severity === 'danger' ? 'severity-chip bg-danger/12 text-danger' : a.severity === 'warning' ? 'severity-chip bg-warning/15 text-warning' : 'severity-chip bg-info/12 text-info'}`}>{a.count}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="chart-panel p-5">
          <h3 className="mb-4 font-semibold text-text">{t('dash.chart.projectsByDept')}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart layout="vertical" data={data.charts.projectsByDept} margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--c-border))" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: 'rgb(var(--c-text-muted))' }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: 'rgb(var(--c-text-muted))' }} />
              <Tooltip contentStyle={{ background: 'rgb(var(--c-surface))', border: '1px solid rgb(var(--c-border))', borderRadius: 8 }} />
              <Bar isAnimationActive={!reducedMotion} animationDuration={450} dataKey="value" radius={[0, 4, 4, 0]}>
                {data.charts.projectsByDept.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="chart-panel p-5">
          <h3 className="mb-4 font-semibold text-text">{t('dash.chart.production')}</h3>
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie isAnimationActive={!reducedMotion} animationDuration={450} data={data.charts.productionByCrop} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={(e) => e.name}>
                {data.charts.productionByCrop.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ background: 'rgb(var(--c-surface))', border: '1px solid rgb(var(--c-border))', borderRadius: 8 }} formatter={(v: number) => `${v} kg`} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}

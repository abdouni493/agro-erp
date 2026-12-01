import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Gauge, AlertTriangle, CheckSquare, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { useI18n } from '../i18n';
import { PageHeader, Card, LoadingBlock, EmptyState } from '../components/ui';

interface Alert { type: string; label: string; count: number; severity: string; link: string }
interface Approval { kind: string; label: string; link: string }

const sevClass: Record<string, string> = {
  danger: 'border-danger/30 bg-danger/8 text-danger',
  warning: 'border-warning/30 bg-warning/8 text-warning',
  info: 'border-info/30 bg-info/8 text-info',
};

export function ControlCenter() {
  const { locale } = useI18n();
  const ar = locale === 'ar';
  const { data, isLoading } = useQuery({ queryKey: ['control-center'], queryFn: () => api.get<{ alerts: Alert[]; approvals: Approval[] }>('/control-center') });

  if (isLoading || !data) return <LoadingBlock />;

  return (
    <>
      <PageHeader title={ar ? 'مركز التحكم' : 'Centre de contrôle'} subtitle={ar ? 'التنبيهات والموافقات المعلّقة مع روابط مباشرة' : 'Alertes et approbations en attente, avec liens directs'} icon={<Gauge className="h-6 w-6" />} />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.alerts.map((a) => (
          <Link key={a.type} to={a.link} className={`alert-tile flex items-center justify-between rounded-card border p-4 transition-all duration-fast hover:shadow-sm ${sevClass[a.severity] ?? sevClass.info}`}>
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5" />
              <span className="text-sm font-medium">{a.label}</span>
            </div>
            <div className="flex items-center gap-2"><span className="tnum text-lg font-semibold">{a.count}</span><ArrowRight className="h-4 w-4 rtl:rotate-180" /></div>
          </Link>
        ))}
      </div>

      <Card>
        <div className="flex items-center gap-2 border-b border-border p-4">
          <CheckSquare className="h-5 w-5 text-primary" />
          <h2 className="font-semibold text-text">{ar ? 'في انتظار الموافقة' : 'En attente d’approbation'}</h2>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{data.approvals.length}</span>
        </div>
        {data.approvals.length === 0 ? (
          <EmptyState title={ar ? 'لا شيء قيد الانتظار' : 'Rien en attente'} />
        ) : (
          <ul className="divide-y divide-border">
            {data.approvals.map((ap, i) => (
              <li key={i}>
                <Link to={ap.link} className="flex items-center justify-between p-4 transition-colors hover:bg-surface-subtle/50">
                  <div className="flex items-center gap-3">
                    <span className="rounded bg-surface-subtle px-2 py-0.5 text-xs font-medium text-text-muted">{ap.kind}</span>
                    <span className="text-sm text-text">{ap.label}</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-text-muted rtl:rotate-180" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

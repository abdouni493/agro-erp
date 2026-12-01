import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Phone, MapPin, User } from 'lucide-react';
import { api } from '../api/client';
import { useI18n } from '../i18n';
import { PageHeader, Card, Money, StatusBadge, LoadingBlock, Button } from '../components/ui';

interface Dossier {
  farmer: Record<string, unknown>;
  farms: Record<string, unknown>[];
  contracts: Record<string, unknown>[];
  projects: Record<string, unknown>[];
  visits: Record<string, unknown>[];
  offers: Record<string, unknown>[];
  production: Record<string, unknown>[];
}

type Tab = 'overview' | 'farms' | 'contracts' | 'projects' | 'visits' | 'offers' | 'production';

export function FarmerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<Tab>('overview');
  const { data, isLoading } = useQuery({ queryKey: ['farmer-dossier', id], queryFn: () => api.get<Dossier>(`/farmer-dossier/${id}`) });

  if (isLoading || !data) return <LoadingBlock />;
  const f = data.farmer;

  const tabs: { id: Tab; labelFr: string; labelAr: string; count?: number }[] = [
    { id: 'overview', labelFr: 'Vue générale', labelAr: 'نظرة عامة' },
    { id: 'farms', labelFr: 'Exploitations', labelAr: 'المستثمرات', count: data.farms.length },
    { id: 'contracts', labelFr: 'Contrats', labelAr: 'العقود', count: data.contracts.length },
    { id: 'projects', labelFr: 'Projets', labelAr: 'المشاريع', count: data.projects.length },
    { id: 'visits', labelFr: 'Visites', labelAr: 'الزيارات', count: data.visits.length },
    { id: 'offers', labelFr: 'Offres', labelAr: 'العروض', count: data.offers.length },
    { id: 'production', labelFr: 'Production', labelAr: 'الإنتاج', count: data.production.length },
  ];

  return (
    <>
      <PageHeader
        title={`${f.first_name} ${f.last_name}`}
        subtitle={String(f.reference)}
        icon={<User className="h-6 w-6" />}
        actions={<Button variant="secondary" onClick={() => navigate('/farmers')}><ArrowLeft className="rtl:rotate-180 h-4 w-4" />{t('action.back')}</Button>}
      />

      <Card className="mb-4 flex flex-wrap items-center gap-6 p-5">
        <div className="flex items-center gap-2 text-sm"><StatusBadge status={String(f.status)} /></div>
        {f.phone ? <div className="flex items-center gap-1.5 text-sm text-text-muted"><Phone className="h-4 w-4" />{String(f.phone)}</div> : null}
        {f.wilaya ? <div className="flex items-center gap-1.5 text-sm text-text-muted"><MapPin className="h-4 w-4" />{String(f.wilaya)}{f.commune ? `, ${f.commune}` : ''}</div> : null}
        {f.main_activity ? <div className="text-sm text-text-muted">{String(f.main_activity)}</div> : null}
      </Card>

      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-1 border-b border-border">
        {tabs.map((tb) => (
          <button
            key={tb.id}
            onClick={() => setTab(tb.id)}
            className={`relative px-4 py-2.5 text-sm font-medium transition-colors duration-fast ${tab === tb.id ? 'text-primary' : 'text-text-muted hover:text-text'}`}
          >
            {locale === 'ar' ? tb.labelAr : tb.labelFr}
            {tb.count != null && <span className="ms-1.5 tnum rounded-full bg-surface-subtle px-1.5 text-xs">{tb.count}</span>}
            {tab === tb.id && <span className="absolute inset-x-0 -bottom-px h-1 rounded-full bg-brand" />}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-text">{locale === 'ar' ? 'المعلومات' : 'Informations'}</h3>
            <InfoRow label={locale === 'ar' ? 'النشاط' : 'Activité'} value={String(f.main_activity ?? '—')} />
            <InfoRow label={locale === 'ar' ? 'الخبرة' : 'Expérience'} value={`${f.experience_years ?? '—'} ans`} />
            <InfoRow label={locale === 'ar' ? 'الفئة' : 'Catégorie'} value={String(f.category ?? '—')} />
            <InfoRow label="E-mail" value={String(f.email ?? '—')} />
          </Card>
          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-text">{t('portal.expectedProduction')}</h3>
            <div className="text-3xl font-semibold tnum text-primary">
              {data.production.reduce((a, p) => a + Number(p.expected_yield_kg ?? 0), 0).toLocaleString()} kg
            </div>
            <div className="mt-2 text-sm text-text-muted">{data.contracts.length} contrats · {data.projects.length} projets · {data.farms.length} exploitations</div>
          </Card>
        </div>
      )}

      {tab === 'farms' && <SimpleTable rows={data.farms} cols={[['reference', 'Réf'], ['name', 'Nom'], ['wilaya', 'Wilaya']]} money={[]} />}
      {tab === 'contracts' && <SimpleTable rows={data.contracts} cols={[['reference', 'Réf'], ['title', 'Titre'], ['contract_type', 'Type']]} money={['value_minor']} status />}
      {tab === 'projects' && <SimpleTable rows={data.projects} cols={[['reference', 'Réf'], ['title', 'Projet'], ['progress', '%']]} money={[]} status />}
      {tab === 'visits' && <SimpleTable rows={data.visits} cols={[['reference', 'Réf'], ['purpose', 'Objet'], ['scheduled_at', 'Date']]} money={[]} status />}
      {tab === 'offers' && <SimpleTable rows={data.offers} cols={[['reference', 'Réf'], ['label', 'Produit'], ['quantity', 'Qté']]} money={['proposed_price_minor']} status />}
      {tab === 'production' && <SimpleTable rows={data.production} cols={[['reference', 'Réf'], ['crop_type', 'Culture'], ['expected_yield_kg', 'Prévu (kg)'], ['actual_yield_kg', 'Réel (kg)']]} money={[]} status />}
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-border/50 py-2 text-sm last:border-0">
      <span className="text-text-muted">{label}</span>
      <span className="text-text">{value}</span>
    </div>
  );
}

function SimpleTable({ rows, cols, money, status }: { rows: Record<string, unknown>[]; cols: [string, string][]; money: string[]; status?: boolean }) {
  const { t } = useI18n();
  if (rows.length === 0) return <Card className="p-8 text-center text-sm text-text-muted">{t('common.noResults')}</Card>;
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-surface-subtle/50 text-xs uppercase text-text-muted">
            {cols.map(([, h]) => <th key={h} className="px-4 py-2.5 text-start font-medium">{h}</th>)}
            {money.map((m) => <th key={m} className="px-4 py-2.5 text-end font-medium">Montant</th>)}
            {status && <th className="px-4 py-2.5 text-start font-medium">Statut</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-border/50 last:border-0">
              {cols.map(([k]) => <td key={k} className="px-4 py-2.5">{String(r[k] ?? '—')}</td>)}
              {money.map((m) => <td key={m} className="px-4 py-2.5 text-end"><Money minor={Number(r[m] ?? 0)} /></td>)}
              {status && <td className="px-4 py-2.5"><StatusBadge status={String(r.status ?? '')} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

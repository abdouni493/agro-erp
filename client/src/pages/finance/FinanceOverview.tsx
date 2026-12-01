import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Wallet, Landmark, ArrowDownLeft, ArrowUpRight, HandCoins, Banknote } from 'lucide-react';
import { api } from '../../api/client';
import { useI18n } from '../../i18n';
import { PageHeader, StatCard, Card, Money, LoadingBlock } from '../../components/ui';

interface Overview {
  asOf: string;
  period: { from: string; to: string };
  treasury: { cash: number; bank: number; total: number };
  receivables: number;
  supplierPayables: number;
  farmerPayables: number;
  periodFlows: { totalIncome: number; commissionIncome: number; salesIncome: number; serviceIncome: number; totalExpense: number; operatingExpense: number; cogs: number; bankFees: number };
}

export function FinanceOverview() {
  const { t } = useI18n();
  const { data, isLoading } = useQuery({ queryKey: ['finance-overview'], queryFn: () => api.get<Overview>('/finance/overview') });
  if (isLoading || !data) return <LoadingBlock />;

  return (
    <>
      <PageHeader title={t('finance.title')} subtitle={`${t('finance.asOf')} ${data.asOf}`} icon={<Wallet className="h-6 w-6" />} />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="treasury-card p-5">
          <span className="text-sm text-text-muted">{t('finance.treasury')}</span>
          <div className="mt-1 text-3xl font-semibold text-primary"><Money minor={data.treasury.total} /></div>
          <div className="mt-3 flex flex-wrap gap-4 text-sm">
            <span className="flex items-center gap-1.5 text-text-muted"><Wallet className="h-4 w-4" /> {t('finance.cash')}: <Money minor={data.treasury.cash} className="text-text" /></span>
            <span className="flex items-center gap-1.5 text-text-muted"><Landmark className="h-4 w-4" /> {t('finance.bank')}: <Money minor={data.treasury.bank} className="text-text" /></span>
          </div>
        </Card>
        <StatCard label={t('finance.receivables')} value={<Money minor={data.receivables} />} icon={<ArrowDownLeft className="h-5 w-5" />} tone="info" />
        <StatCard label={t('finance.farmerPayables')} value={<Money minor={data.farmerPayables} />} icon={<HandCoins className="h-5 w-5" />} tone="warning" hint={`${t('finance.supplierPayables')}: `} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-text">{t('finance.periodIncome')}</h3>
          <Row label="Commissions" value={data.periodFlows.commissionIncome} />
          <Row label="Ventes" value={data.periodFlows.salesIncome} />
          <Row label="Services" value={data.periodFlows.serviceIncome} />
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2 font-semibold">
            <span>{t('common.total')}</span>
            <Money minor={data.periodFlows.totalIncome} className="text-success" />
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-text">{t('finance.periodExpense')}</h3>
          <Row label="Exploitation" value={data.periodFlows.operatingExpense} />
          <Row label="Coût marchandises" value={data.periodFlows.cogs} />
          <Row label="Frais bancaires" value={data.periodFlows.bankFees} />
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2 font-semibold">
            <span>{t('common.total')}</span>
            <Money minor={data.periodFlows.totalExpense} className="text-danger" />
          </div>
        </Card>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/finance/cash" className="btn-secondary"><Banknote className="h-4 w-4" />{t('finance.cash')}</Link>
        <Link to="/finance/bank" className="btn-secondary"><Landmark className="h-4 w-4" />{t('finance.bank')}</Link>
        <Link to="/finance/settlements" className="btn-secondary"><HandCoins className="h-4 w-4" />{t('finance.settlements')}</Link>
      </div>
      <p className="mt-4 text-xs text-text-muted">
        <ArrowUpRight className="me-1 inline h-3 w-3" />
        Les soldes sont calculés à partir des écritures comptabilisées (partie double). Un transfert interne ne génère ni revenu ni dépense.
      </p>
    </>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-text-muted">{label}</span>
      <Money minor={value} />
    </div>
  );
}

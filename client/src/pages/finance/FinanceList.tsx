import { useQuery } from '@tanstack/react-query';
import { ReceiptText, TrendingDown, PiggyBank } from 'lucide-react';
import { api } from '../../api/client';
import { useI18n } from '../../i18n';
import { PageHeader, Money, StatusBadge, LoadingBlock } from '../../components/ui';
import { DataTable, type Column } from '../../components/DataTable';

type Kind = 'invoices' | 'expenses' | 'budgets';

const META: Record<Kind, { endpoint: string; titleFr: string; titleAr: string; icon: JSX.Element; columns: Column<{ id: number }>[] }> = {
  invoices: {
    endpoint: '/finance/invoices',
    titleFr: 'Factures',
    titleAr: 'الفواتير',
    icon: <ReceiptText className="h-6 w-6" />,
    columns: [
      { key: 'reference', header: 'Référence' },
      { key: 'counterparty', header: 'Tiers' },
      { key: 'issue_date', header: 'Émise le' },
      { key: 'due_date', header: 'Échéance' },
      { key: 'total_minor', header: 'Total', align: 'end', render: (r) => <Money minor={(r as unknown as Record<string, number>).total_minor} /> },
      { key: 'paid_minor', header: 'Payé', align: 'end', render: (r) => <Money minor={(r as unknown as Record<string, number>).paid_minor} /> },
      { key: 'outstanding_minor', header: 'Reste dû', align: 'end', render: (r) => <Money minor={(r as unknown as Record<string, number>).outstanding_minor} className="font-medium" /> },
      { key: 'status', header: 'Statut', render: (r) => <StatusBadge status={(r as unknown as Record<string, string>).status} /> },
    ],
  },
  expenses: {
    endpoint: '/finance/expenses',
    titleFr: 'Dépenses',
    titleAr: 'المصاريف',
    icon: <TrendingDown className="h-6 w-6" />,
    columns: [
      { key: 'reference', header: 'Référence' },
      { key: 'category', header: 'Catégorie' },
      { key: 'beneficiary', header: 'Bénéficiaire' },
      { key: 'expense_date', header: 'Date' },
      { key: 'amount_minor', header: 'Montant', align: 'end', render: (r) => <Money minor={(r as unknown as Record<string, number>).amount_minor} /> },
      { key: 'status', header: 'Statut', render: (r) => <StatusBadge status={(r as unknown as Record<string, string>).status} /> },
    ],
  },
  budgets: {
    endpoint: '/finance/budgets',
    titleFr: 'Budgets',
    titleAr: 'الميزانيات',
    icon: <PiggyBank className="h-6 w-6" />,
    columns: [
      { key: 'reference', header: 'Référence' },
      { key: 'name', header: 'Nom' },
      { key: 'department', header: 'Département' },
      { key: 'planned_minor', header: 'Prévu', align: 'end', render: (r) => <Money minor={(r as unknown as Record<string, number>).planned_minor} /> },
      { key: 'actual_minor', header: 'Réalisé', align: 'end', render: (r) => <Money minor={(r as unknown as Record<string, number>).actual_minor} /> },
      { key: 'remaining_minor', header: 'Restant', align: 'end', render: (r) => <Money minor={(r as unknown as Record<string, number>).remaining_minor} className="font-medium" /> },
    ],
  },
};

export function FinanceList({ kind }: { kind: Kind }) {
  const { locale } = useI18n();
  const meta = META[kind];
  const { data, isLoading } = useQuery({ queryKey: ['finance-list', kind], queryFn: () => api.get<{ rows: { id: number }[] }>(meta.endpoint) });

  return (
    <>
      <PageHeader title={locale === 'ar' ? meta.titleAr : meta.titleFr} icon={meta.icon} />
      {isLoading ? <LoadingBlock /> : <DataTable columns={meta.columns} rows={data?.rows ?? []} />}
    </>
  );
}

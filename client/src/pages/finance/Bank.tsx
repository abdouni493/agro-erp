import { useQuery } from '@tanstack/react-query';
import { Landmark } from 'lucide-react';
import { api } from '../../api/client';
import { useI18n } from '../../i18n';
import { PageHeader, Card, Money, LoadingBlock } from '../../components/ui';

interface Bank {
  id: number;
  reference: string;
  label: string;
  bank_name: string;
  book_balance_minor: number;
  statement_balance_minor: number;
  status: string;
}

export function Bank() {
  const { t } = useI18n();
  const { data, isLoading } = useQuery({ queryKey: ['bank'], queryFn: () => api.get<{ rows: Bank[] }>('/finance/bank') });
  if (isLoading || !data) return <LoadingBlock />;

  return (
    <>
      <PageHeader title={t('finance.bank')} icon={<Landmark className="h-6 w-6" />} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data.rows.map((b) => (
          <Card key={b.id} className="bank-card p-5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-text">{b.label}</span>
              <span className="rounded bg-info/10 px-2 py-0.5 text-xs text-info">{b.bank_name}</span>
            </div>
            <div className="mt-3 grid sm:grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-text-muted">{t('finance.bookBalance')}</div>
                <div className="text-xl font-semibold"><Money minor={b.book_balance_minor} /></div>
              </div>
              <div>
                <div className="text-xs text-text-muted">{t('finance.statementBalance')}</div>
                <div className="text-xl font-semibold text-text-muted"><Money minor={b.statement_balance_minor} /></div>
              </div>
            </div>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-xs text-text-muted">Le solde comptable (ERP) peut différer du solde relevé tant que le rapprochement bancaire n’est pas effectué.</p>
    </>
  );
}

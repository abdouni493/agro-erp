import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Minus } from 'lucide-react';
import { api, ApiError } from '../../api/client';
import { useI18n } from '../../i18n';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader, Card, Money, Button, Drawer, Field, Input, LoadingBlock, useToast } from '../../components/ui';

interface JournalLine {
  id: number;
  reference: string;
  posting_date: string;
  description: string;
  debit_minor: number;
  credit_minor: number;
  running_balance_minor: number;
}
interface CashDetail {
  register: { id: number; reference: string; label: string; location: string; balance_minor: number };
  journal: JournalLine[];
}

export function CaisseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useI18n();
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const { data, isLoading } = useQuery({ queryKey: ['cash', id], queryFn: () => api.get<CashDetail>(`/finance/cash/${id}`) });
  const [modal, setModal] = useState<'receipt' | 'expense' | null>(null);
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    setSubmitting(true);
    try {
      await api.post(`/finance/cash/${id}/${modal}`, { amount_minor: Math.round(Number(amount) * 100), description: desc });
      toast.push(t('common.saved'));
      setModal(null);
      setAmount('');
      setDesc('');
      void qc.invalidateQueries({ queryKey: ['cash', id] });
      void qc.invalidateQueries({ queryKey: ['cash'] });
      void qc.invalidateQueries({ queryKey: ['finance-overview'] });
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !data) return <LoadingBlock />;
  const r = data.register;

  return (
    <>
      <PageHeader
        title={r.label}
        subtitle={r.reference}
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => navigate('/finance/cash')}><ArrowLeft className="h-4 w-4" />{t('action.back')}</Button>
            {can('finance_cash.create') && (
              <>
                <Button variant="primary" onClick={() => setModal('receipt')}><Plus className="h-4 w-4" />{t('finance.receipt')}</Button>
                <Button variant="secondary" onClick={() => setModal('expense')}><Minus className="h-4 w-4" />{t('finance.expense')}</Button>
              </>
            )}
          </div>
        }
      />

      <Card className="treasury-card mb-4 p-5">
        <span className="text-sm text-text-muted">{t('finance.balance')}</span>
        <div className="text-3xl font-semibold text-primary"><Money minor={r.balance_minor} /></div>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-4 py-3 font-semibold text-text">{t('finance.journal')}</div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-subtle/50 text-xs uppercase text-text-muted">
                <th className="px-4 py-2.5 text-start font-medium">{t('common.date')}</th>
                <th className="px-4 py-2.5 text-start font-medium">{t('common.reference')}</th>
                <th className="px-4 py-2.5 text-start font-medium">{t('common.name')}</th>
                <th className="px-4 py-2.5 text-end font-medium">{t('finance.debit')}</th>
                <th className="px-4 py-2.5 text-end font-medium">{t('finance.credit')}</th>
                <th className="px-4 py-2.5 text-end font-medium">{t('finance.runningBalance')}</th>
              </tr>
            </thead>
            <tbody>
              {data.journal.map((l) => (
                <tr key={l.id} className="border-b border-border/50 last:border-0">
                  <td className="px-4 py-2.5 text-text-muted">{l.posting_date}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{l.reference}</td>
                  <td className="px-4 py-2.5">{l.description}</td>
                  <td className="px-4 py-2.5 text-end">{l.debit_minor ? <Money minor={l.debit_minor} className="text-success" /> : '—'}</td>
                  <td className="px-4 py-2.5 text-end">{l.credit_minor ? <Money minor={l.credit_minor} className="text-danger" /> : '—'}</td>
                  <td className="px-4 py-2.5 text-end font-medium"><Money minor={l.running_balance_minor} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Drawer
        open={modal !== null}
        onClose={() => setModal(null)}
        title={modal === 'receipt' ? t('finance.receipt') : t('finance.expense')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModal(null)}>{t('action.cancel')}</Button>
            <Button variant="primary" loading={submitting} onClick={submit}>{t('action.confirm')}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label={t('common.amount')} required><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus /></Field>
          <Field label={t('common.name')}><Input value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
        </div>
      </Drawer>
    </>
  );
}

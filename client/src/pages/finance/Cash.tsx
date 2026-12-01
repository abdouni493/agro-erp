import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Banknote, ArrowLeftRight } from 'lucide-react';
import { api, ApiError } from '../../api/client';
import { useI18n } from '../../i18n';
import { useAuth } from '../../auth/AuthContext';
import { useLookups } from '../../api/hooks';
import { PageHeader, Card, Money, Button, Drawer, Field, Input, Select, LoadingBlock, useToast } from '../../components/ui';

interface Register {
  id: number;
  reference: string;
  label: string;
  location: string;
  balance_minor: number;
  status: string;
}

export function Cash() {
  const { t, locale } = useI18n();
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: lookups } = useLookups();
  const [transferOpen, setTransferOpen] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['cash'], queryFn: () => api.get<{ rows: Register[] }>('/finance/cash') });

  const [tf, setTf] = useState({ from_type: 'cash', from_id: '', to_type: 'bank', to_id: '', amount: '', fee: '' });
  const [submitting, setSubmitting] = useState(false);

  const doTransfer = async () => {
    setSubmitting(true);
    try {
      await api.post('/finance/transfer', {
        from_type: tf.from_type,
        from_id: Number(tf.from_id),
        to_type: tf.to_type,
        to_id: Number(tf.to_id),
        amount_minor: Math.round(Number(tf.amount) * 100),
        fee_minor: tf.fee ? Math.round(Number(tf.fee) * 100) : 0,
      });
      toast.push(t('common.saved'));
      setTransferOpen(false);
      void qc.invalidateQueries({ queryKey: ['cash'] });
      void qc.invalidateQueries({ queryKey: ['finance-overview'] });
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading || !data) return <LoadingBlock />;

  return (
    <>
      <PageHeader
        title={t('finance.cash')}
        icon={<Banknote className="h-6 w-6" />}
        actions={can('finance_cash.create') && <Button variant="primary" onClick={() => setTransferOpen(true)}><ArrowLeftRight className="h-4 w-4" />{t('finance.transfer')}</Button>}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.rows.map((r) => (
          <Link key={r.id} to={`/finance/cash/${r.id}`} className="treasury-card card p-5 transition-all duration-fast hover:border-primary hover:shadow-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-text">{r.label}</span>
              <span className="rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">{r.reference}</span>
            </div>
            <div className="mt-3 text-2xl font-semibold"><Money minor={r.balance_minor} /></div>
            <div className="mt-1 text-xs text-text-muted">{r.location}</div>
          </Link>
        ))}
      </div>

      <Drawer
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title={t('finance.transfer')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>{t('action.cancel')}</Button>
            <Button variant="primary" loading={submitting} onClick={doTransfer}>{t('action.confirm')}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('finance.source')}>
              <Select value={tf.from_type} onChange={(e) => setTf({ ...tf, from_type: e.target.value, from_id: '' })}>
                <option value="cash">{t('finance.cash')}</option>
                <option value="bank">{t('finance.bank')}</option>
              </Select>
            </Field>
            <Field label="&nbsp;">
              <Select value={tf.from_id} onChange={(e) => setTf({ ...tf, from_id: e.target.value })}>
                <option value="">—</option>
                {(tf.from_type === 'cash' ? lookups?.cashRegisters : lookups?.bankAccounts)?.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('finance.destination')}>
              <Select value={tf.to_type} onChange={(e) => setTf({ ...tf, to_type: e.target.value, to_id: '' })}>
                <option value="cash">{t('finance.cash')}</option>
                <option value="bank">{t('finance.bank')}</option>
              </Select>
            </Field>
            <Field label="&nbsp;">
              <Select value={tf.to_id} onChange={(e) => setTf({ ...tf, to_id: e.target.value })}>
                <option value="">—</option>
                {(tf.to_type === 'cash' ? lookups?.cashRegisters : lookups?.bankAccounts)?.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </Select>
            </Field>
          </div>
          <Field label={t('common.amount')}><Input type="number" step="0.01" value={tf.amount} onChange={(e) => setTf({ ...tf, amount: e.target.value })} /></Field>
          <Field label={t('finance.fees')} hint={locale === 'ar' ? 'رسوم بنكية (اختياري)' : 'Frais bancaires (facultatif)'}><Input type="number" step="0.01" value={tf.fee} onChange={(e) => setTf({ ...tf, fee: e.target.value })} /></Field>
          <p className="rounded-control bg-info/8 px-3 py-2 text-xs text-text-muted">
            Un transfert interne déplace la trésorerie sans créer de revenu ni de dépense. Le total de trésorerie reste inchangé (hors frais).
          </p>
        </div>
      </Drawer>
    </>
  );
}

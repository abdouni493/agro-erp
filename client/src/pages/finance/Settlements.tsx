import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { HandCoins, Check, Wallet } from 'lucide-react';
import { api, ApiError } from '../../api/client';
import { useI18n } from '../../i18n';
import { useAuth } from '../../auth/AuthContext';
import { useLookups } from '../../api/hooks';
import { PageHeader, Card, Money, Button, Drawer, Field, Input, Select, StatusBadge, LoadingBlock, useToast } from '../../components/ui';
import { DataTable, type Column } from '../../components/DataTable';

interface Settlement {
  id: number;
  reference: string;
  farmer_name: string;
  farmer_ref: string;
  gross_minor: number;
  commission_minor: number;
  net_payable_minor: number;
  paid_minor: number;
  status: string;
}

export function Settlements() {
  const { t, locale } = useI18n();
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: lookups } = useLookups();
  const { data, isLoading } = useQuery({ queryKey: ['settlements'], queryFn: () => api.get<{ rows: Settlement[] }>('/finance/settlements') });
  const [buildOpen, setBuildOpen] = useState(false);
  const [farmerId, setFarmerId] = useState('');
  const [rate, setRate] = useState('8');
  const [payModal, setPayModal] = useState<Settlement | null>(null);
  const [payType, setPayType] = useState('cash');
  const [payAccount, setPayAccount] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['settlements'] });
    void qc.invalidateQueries({ queryKey: ['finance-overview'] });
  };

  const build = async () => {
    setBusy(true);
    try {
      await api.post('/finance/settlements/build', { farmer_id: Number(farmerId), commission_rate: Number(rate) / 100 });
      toast.push(t('common.saved'));
      setBuildOpen(false);
      refresh();
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const approve = async (s: Settlement) => {
    try {
      await api.post(`/finance/settlements/${s.id}/approve`);
      toast.push(t('common.saved'));
      refresh();
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    }
  };

  const pay = async () => {
    if (!payModal) return;
    setBusy(true);
    try {
      await api.post(`/finance/settlements/${payModal.id}/pay`, {
        account_type: payType,
        cash_register_id: payType === 'cash' ? Number(payAccount) : undefined,
        bank_account_id: payType === 'bank' ? Number(payAccount) : undefined,
      });
      toast.push(t('common.saved'));
      setPayModal(null);
      setPayAccount('');
      refresh();
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const columns: Column<Settlement>[] = [
    { key: 'reference', header: t('common.reference') },
    { key: 'farmer', header: locale === 'ar' ? 'الفلاح' : 'Agriculteur', render: (r) => `${r.farmer_name} (${r.farmer_ref})` },
    { key: 'gross_minor', header: t('finance.gross'), align: 'end', render: (r) => <Money minor={r.gross_minor} /> },
    { key: 'commission_minor', header: t('finance.commission'), align: 'end', render: (r) => <Money minor={r.commission_minor} /> },
    { key: 'net_payable_minor', header: t('finance.netPayable'), align: 'end', render: (r) => <Money minor={r.net_payable_minor} className="font-medium" /> },
    { key: 'status', header: t('common.status'), render: (r) => <StatusBadge status={r.status} /> },
  ];

  if (isLoading || !data) return <LoadingBlock />;

  return (
    <>
      <PageHeader
        title={t('finance.settlements')}
        icon={<HandCoins className="h-6 w-6" />}
        actions={can('finance_settlements.create') && <Button variant="primary" onClick={() => setBuildOpen(true)}><HandCoins className="h-4 w-4" />{locale === 'ar' ? 'تسوية جديدة' : 'Nouveau règlement'}</Button>}
      />

      <Card className="mb-4 bg-info/5 p-4 text-sm text-text-muted">
        Modèle d’intermédiation (agence) : les fonds encaissés pour le compte de l’agriculteur sont une <strong>dette</strong> (pas un revenu). La commission est le seul produit reconnu par la société.
      </Card>

      <DataTable
        columns={columns}
        rows={data.rows}
        rowActions={(s) => (
          <>
            {s.status === 'brouillon' && can('finance_settlements.approve') && (
              <button className="btn-ghost p-1.5 text-success" onClick={() => approve(s)} title={locale === 'ar' ? 'اعتماد' : 'Approuver'}>
                <Check className="h-4 w-4" />
              </button>
            )}
            {s.status === 'approuve' && can('finance_settlements.approve') && (
              <button className="btn-secondary px-2 py-1 text-xs" onClick={() => setPayModal(s)} title={t('finance.paid')}>
                <Wallet className="h-3.5 w-3.5" />
                {t('finance.paid')}
              </button>
            )}
          </>
        )}
      />

      <Drawer open={buildOpen} onClose={() => setBuildOpen(false)} title={locale === 'ar' ? 'تسوية جديدة' : 'Nouveau règlement'}
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setBuildOpen(false)}>{t('action.cancel')}</Button><Button variant="primary" loading={busy} onClick={build}>{t('action.create')}</Button></div>}>
        <div className="space-y-4">
          <Field label={locale === 'ar' ? 'معرف الفلاح' : 'Agriculteur (ID)'} hint="ID de l’agriculteur à régler"><Input type="number" value={farmerId} onChange={(e) => setFarmerId(e.target.value)} /></Field>
          <Field label={`${t('finance.commission')} (%)`}><Input type="number" step="0.5" value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
          <p className="text-xs text-text-muted">Le règlement agrège les allocations confirmées et non encore réglées de cet agriculteur. Une allocation ne peut être réglée qu’une seule fois.</p>
        </div>
      </Drawer>

      <Drawer open={payModal !== null} onClose={() => setPayModal(null)} title={`${t('finance.paid')} — ${payModal?.reference}`}
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setPayModal(null)}>{t('action.cancel')}</Button><Button variant="primary" loading={busy} onClick={pay}>{t('action.confirm')}</Button></div>}>
        <div className="space-y-4">
          <div className="rounded-control bg-surface-subtle p-3 text-sm">
            {t('finance.netPayable')}: <Money minor={payModal?.net_payable_minor ?? 0} className="font-semibold" />
          </div>
          <Field label={locale === 'ar' ? 'الحساب' : 'Compte de paiement'}>
            <Select value={payType} onChange={(e) => { setPayType(e.target.value); setPayAccount(''); }}>
              <option value="cash">{t('finance.cash')}</option>
              <option value="bank">{t('finance.bank')}</option>
            </Select>
          </Field>
          <Field label="&nbsp;">
            <Select value={payAccount} onChange={(e) => setPayAccount(e.target.value)}>
              <option value="">—</option>
              {(payType === 'cash' ? lookups?.cashRegisters : lookups?.bankAccounts)?.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </Select>
          </Field>
        </div>
      </Drawer>
    </>
  );
}

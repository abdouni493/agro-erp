import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ReceiptText, Plus, Trash2, Wallet } from 'lucide-react';
import { api, ApiError } from '../../api/client';
import { useI18n } from '../../i18n';
import { useAuth } from '../../auth/AuthContext';
import { PageHeader, Money, StatusBadge, Button, Drawer, Field, Input, Select, useToast } from '../../components/ui';
import { DataTable, type Column } from '../../components/DataTable';

interface Line {
  label: string;
  quantity: number;
  unit: string;
  unit_price_minor: number;
  line_total_minor: number;
}
interface Payment {
  date: string;
  amount_minor: number;
  method: string;
}
interface Invoice {
  id: number;
  reference: string;
  counterparty: string;
  issue_date: string;
  due_date: string;
  subtotal_minor: number;
  tax_rate: number;
  tax_minor: number;
  total_minor: number;
  paid_minor: number;
  outstanding_minor: number;
  status: string;
  lines: Line[];
  payments: Payment[];
}

type DraftLine = { label: string; quantity: string; unit: string; unit_price: string };
const emptyLine = (): DraftLine => ({ label: '', quantity: '', unit: 'u', unit_price: '' });

export function Invoices() {
  const { t, locale } = useI18n();
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const ar = locale === 'ar';

  const { data, isLoading } = useQuery({ queryKey: ['finance-invoices'], queryFn: () => api.get<{ rows: Invoice[] }>('/finance/invoices') });

  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState<Invoice | null>(null);
  const [payFor, setPayFor] = useState<Invoice | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // --- Create form state ---
  const today = new Date().toISOString().slice(0, 10);
  const [head, setHead] = useState({ counterparty: '', issue_date: today, due_date: '', tax_rate: '0' });
  const [lines, setLines] = useState<DraftLine[]>([emptyLine()]);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});

  const resetForm = () => {
    setHead({ counterparty: '', issue_date: today, due_date: '', tax_rate: '0' });
    setLines([emptyLine()]);
    setFieldErr({});
  };

  const lineTotal = (l: DraftLine) => Math.round(Number(l.quantity || 0) * Math.round(Number(l.unit_price || 0) * 100));
  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const taxRate = Math.max(0, Number(head.tax_rate || 0)) / 100;
  const taxMinor = Math.round(subtotal * taxRate);
  const grandTotal = subtotal + taxMinor;

  const createInvoice = async () => {
    setSubmitting(true);
    setFieldErr({});
    try {
      await api.post('/finance/invoices', {
        counterparty: head.counterparty,
        issue_date: head.issue_date,
        due_date: head.due_date,
        tax_rate: taxRate,
        lines: lines.map((l) => ({ label: l.label, quantity: Number(l.quantity || 0), unit: l.unit, unit_price_minor: Math.round(Number(l.unit_price || 0) * 100) })),
      });
      toast.push(t('common.saved'));
      setCreateOpen(false);
      resetForm();
      void qc.invalidateQueries({ queryKey: ['finance-invoices'] });
      void qc.invalidateQueries({ queryKey: ['finance-overview'] });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setFieldErr(err.fields);
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('virement');
  const [payErr, setPayErr] = useState('');

  const openPay = (inv: Invoice) => {
    setPayFor(inv);
    setPayAmount(String((inv.outstanding_minor / 100).toFixed(2)));
    setPayMethod('virement');
    setPayErr('');
  };

  const recordPayment = async () => {
    if (!payFor) return;
    setSubmitting(true);
    setPayErr('');
    try {
      await api.post<Invoice>(`/finance/invoices/${payFor.id}/payment`, {
        amount_minor: Math.round(Number(payAmount || 0) * 100),
        method: payMethod,
      });
      toast.push(t('common.saved'));
      setPayFor(null);
      void qc.invalidateQueries({ queryKey: ['finance-invoices'] });
      void qc.invalidateQueries({ queryKey: ['finance-overview'] });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : t('common.error');
      setPayErr(msg);
      toast.push(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column<Invoice>[] = [
    { key: 'reference', header: ar ? 'المرجع' : 'Référence' },
    { key: 'counterparty', header: ar ? 'الطرف' : 'Tiers' },
    { key: 'issue_date', header: ar ? 'تاريخ الإصدار' : 'Émise le' },
    { key: 'due_date', header: ar ? 'الاستحقاق' : 'Échéance' },
    { key: 'total_minor', header: t('common.total'), align: 'end', render: (r) => <Money minor={r.total_minor} /> },
    { key: 'paid_minor', header: ar ? 'مدفوع' : 'Payé', align: 'end', render: (r) => <Money minor={r.paid_minor} /> },
    { key: 'outstanding_minor', header: ar ? 'الباقي' : 'Reste dû', align: 'end', render: (r) => <Money minor={r.outstanding_minor} className="font-medium" /> },
    { key: 'status', header: t('common.status'), render: (r) => <StatusBadge status={r.status} /> },
  ];

  const canCreate = can('finance_invoices.create');
  const canPay = can('finance_invoices.update') || can('finance_invoices.create');

  return (
    <>
      <PageHeader
        title={ar ? 'الفواتير' : 'Factures'}
        icon={<ReceiptText className="h-6 w-6" />}
        actions={canCreate && <Button variant="primary" onClick={() => { resetForm(); setCreateOpen(true); }}><Plus className="h-4 w-4" />{ar ? 'فاتورة جديدة' : 'Nouvelle facture'}</Button>}
      />
      <DataTable
        columns={columns}
        rows={data?.rows ?? []}
        loading={isLoading}
        onRowClick={(r) => setDetail(r)}
        rowActions={(r) =>
          canPay && r.outstanding_minor > 0 ? (
            <Button variant="secondary" onClick={() => openPay(r)}><Wallet className="h-4 w-4" />{ar ? 'تحصيل' : 'Encaisser'}</Button>
          ) : null
        }
      />

      {/* --- Create invoice --- */}
      <Drawer
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={ar ? 'فاتورة جديدة' : 'Nouvelle facture'}
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>{t('action.cancel')}</Button>
            <Button variant="primary" loading={submitting} onClick={createInvoice}>{t('action.create')}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label={ar ? 'الطرف (العميل)' : 'Tiers (client)'} required error={fieldErr.counterparty}>
            <Input value={head.counterparty} onChange={(e) => setHead({ ...head, counterparty: e.target.value })} placeholder={ar ? 'اسم العميل' : 'Nom du client'} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={ar ? 'تاريخ الإصدار' : 'Date d’émission'}><Input type="date" value={head.issue_date} onChange={(e) => setHead({ ...head, issue_date: e.target.value })} /></Field>
            <Field label={ar ? 'الاستحقاق' : 'Échéance'}><Input type="date" value={head.due_date} onChange={(e) => setHead({ ...head, due_date: e.target.value })} /></Field>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-sm font-medium text-text">{ar ? 'السطور' : 'Lignes'}</span>
              <Button variant="secondary" onClick={() => setLines([...lines, emptyLine()])}><Plus className="h-4 w-4" />{ar ? 'سطر' : 'Ligne'}</Button>
            </div>
            {fieldErr.lines && <p className="mb-2 text-xs text-danger">{fieldErr.lines}</p>}
            <div className="space-y-2">
              {lines.map((l, i) => (
                <div key={i} className="grid grid-cols-12 items-center gap-2 rounded-control border border-border p-2">
                  <input className="input-base col-span-12 sm:col-span-4" placeholder={ar ? 'الوصف' : 'Désignation'} value={l.label} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                  <input className="input-base col-span-3 sm:col-span-2 text-end" type="number" step="any" placeholder={ar ? 'كمية' : 'Qté'} value={l.quantity} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))} />
                  <input className="input-base col-span-4 sm:col-span-3 text-end" type="number" step="0.01" placeholder={ar ? 'سعر الوحدة' : 'Prix unit.'} value={l.unit_price} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, unit_price: e.target.value } : x)))} />
                  <div className="col-span-4 sm:col-span-2 text-end text-xs tabular-nums text-text-muted"><Money minor={lineTotal(l)} /></div>
                  <button type="button" className="col-span-1 flex justify-center text-text-muted hover:text-danger" onClick={() => setLines(lines.length > 1 ? lines.filter((_, j) => j !== i) : [emptyLine()])} aria-label={t('action.delete')}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 items-end gap-3">
            <Field label={ar ? 'نسبة الضريبة (%)' : 'TVA (%)'}><Input type="number" step="0.01" value={head.tax_rate} onChange={(e) => setHead({ ...head, tax_rate: e.target.value })} /></Field>
            <div className="rounded-control bg-surface-subtle p-3 text-sm">
              <div className="flex justify-between text-text-muted"><span>{ar ? 'المجموع الفرعي' : 'Sous-total'}</span><Money minor={subtotal} /></div>
              <div className="flex justify-between text-text-muted"><span>{ar ? 'الضريبة' : 'TVA'}</span><Money minor={taxMinor} /></div>
              <div className="mt-1 flex justify-between border-t border-border pt-1 font-semibold text-text"><span>{t('common.total')}</span><Money minor={grandTotal} /></div>
            </div>
          </div>
          <p className="rounded-control bg-info/8 px-3 py-2 text-xs text-text-muted">
            {ar ? 'يُحتسب المجموع من السطور على الخادم. الفاتورة تُنشأ بحالة «صادرة».' : 'Le total est calculé à partir des lignes côté serveur. La facture est créée au statut « Émise ».'}
          </p>
        </div>
      </Drawer>

      {/* --- Record payment --- */}
      <Drawer
        open={!!payFor}
        onClose={() => setPayFor(null)}
        title={ar ? 'تحصيل دفعة' : 'Encaisser un paiement'}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPayFor(null)}>{t('action.cancel')}</Button>
            <Button variant="primary" loading={submitting} onClick={recordPayment}>{t('action.confirm')}</Button>
          </div>
        }
      >
        {payFor && (
          <div className="space-y-4">
            <div className="rounded-control bg-surface-subtle p-3 text-sm">
              <div className="flex justify-between"><span className="text-text-muted">{payFor.reference}</span><span className="font-medium">{payFor.counterparty}</span></div>
              <div className="mt-1 flex justify-between"><span className="text-text-muted">{ar ? 'الباقي المستحق' : 'Reste dû'}</span><Money minor={payFor.outstanding_minor} className="font-semibold" /></div>
            </div>
            <Field label={t('common.amount')} error={payErr || undefined}>
              <Input type="number" step="0.01" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </Field>
            <Field label={ar ? 'طريقة الدفع' : 'Mode de paiement'}>
              <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="virement">{ar ? 'تحويل بنكي' : 'Virement'}</option>
                <option value="especes">{ar ? 'نقداً' : 'Espèces'}</option>
                <option value="cheque">{ar ? 'شيك' : 'Chèque'}</option>
              </Select>
            </Field>
            <p className="rounded-control bg-info/8 px-3 py-2 text-xs text-text-muted">
              {ar ? 'لا يمكن أن يتجاوز الدفع الباقي المستحق.' : 'Un paiement ne peut pas dépasser le reste dû (pas de sur-affectation).'}
            </p>
          </div>
        )}
      </Drawer>

      {/* --- Detail --- */}
      <Drawer open={!!detail} onClose={() => setDetail(null)} title={detail?.reference ?? ''} width="max-w-2xl">
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium text-text">{detail.counterparty}</div>
                <div className="text-text-muted">{ar ? 'الإصدار' : 'Émise le'} {detail.issue_date} · {ar ? 'الاستحقاق' : 'échéance'} {detail.due_date || '—'}</div>
              </div>
              <StatusBadge status={detail.status} />
            </div>
            <div>
              <div className="mb-1 font-medium text-text">{ar ? 'السطور' : 'Lignes'}</div>
              <table className="w-full text-xs">
                <thead><tr className="text-text-muted"><th className="text-start font-normal">{ar ? 'الوصف' : 'Désignation'}</th><th className="text-end font-normal">{ar ? 'كمية' : 'Qté'}</th><th className="text-end font-normal">{ar ? 'سعر' : 'P.U.'}</th><th className="text-end font-normal">{t('common.total')}</th></tr></thead>
                <tbody>
                  {detail.lines.map((l, i) => (
                    <tr key={i} className="border-t border-border"><td className="py-1">{l.label}</td><td className="text-end tabular-nums">{l.quantity} {l.unit}</td><td className="text-end"><Money minor={l.unit_price_minor} /></td><td className="text-end"><Money minor={l.line_total_minor} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rounded-control bg-surface-subtle p-3">
              <div className="flex justify-between text-text-muted"><span>{ar ? 'المجموع الفرعي' : 'Sous-total'}</span><Money minor={detail.subtotal_minor} /></div>
              <div className="flex justify-between text-text-muted"><span>{ar ? 'الضريبة' : 'TVA'} ({Math.round((detail.tax_rate ?? 0) * 100)}%)</span><Money minor={detail.tax_minor} /></div>
              <div className="flex justify-between font-semibold text-text"><span>{t('common.total')}</span><Money minor={detail.total_minor} /></div>
              <div className="mt-1 flex justify-between text-success"><span>{ar ? 'مدفوع' : 'Payé'}</span><Money minor={detail.paid_minor} /></div>
              <div className="flex justify-between font-medium"><span>{ar ? 'الباقي' : 'Reste dû'}</span><Money minor={detail.outstanding_minor} /></div>
            </div>
            {detail.payments.length > 0 && (
              <div>
                <div className="mb-1 font-medium text-text">{ar ? 'الدفعات' : 'Paiements'}</div>
                {detail.payments.map((p, i) => (
                  <div key={i} className="flex justify-between border-t border-border py-1 text-xs"><span className="text-text-muted">{p.date} · {p.method}</span><Money minor={p.amount_minor} /></div>
                ))}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </>
  );
}

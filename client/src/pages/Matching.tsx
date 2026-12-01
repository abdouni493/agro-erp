import { useQuery } from '@tanstack/react-query';
import { GitCompareArrows, Sprout, ShoppingBag, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { useI18n } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { PageHeader, Card, Money, StatusBadge, LoadingBlock, EmptyState, Button, useToast } from '../components/ui';

interface Offer { id: number; reference: string; label: string; farmer_name: string; quantity: number; unit: string; proposed_price_minor: number; wilaya: string; status: string }
interface Demand { id: number; reference: string; label: string; client_name: string; quantity: number; target_price_minor: number; urgency: string; status: string }
interface Suggestion {
  demand_ref: string; demand_label: string; client: string; demand_qty: number; target_price_minor: number;
  offer_ref: string; offer_label: string; farmer: string; offer_qty: number; offer_price_minor: number; wilaya: string; margin_minor: number;
}

export function Matching() {
  const { locale } = useI18n();
  const { can } = useAuth();
  const toast = useToast();
  const ar = locale === 'ar';
  const { data, isLoading } = useQuery({ queryKey: ['matching'], queryFn: () => api.get<{ offers: Offer[]; demands: Demand[]; suggestions: Suggestion[] }>('/matching') });

  if (isLoading || !data) return <LoadingBlock />;
  const canApprove = can('matching.approve');

  return (
    <>
      <PageHeader title={ar ? 'المطابقة' : 'Mise en relation'} subtitle={ar ? 'المطابقة بين عروض الفلاحين وطلبات العملاء' : 'Rapprochement des offres agriculteurs et demandes clients'} icon={<GitCompareArrows className="h-6 w-6" />} />

      <Card className="mb-6">
        <div className="border-b border-border p-4 font-semibold text-text">{ar ? 'المطابقات المقترحة' : 'Rapprochements suggérés'}</div>
        {data.suggestions.length === 0 ? (
          <EmptyState title={ar ? 'لا اقتراحات حالياً' : 'Aucune suggestion pour le moment'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-start text-xs text-text-muted">
                  <th className="p-3 text-start font-medium">{ar ? 'طلب العميل' : 'Demande client'}</th>
                  <th className="p-3 text-start font-medium">{ar ? 'عرض الفلاح' : 'Offre agriculteur'}</th>
                  <th className="p-3 text-end font-medium">{ar ? 'السعر المستهدف' : 'Prix cible'}</th>
                  <th className="p-3 text-end font-medium">{ar ? 'سعر العرض' : 'Prix offre'}</th>
                  <th className="p-3 text-end font-medium">{ar ? 'الهامش/وحدة' : 'Marge/u'}</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {data.suggestions.map((s, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="p-3"><div className="font-medium text-text">{s.demand_label}</div><div className="text-xs text-text-muted">{s.client} · {s.demand_ref} · {Number(s.demand_qty).toLocaleString()}</div></td>
                    <td className="p-3"><div className="flex items-center gap-1"><ArrowRight className="h-3.5 w-3.5 text-text-muted rtl:rotate-180" /><span className="font-medium text-text">{s.offer_label}</span></div><div className="text-xs text-text-muted">{s.farmer} · {s.offer_ref} · {s.wilaya}</div></td>
                    <td className="p-3 text-end"><Money minor={s.target_price_minor} /></td>
                    <td className="p-3 text-end"><Money minor={s.offer_price_minor} /></td>
                    <td className={`p-3 text-end font-medium ${s.margin_minor >= 0 ? 'text-success' : 'text-danger'}`}><Money minor={s.margin_minor} signed /></td>
                    <td className="p-3 text-end">{canApprove && <Button variant="secondary" onClick={() => toast.push(ar ? 'تم إنشاء مسودة عرض سعر (عرض توضيحي)' : 'Devis brouillon créé (démo)')}>{ar ? 'إنشاء devis' : 'Créer devis'}</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <div className="section-strip flex items-center gap-2 border-b border-border p-4"><Sprout className="h-5 w-5 text-primary" /><span className="font-semibold text-text">{ar ? 'عروض الفلاحين' : 'Offres agriculteurs'}</span><span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{data.offers.length}</span></div>
          <ul className="divide-y divide-border">
            {data.offers.map((o) => (
              <li key={o.id} className="flex items-center justify-between p-3">
                <div><div className="text-sm font-medium text-text">{o.label}</div><div className="text-xs text-text-muted">{o.farmer_name} · {o.wilaya} · {Number(o.quantity).toLocaleString()} {o.unit}</div></div>
                <div className="text-end"><Money minor={o.proposed_price_minor} className="text-sm" /><div className="mt-0.5"><StatusBadge status={o.status} /></div></div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <div className="section-strip flex items-center gap-2 border-b border-border p-4"><ShoppingBag className="h-5 w-5 text-info" /><span className="font-semibold text-text">{ar ? 'طلبات العملاء' : 'Demandes clients'}</span><span className="rounded-full bg-info/10 px-2 py-0.5 text-xs text-info">{data.demands.length}</span></div>
          <ul className="divide-y divide-border">
            {data.demands.map((d) => (
              <li key={d.id} className="flex items-center justify-between p-3">
                <div><div className="text-sm font-medium text-text">{d.label}</div><div className="text-xs text-text-muted">{d.client_name} · {Number(d.quantity).toLocaleString()}</div></div>
                <div className="text-end"><Money minor={d.target_price_minor} className="text-sm" /><div className="mt-0.5"><StatusBadge status={d.status} /></div></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}

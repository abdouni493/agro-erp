import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Settings as SettingsIcon, ScrollText, Bell, Construction, CheckCheck } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import { PageHeader, Card, Button, Field, Input, LoadingBlock, useToast } from '../components/ui';
import { DataTable } from '../components/DataTable';

// --- Settings --------------------------------------------------------------
export function Settings() {
  const { t } = useI18n();
  const toast = useToast();
  const [form, setForm] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void api.get<Record<string, unknown>>('/settings').then((s) => {
      setForm({ name: String(s.name ?? ''), address: String(s.address ?? ''), phone: String(s.phone ?? ''), email: String(s.email ?? ''), tax_id: String(s.tax_id ?? ''), default_tax_rate: String(s.default_tax_rate ?? '') });
    }).finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/settings', { ...form, default_tax_rate: Number(form.default_tax_rate) });
      toast.push(t('common.saved'));
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingBlock />;
  return (
    <>
      <PageHeader title={t('settings.title')} icon={<SettingsIcon className="h-6 w-6" />} />
      <Card className="max-w-2xl p-6">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nom de l'entreprise"><Input value={form.name ?? ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Téléphone"><Input value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label="Adresse"><Input value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <Field label="E-mail"><Input value={form.email ?? ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Identifiant fiscal"><Input value={form.tax_id ?? ''} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} /></Field>
          <Field label="Taux de TVA par défaut" hint="ex: 0.19"><Input type="number" step="0.01" value={form.default_tax_rate ?? ''} onChange={(e) => setForm({ ...form, default_tax_rate: e.target.value })} /></Field>
        </div>
        <div className="mt-5">
          <Button variant="primary" loading={saving} onClick={save}>{t('action.save')}</Button>
        </div>
      </Card>
    </>
  );
}

// --- Audit log -------------------------------------------------------------
export function Audit() {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const { data, isLoading } = useQuery({ queryKey: ['audit', page, q], queryFn: () => api.get<{ rows: Record<string, unknown>[]; total: number }>(`/audit?page=${page}&q=${encodeURIComponent(q)}`) });
  return (
    <>
      <PageHeader title={t('audit.title')} icon={<ScrollText className="h-6 w-6" />} />
      <DataTable
        columns={[
          { key: 'created_at', header: 'Date', render: (r) => String((r as Record<string, unknown>).created_at ?? '').replace('T', ' ').slice(0, 19) },
          { key: 'actor_name', header: 'Acteur' },
          { key: 'action', header: 'Action' },
          { key: 'module', header: 'Module' },
          { key: 'summary', header: 'Détail' },
        ]}
        rows={((data?.rows as { id: number }[]) ?? [])}
        loading={isLoading}
        total={data?.total}
        page={page}
        pageSize={25}
        onPage={setPage}
        search={q}
        onSearch={(v) => { setQ(v); setPage(1); }}
      />
    </>
  );
}

// --- Notifications ---------------------------------------------------------
export function Notifications() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['notifications'], queryFn: () => api.get<{ rows: Notif[] }>('/notifications') });
  interface Notif { id: number; title: string; body: string; link: string; is_read: number; created_at: string }
  const markAll = async () => {
    await api.post('/notifications/read-all');
    void qc.invalidateQueries({ queryKey: ['notifications'] });
  };
  if (isLoading || !data) return <LoadingBlock />;
  return (
    <>
      <PageHeader title={t('notifications.title')} icon={<Bell className="h-6 w-6" />} actions={<Button variant="secondary" onClick={markAll}><CheckCheck className="h-4 w-4" />{t('notifications.markAll')}</Button>} />
      {data.rows.length === 0 ? (
        <p className="text-sm text-text-muted">{t('notifications.empty')}</p>
      ) : (
        <div className="space-y-2">
          {data.rows.map((n) => (
            <Card key={n.id} className={`flex items-start gap-3 p-4 ${n.is_read ? 'opacity-70' : ''}`}>
              <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${n.is_read ? 'bg-border' : 'bg-primary'}`} />
              <div className="flex-1">
                <div className="font-medium text-text">{n.title}</div>
                <div className="text-sm text-text-muted">{n.body}</div>
              </div>
              <span className="text-xs text-text-muted">{n.created_at.slice(0, 10)}</span>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

// --- Placeholder (honest "in development") ---------------------------------
export function Placeholder({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} icon={<Construction className="h-6 w-6" />} />
      <Card className="empty-state flex flex-col items-center gap-3 px-6 py-16 text-center">
        <Construction className="h-12 w-12 text-text-muted/50" />
        <p className="font-medium text-text">Interface en cours de développement</p>
        <p className="max-w-md text-sm text-text-muted">
          Ce module fait partie de la feuille de route. Le modèle de données et les permissions sont déjà en place ;
          l’interface dédiée sera livrée dans une prochaine itération (voir PROJECT_STATUS.md).
        </p>
      </Card>
    </>
  );
}

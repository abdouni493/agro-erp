import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Shield, AlertTriangle, Search } from 'lucide-react';
import { api, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import { useToast } from '../components/ui';
import { PageHeader, Button, Card, Select, LoadingBlock } from '../components/ui';
import { Icon } from '../components/Icon';
import { modulesByGroup, GROUP_LABELS, permissionsForModule, SCOPE_LABELS, type SidebarGroup, type Scope } from '@shared/permissions';
import { getTemplate, TEMPLATES } from '@shared/roles';

interface Grant {
  perm_key: string;
  scope: string;
  effect: string;
}
interface PermResponse {
  employee: { id: number; first_name: string; last_name: string; job_title: string; reference: string };
  hasAccount: boolean;
  templateId: string | null;
  grants: Grant[];
}

type GrantMap = Record<string, { allowed: boolean; scope: Scope }>;
const SELECTABLE_SCOPES: Scope[] = ['all', 'department', 'assigned', 'own'];
const GROUP_ORDER: SidebarGroup[] = ['PILOTAGE', 'RELATIONS', 'OPERATIONS', 'PRODUCTION', 'COMMERCIAL', 'ACHATS_STOCK', 'LOGISTIQUE', 'FINANCES', 'RH', 'ADMINISTRATION'];

export function EmployeePermissions() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { locale, t } = useI18n();
  const toast = useToast();
  const [data, setData] = useState<PermResponse | null>(null);
  const [grants, setGrants] = useState<GrantMap>({});
  const [templateId, setTemplateId] = useState<string>('');
  const [activeModule, setActiveModule] = useState<string>('farmers');
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  const grouped = modulesByGroup();

  useEffect(() => {
    void api
      .get<PermResponse>(`/employees/${id}/permissions`)
      .then((res) => {
        setData(res);
        const gm: GrantMap = {};
        for (const g of res.grants) if (g.effect === 'allow') gm[g.perm_key] = { allowed: true, scope: g.scope as Scope };
        setGrants(gm);
        setTemplateId(res.templateId ?? '');
      })
      .catch((err) => toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error'))
      .finally(() => setLoading(false));
  }, [id]);

  const applyTemplate = (tid: string) => {
    setTemplateId(tid);
    const tpl = getTemplate(tid);
    if (!tpl) return;
    const gm: GrantMap = {};
    for (const g of tpl.grants) gm[g.key] = { allowed: true, scope: g.scope };
    setGrants(gm);
    toast.push(t('perm.applyTemplate'));
  };

  const toggle = (key: string) => setGrants((g) => ({ ...g, [key]: { allowed: !g[key]?.allowed, scope: g[key]?.scope ?? 'all' } }));
  const setScope = (key: string, scope: Scope) => setGrants((g) => ({ ...g, [key]: { allowed: true, scope } }));

  const grantedCount = useMemo(() => Object.values(grants).filter((g) => g.allowed).length, [grants]);
  const moduleGrantCount = (moduleId: string) => permissionsForModule(moduleId).filter((p) => grants[p.key]?.allowed).length;

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        templateId: templateId || null,
        grants: Object.entries(grants)
          .filter(([, v]) => v.allowed)
          .map(([key, v]) => ({ key, scope: v.scope, effect: 'allow' as const })),
      };
      await api.put(`/employees/${id}/permissions`, payload);
      toast.push(t('perm.saved'));
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingBlock />;
  if (!data) return null;

  const emp = data.employee;
  const activePerms = permissionsForModule(activeModule).filter((p) => {
    if (!search) return true;
    const label = (locale === 'ar' ? p.labelAr : p.labelFr).toLowerCase();
    return label.includes(search.toLowerCase()) || p.key.includes(search.toLowerCase());
  });

  return (
    <>
      <PageHeader
        title={`${emp.first_name} ${emp.last_name}`}
        subtitle={`${emp.reference} · ${emp.job_title ?? '—'} — ${t('perm.subtitle')}`}
        icon={<Shield className="h-6 w-6" />}
        actions={
          <Button variant="secondary" onClick={() => navigate('/employees')}>
            <ArrowLeft className="rtl:rotate-180 h-4 w-4" />
            {t('action.back')}
          </Button>
        }
      />

      {!data.hasAccount && (
        <div className="mb-4 flex items-center gap-2 rounded-card bg-warning/10 px-4 py-3 text-sm text-warning">
          <AlertTriangle className="h-4 w-4" />
          {t('perm.noAccount')}
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <label className="text-sm text-text-muted">{t('perm.template')}</label>
          <Select value={templateId} onChange={(e) => applyTemplate(e.target.value)} className="w-auto">
            <option value="">—</option>
            {TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {locale === 'ar' ? tpl.labelAr : tpl.labelFr}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            {grantedCount} {t('perm.grantedCount')}
          </span>
          <Button variant="primary" loading={saving} onClick={save} disabled={!data.hasAccount}>
            {t('perm.save')}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        {/* Module tree */}
        <Card className="col-span-12 max-h-[70vh] overflow-y-auto p-2 lg:col-span-4">
          {GROUP_ORDER.map((group) => {
            const modules = grouped[group];
            if (modules.length === 0) return null;
            return (
              <div key={group} className="mb-2">
                <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">{GROUP_LABELS[group][locale]}</div>
                {modules.map((m) => {
                  const count = moduleGrantCount(m.id);
                  return (
                    <button
                      key={m.id}
                      onClick={() => setActiveModule(m.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-control px-2.5 py-2 text-sm transition-colors duration-fast ${activeModule === m.id ? 'bg-brand font-medium text-primary-foreground' : 'text-text hover:bg-surface-subtle'}`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon name={m.icon} className="h-4 w-4" />
                        {locale === 'ar' ? m.labelAr : m.labelFr}
                      </span>
                      {count > 0 && <span className="tnum rounded-full bg-primary/15 px-1.5 text-[11px] text-primary">{count}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </Card>

        {/* Action matrix */}
        <Card className="col-span-12 overflow-x-auto p-4 lg:col-span-8">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input className="input-base ps-9" placeholder={t('action.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wide text-text-muted">
                <th className="px-2 py-2 text-start font-medium">{t('perm.granted')}</th>
                <th className="px-2 py-2 text-start font-medium">Action</th>
                <th className="px-2 py-2 text-start font-medium">{t('perm.scope')}</th>
              </tr>
            </thead>
            <tbody>
              {activePerms.map((p) => {
                const g = grants[p.key];
                return (
                  <tr key={p.key} className="border-b border-border/50 last:border-0">
                    <td className="px-2 py-2.5">
                      <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--c-primary))]" checked={g?.allowed ?? false} onChange={() => toggle(p.key)} aria-label={p.key} />
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-text">{locale === 'ar' ? p.labelAr : p.labelFr}</span>
                        {p.sensitive && (
                          <span className="inline-flex items-center gap-1 rounded bg-danger/10 px-1.5 py-0.5 text-[10px] text-danger" title={t('perm.sensitiveWarn')}>
                            <AlertTriangle className="h-3 w-3" />
                            {t('perm.sensitive')}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-text-muted">{p.key}</div>
                    </td>
                    <td className="px-2 py-2.5">
                      {p.scopable && g?.allowed ? (
                        <select className="input-base w-auto py-1 text-xs" value={g.scope} onChange={(e) => setScope(p.key, e.target.value as Scope)}>
                          {SELECTABLE_SCOPES.map((s) => (
                            <option key={s} value={s}>
                              {SCOPE_LABELS[s][locale]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs text-text-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  );
}

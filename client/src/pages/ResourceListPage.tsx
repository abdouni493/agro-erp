import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Archive } from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { useList, useLookups, useSaveResource } from '../api/hooks';
import { DataTable, type Column } from '../components/DataTable';
import { PageHeader, Button, Drawer, Field, Input, Textarea, Select, Money } from '../components/ui';
import { ModalLayer, Presence } from '../components/motion';
import { Icon } from '../components/Icon';
import { useToast } from '../components/ui';
import { ApiError } from '../api/client';
import { toMinor, fromMinor } from '@shared/money';
import { MODULES } from '@shared/permissions';
import { RESOURCES, type FieldDef } from './resources/config';

export function ResourceListPage({ module }: { module: string }) {
  const cfg = RESOURCES[module];
  const { locale, t, tStatus } = useI18n();
  const { can } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: lookups } = useLookups();
  const save = useSaveResource(module);

  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [drawer, setDrawer] = useState<{ open: boolean; editing: Record<string, unknown> | null }>({ open: false, editing: null });
  const [archiveId, setArchiveId] = useState<number | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading } = useList(module, { page, q, status, pageSize: 25 });
  const moduleMeta = MODULES.find((m) => m.id === module);

  const empName = (id: unknown) => lookups?.employees.find((e) => e.id === Number(id))?.name ?? '—';
  const deptName = (id: unknown) => {
    const d = lookups?.departments.find((x) => x.id === Number(id));
    return d ? (locale === 'ar' ? d.name_ar : d.name_fr) : '—';
  };

  const columns: Column<{ id: number }>[] = useMemo(() => {
    if (!cfg) return [];
    return cfg.columns.map((c) => ({
      key: c.key,
      header: locale === 'ar' ? c.labelAr : c.labelFr,
      align: c.align,
      render: (row: { id: number }) => (c.render ? c.render(row as Record<string, unknown>, { locale, empName, deptName }) : String((row as Record<string, unknown>)[c.key] ?? '—')),
    }));
  }, [cfg, locale, lookups]);

  if (!cfg) return <div className="p-8 text-text-muted">Module « {module} » non configuré.</div>;

  const openCreate = () => {
    const init: Record<string, string> = {};
    setForm(init);
    setErrors({});
    setDrawer({ open: true, editing: null });
  };
  const openEdit = (row: Record<string, unknown>) => {
    const init: Record<string, string> = {};
    for (const f of cfg.fields) {
      const v = row[f.name];
      if (v == null) continue;
      init[f.name] = f.type === 'money' ? String(fromMinor(Number(v))) : String(v);
    }
    setForm(init);
    setErrors({});
    setDrawer({ open: true, editing: row });
  };

  const setField = (name: string, value: string) => setForm((f) => ({ ...f, [name]: value }));

  const submit = async () => {
    const body: Record<string, unknown> = {};
    for (const f of cfg.fields) {
      const raw = form[f.name];
      if (raw === undefined || raw === '') continue;
      if (f.type === 'money') body[f.name] = toMinor(Number(raw));
      else if (f.type === 'number' || f.type === 'lookup' || (f.type === 'select' && /_id$/.test(f.name))) body[f.name] = f.name.endsWith('_id') || f.type === 'number' || f.type === 'lookup' ? Number(raw) : raw;
      else body[f.name] = raw;
    }
    // lookups that are wilaya store the name (string), not id:
    for (const f of cfg.fields) {
      if (f.lookup === 'wilayas' && form[f.name]) body[f.name] = form[f.name];
    }
    setSubmitting(true);
    setErrors({});
    try {
      if (drawer.editing) await save.update.mutateAsync({ id: (drawer.editing as { id: number }).id, body });
      else await save.create.mutateAsync(body);
      toast.push(t('common.saved'));
      setDrawer({ open: false, editing: null });
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const archive = async (id: number) => {
    setArchiveId(null);
    try {
      await save.archive.mutateAsync(id);
      toast.push(t('common.saved'));
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    }
  };

  const title = locale === 'ar' ? cfg.labelAr : cfg.labelFr;

  return (
    <>
      <PageHeader
        title={title}
        icon={moduleMeta && <Icon name={moduleMeta.icon} className="h-6 w-6" />}
        actions={
          can(`${module}.create`) && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {t('action.new')}
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        rows={(data?.rows as { id: number }[]) ?? []}
        loading={isLoading}
        total={data?.total}
        page={page}
        pageSize={25}
        onPage={setPage}
        search={q}
        onSearch={(v) => {
          setQ(v);
          setPage(1);
        }}
        onRowClick={cfg.detail ? (row) => navigate(`/${module}/${row.id}`) : (row) => (can(`${module}.update`) ? openEdit(row as Record<string, unknown>) : undefined)}
        rowActions={(row) => (
          <>
            {can(`${module}.update`) && (
              <button className="row-action btn-ghost p-1.5" title={t('action.edit')} onClick={() => openEdit(row as Record<string, unknown>)}>
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {can(`${module}.archive`) && (
              <button className="row-action btn-ghost p-1.5 text-danger" title={t('action.archive')} onClick={() => setArchiveId(row.id)}>
                <Archive className="h-4 w-4" />
              </button>
            )}
          </>
        )}
        toolbar={
          cfg.statusOptions && (
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto">
              <option value="">{t('action.all')}</option>
              {cfg.statusOptions.map((s) => (
                <option key={s} value={s}>
                  {tStatus(s)}
                </option>
              ))}
            </Select>
          )
        }
      />

      <Presence open={archiveId !== null}>
        <ModalLayer className="action-layer" label={t('action.archive')} onClose={() => setArchiveId(null)}>
          <section className="action-panel panel-danger relative w-full max-w-md overflow-hidden rounded-3xl border border-border bg-surface p-6 text-center sm:p-7">
            <span className="confirm-mark mx-auto mb-4 mt-1"><Archive size={22} aria-hidden /></span>
            <h2 className="text-lg font-semibold tracking-tight">{t('common.confirmArchive')}</h2>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
              <Button variant="secondary" onClick={() => setArchiveId(null)}>{t('action.cancel')}</Button>
              <Button variant="danger" onClick={() => archiveId !== null && void archive(archiveId)}>{t('action.archive')}</Button>
            </div>
          </section>
        </ModalLayer>
      </Presence>
      <Drawer
        open={drawer.open}
        onClose={() => setDrawer({ open: false, editing: null })}
        title={drawer.editing ? `${t('action.edit')} — ${title}` : `${t('action.new')} — ${title}`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDrawer({ open: false, editing: null })}>
              {t('action.cancel')}
            </Button>
            <Button variant="primary" loading={submitting} onClick={submit}>
              {t('action.save')}
            </Button>
          </div>
        }
      >
        <div className="drawer-fields grid grid-cols-2 gap-x-5 gap-y-5">
          {cfg.fields.map((f) => (
            <div key={f.name} className={f.colSpan === 2 || f.type === 'textarea' ? 'col-span-2' : 'col-span-2 sm:col-span-1'}>
              <FormField f={f} value={form[f.name] ?? ''} onChange={(v) => setField(f.name, v)} error={errors[f.name]} lookups={lookups} locale={locale} />
            </div>
          ))}
        </div>
        {cfg.module === 'offers' || cfg.module === 'inventory' ? null : null}
      </Drawer>
    </>
  );
}

function FormField({ f, value, onChange, error, lookups, locale }: { f: FieldDef; value: string; onChange: (v: string) => void; error?: string; lookups: ReturnType<typeof useLookups>['data']; locale: 'fr' | 'ar' }) {
  const label = locale === 'ar' ? f.labelAr : f.labelFr;
  const common = { value, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(e.target.value), required: f.required };
  let control;
  if (f.type === 'textarea') control = <Textarea {...common} />;
  else if (f.type === 'select') control = (
    <Select {...common}>
      <option value="">—</option>
      {f.options?.map((o) => (
        <option key={o.value} value={o.value}>
          {locale === 'ar' ? o.labelAr : o.labelFr}
        </option>
      ))}
    </Select>
  );
  else if (f.type === 'lookup') {
    const opts = f.lookup === 'employees' ? lookups?.employees.map((e) => ({ value: String(e.id), label: e.name })) : f.lookup === 'departments' ? lookups?.departments.map((d) => ({ value: String(d.id), label: locale === 'ar' ? d.name_ar : d.name_fr })) : f.lookup === 'wilayas' ? lookups?.wilayas.map((w) => ({ value: w.name_fr, label: locale === 'ar' ? w.name_ar : w.name_fr })) : [];
    control = (
      <Select {...common}>
        <option value="">—</option>
        {opts?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    );
  } else if (f.type === 'money') control = <Input type="number" step="0.01" inputMode="decimal" {...common} />;
  else if (f.type === 'number') control = <Input type="number" {...common} />;
  else if (f.type === 'date') control = <Input type="date" {...common} />;
  else control = <Input type="text" {...common} />;

  return (
    <Field label={label} required={f.required} error={error}>
      {control}
    </Field>
  );
}

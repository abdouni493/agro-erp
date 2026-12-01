import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Pencil, Shield, UsersRound, KeyRound } from 'lucide-react';
import { useI18n } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { useList, useLookups, useSaveResource } from '../api/hooks';
import { api, ApiError } from '../api/client';
import { DataTable, type Column } from '../components/DataTable';
import { PageHeader, Button, Drawer, Field, Input, Select, Money, useToast } from '../components/ui';

interface Employee {
  id: number;
  reference: string;
  first_name: string;
  last_name: string;
  job_title: string | null;
  department_id: number | null;
  phone: string | null;
  email: string | null;
  salary_minor: number | null;
  status: string;
}

export function Employees() {
  const { t, locale } = useI18n();
  const { can } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { data: lookups } = useLookups();
  const save = useSaveResource('employees');
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [drawer, setDrawer] = useState<{ open: boolean; editing: Employee | null }>({ open: false, editing: null });
  const [form, setForm] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const { data, isLoading } = useList<Employee>('employees', { page, q, pageSize: 25 });

  const canSalary = can('employees.salary.view');
  const deptName = (id: number | null) => {
    const d = lookups?.departments.find((x) => x.id === id);
    return d ? (locale === 'ar' ? d.name_ar : d.name_fr) : '—';
  };

  const columns: Column<Employee>[] = [
    { key: 'reference', header: t('common.reference') },
    { key: 'name', header: t('common.name'), render: (r) => `${r.first_name} ${r.last_name}` },
    { key: 'job_title', header: locale === 'ar' ? 'المنصب' : 'Poste', render: (r) => r.job_title ?? '—' },
    { key: 'department_id', header: locale === 'ar' ? 'القسم' : 'Département', render: (r) => deptName(r.department_id) },
    { key: 'salary_minor', header: locale === 'ar' ? 'الراتب' : 'Salaire', align: 'end', render: (r) => (canSalary ? <Money minor={r.salary_minor ?? 0} /> : <span className="text-text-muted">••••</span>) },
  ];

  const openCreate = () => {
    setForm({});
    setDrawer({ open: true, editing: null });
  };
  const openEdit = (e: Employee) => {
    setForm({ first_name: e.first_name, last_name: e.last_name, job_title: e.job_title ?? '', department_id: e.department_id ? String(e.department_id) : '', phone: e.phone ?? '', email: e.email ?? '', salary_minor: e.salary_minor ? String(e.salary_minor / 100) : '' });
    setDrawer({ open: true, editing: e });
  };
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    const body: Record<string, unknown> = {
      first_name: form.first_name,
      last_name: form.last_name,
      job_title: form.job_title || undefined,
      department_id: form.department_id ? Number(form.department_id) : undefined,
      phone: form.phone || undefined,
      email: form.email || undefined,
    };
    if (canSalary && form.salary_minor) body.salary_minor = Math.round(Number(form.salary_minor) * 100);
    setSubmitting(true);
    try {
      if (drawer.editing) await save.update.mutateAsync({ id: drawer.editing.id, body });
      else await save.create.mutateAsync(body);
      toast.push(t('common.saved'));
      setDrawer({ open: false, editing: null });
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resetPassword = async (e: Employee) => {
    try {
      const res = await api.post<{ temporaryPassword?: string }>(`/employees/${e.id}/reset-password`);
      toast.push(res.temporaryPassword ? `Mot de passe temporaire: ${res.temporaryPassword}` : t('common.saved'), 'info');
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    }
  };

  return (
    <>
      <PageHeader
        title={locale === 'ar' ? 'الموظفون' : 'Employés'}
        icon={<UsersRound className="h-6 w-6" />}
        actions={can('employees.create') && <Button variant="primary" onClick={openCreate}><Plus className="h-4 w-4" />{t('action.new')}</Button>}
      />
      <DataTable
        columns={columns}
        rows={data?.rows ?? []}
        loading={isLoading}
        total={data?.total}
        page={page}
        pageSize={25}
        onPage={setPage}
        search={q}
        onSearch={(v) => { setQ(v); setPage(1); }}
        rowActions={(e) => (
          <>
            <button className="btn-secondary px-2 py-1 text-xs" onClick={() => navigate(`/employees/${e.id}/permissions`)} title={t('action.permissions')}>
              <Shield className="h-3.5 w-3.5" />
              {t('action.permissions')}
            </button>
            {can('employees.update') && (
              <button className="row-action btn-ghost p-1.5" onClick={() => openEdit(e)} title={t('action.edit')}>
                <Pencil className="h-4 w-4" />
              </button>
            )}
            {can('employees.reset_password') && (
              <button className="row-action btn-ghost p-1.5" onClick={() => resetPassword(e)} title="Réinitialiser le mot de passe">
                <KeyRound className="h-4 w-4" />
              </button>
            )}
          </>
        )}
      />

      <Drawer
        open={drawer.open}
        onClose={() => setDrawer({ open: false, editing: null })}
        title={drawer.editing ? `${t('action.edit')} — ${drawer.editing.first_name}` : t('action.new')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDrawer({ open: false, editing: null })}>{t('action.cancel')}</Button>
            <Button variant="primary" loading={submitting} onClick={submit}>{t('action.save')}</Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label={locale === 'ar' ? 'الاسم' : 'Prénom'} required><Input value={form.first_name ?? ''} onChange={(e) => set('first_name', e.target.value)} /></Field>
          <Field label={locale === 'ar' ? 'اللقب' : 'Nom'} required><Input value={form.last_name ?? ''} onChange={(e) => set('last_name', e.target.value)} /></Field>
          <Field label={locale === 'ar' ? 'المنصب' : 'Poste'}><Input value={form.job_title ?? ''} onChange={(e) => set('job_title', e.target.value)} /></Field>
          <Field label={locale === 'ar' ? 'القسم' : 'Département'}>
            <Select value={form.department_id ?? ''} onChange={(e) => set('department_id', e.target.value)}>
              <option value="">—</option>
              {lookups?.departments.map((d) => <option key={d.id} value={d.id}>{locale === 'ar' ? d.name_ar : d.name_fr}</option>)}
            </Select>
          </Field>
          <Field label={locale === 'ar' ? 'الهاتف' : 'Téléphone'}><Input value={form.phone ?? ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="E-mail"><Input value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} /></Field>
          {canSalary && <Field label={locale === 'ar' ? 'الراتب' : 'Salaire'}><Input type="number" step="0.01" value={form.salary_minor ?? ''} onChange={(e) => set('salary_minor', e.target.value)} /></Field>}
        </div>
      </Drawer>
    </>
  );
}

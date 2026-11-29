import { useEffect, useState } from 'react';
import { BarChart3, Download, Play } from 'lucide-react';
import { api, downloadFile, ApiError } from '../api/client';
import { useI18n } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { PageHeader, Card, Button, Select, Input, Field, Money, LoadingBlock, useToast } from '../components/ui';

interface ReportDef {
  id: string;
  label: string;
  category: string;
  columns: { key: string; label: string; type?: string }[];
}
interface ReportResult {
  report: { id: string; label: string; columns: { key: string; label: string; type?: string }[] };
  total: number;
  totals: Record<string, number>;
  rows: Record<string, unknown>[];
}

function monthStart() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

export function Reports() {
  const { t, locale } = useI18n();
  const { can } = useAuth();
  const toast = useToast();
  const [catalog, setCatalog] = useState<ReportDef[]>([]);
  const [type, setType] = useState('');
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [result, setResult] = useState<ReportResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void api.get<{ reports: ReportDef[] }>('/reports/catalog').then((r) => {
      setCatalog(r.reports);
      if (r.reports[0]) setType(r.reports[0].id);
    });
  }, []);

  const run = async () => {
    if (!type) return;
    setLoading(true);
    try {
      const res = await api.get<ReportResult>(`/reports/${type}?from=${from}&to=${to}`);
      setResult(res);
    } catch (err) {
      toast.push(err instanceof ApiError ? err.message : t('common.error'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = () => {
    void downloadFile(`/reports/${type}?from=${from}&to=${to}&format=csv`, `${type}_${from}_${to}.csv`).catch(() => toast.push(t('common.error'), 'error'));
  };

  const preset = (fromD: string, toD: string) => {
    setFrom(fromD);
    setTo(toD);
  };
  const today = new Date().toISOString().slice(0, 10);

  return (
    <>
      <PageHeader title={t('reports.title')} icon={<BarChart3 className="h-6 w-6" />} />

      <Card className="mb-4 p-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <Field label={t('reports.type')}>
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              {catalog.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('reports.from')}>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label={t('reports.to')}>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
          <div className="flex items-end gap-2">
            <Button variant="primary" onClick={run}>
              <Play className="h-4 w-4" />
              {t('reports.generate')}
            </Button>
            {result && can('reports.export') && (
              <Button variant="secondary" onClick={exportCsv}>
                <Download className="h-4 w-4" />
                CSV
              </Button>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="rounded-full border border-border px-3 py-1 text-xs hover:bg-surface-subtle" onClick={() => preset(monthStart(), today)}>
            {locale === 'ar' ? 'هذا الشهر' : 'Ce mois'}
          </button>
          <button className="rounded-full border border-border px-3 py-1 text-xs hover:bg-surface-subtle" onClick={() => preset(`${new Date().getFullYear()}-01-01`, today)}>
            {locale === 'ar' ? 'هذه السنة' : 'Cette année'}
          </button>
          <button className="rounded-full border border-border px-3 py-1 text-xs hover:bg-surface-subtle" onClick={() => preset('', '')}>
            {t('action.all')}
          </button>
        </div>
      </Card>

      {loading ? (
        <LoadingBlock />
      ) : result ? (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="font-semibold text-text">{result.report.label}</span>
            <span className="text-sm text-text-muted">
              {result.total} {t('reports.rows')}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-subtle/50 text-xs uppercase text-text-muted">
                  {result.report.columns.map((c) => (
                    <th key={c.key} className={`px-4 py-2.5 font-medium ${c.type === 'money' ? 'text-end' : 'text-start'}`}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row, i) => (
                  <tr key={i} className="border-b border-border/50 last:border-0">
                    {result.report.columns.map((c) => (
                      <td key={c.key} className={`px-4 py-2.5 ${c.type === 'money' ? 'text-end' : 'text-start'}`}>
                        {c.type === 'money' ? <Money minor={Number(row[c.key] ?? 0)} /> : String(row[c.key] ?? '—')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {Object.keys(result.totals).length > 0 && (
                <tfoot>
                  <tr className="border-t-2 border-border bg-surface-subtle/50 font-semibold">
                    {result.report.columns.map((c, i) => (
                      <td key={c.key} className={`px-4 py-2.5 ${c.type === 'money' ? 'text-end' : 'text-start'}`}>
                        {i === 0 ? t('common.total') : c.type === 'money' && result.totals[c.key] != null ? <Money minor={result.totals[c.key]} /> : ''}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </Card>
      ) : (
        <p className="text-sm text-text-muted">{t('reports.preview')}…</p>
      )}
    </>
  );
}

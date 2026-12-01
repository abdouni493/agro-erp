import { type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useI18n } from '../i18n';
import { LoadingBlock, EmptyState } from './ui';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => ReactNode;
  align?: 'start' | 'end' | 'center';
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  onPage?: (page: number) => void;
  search?: string;
  onSearch?: (q: string) => void;
  onRowClick?: (row: T) => void;
  rowActions?: (row: T) => ReactNode;
  emptyTitle?: string;
  toolbar?: ReactNode;
}

export function DataTable<T extends { id: number }>(props: DataTableProps<T>) {
  const { t, dir } = useI18n();
  const { columns, rows, loading, total = rows.length, page = 1, pageSize = 25, onPage, search, onSearch, onRowClick, rowActions, toolbar } = props;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const alignClass = (a?: string) => (a === 'end' ? 'text-end' : a === 'center' ? 'text-center' : 'text-start');
  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="data-table card overflow-hidden">
      {(onSearch || toolbar) && (
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
          {onSearch && (
            <div className="relative min-w-0 basis-52 flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                className="input-base ps-9"
                placeholder={t('action.search')}
                value={search ?? ''}
                onChange={(e) => onSearch(e.target.value)}
              />
            </div>
          )}
          {toolbar}
        </div>
      )}

      {loading ? (
        <LoadingBlock />
      ) : rows.length === 0 ? (
        <div className="p-4">
          <EmptyState title={props.emptyTitle ?? t('common.noResults')} />
        </div>
      ) : (
        <div className="table-scroll overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-surface-subtle">
              <tr className="border-b border-border bg-surface-subtle/50 text-xs uppercase tracking-wide text-text-muted">
                {columns.map((c) => (
                  <th key={c.key} className={`px-4 py-2.5 font-medium ${alignClass(c.align)}`}>
                    {c.header}
                  </th>
                ))}
                {rowActions && <th className="px-4 py-2.5 text-end font-medium">{t('action.actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.id}
                  style={{ animationDelay: `${Math.min(index, 7) * 12}ms` }}
                  className={`border-b border-border/60 transition-colors duration-fast last:border-0 hover:bg-surface-subtle/40 ${onRowClick ? 'cursor-pointer' : ''}`}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={`px-4 py-3 ${alignClass(c.align)} ${c.className ?? ''}`}>
                      {c.render ? c.render(row) : String((row as Record<string, unknown>)[c.key] ?? '—')}
                    </td>
                  ))}
                  {rowActions && (
                    <td className="px-4 py-3 text-end" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">{rowActions(row)}</div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {onPage && total > pageSize && (
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-sm text-text-muted">
          <span>
            {t('common.total')}: <span className="tnum font-medium text-text">{total}</span>
          </span>
          <div className="flex items-center gap-2">
            <button className="btn-secondary rounded-full p-1.5 disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Précédent">
              <PrevIcon className="h-4 w-4" />
            </button>
            <span className="tnum">
              {page} {t('common.of')} {totalPages}
            </span>
            <button className="btn-secondary rounded-full p-1.5 disabled:opacity-40" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Suivant">
              <NextIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

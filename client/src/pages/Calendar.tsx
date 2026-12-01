import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Calendar as CalIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '../api/client';
import { useI18n } from '../i18n';
import { PageHeader, Card, LoadingBlock, EmptyState } from '../components/ui';

interface Event { date: string; type: string; label: string; link: string }

const typeColor: Record<string, string> = {
  visite: 'bg-primary', consultation: 'bg-info', livraison: 'bg-warning', commande: 'bg-[rgb(var(--grad-violet-from))]',
  devis: 'bg-[rgb(var(--chart-6))]', conge: 'bg-accent-earth', echeance: 'bg-danger',
};
const typeLabel: Record<string, { fr: string; ar: string }> = {
  visite: { fr: 'Visite', ar: 'زيارة' }, consultation: { fr: 'Consultation', ar: 'استشارة' },
  livraison: { fr: 'Livraison', ar: 'تسليم' }, commande: { fr: 'Commande', ar: 'طلب' },
  devis: { fr: 'Devis', ar: 'عرض سعر' }, conge: { fr: 'Congé', ar: 'عطلة' }, echeance: { fr: 'Échéance', ar: 'استحقاق' },
};

export function Calendar() {
  const { locale } = useI18n();
  const ar = locale === 'ar';
  const { data, isLoading } = useQuery({ queryKey: ['calendar'], queryFn: () => api.get<{ events: Event[] }>('/calendar') });
  const [cursor, setCursor] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; });

  const events = data?.events ?? [];
  const byDate = useMemo(() => {
    const map: Record<string, Event[]> = {};
    for (const e of events) (map[e.date] ??= []).push(e);
    return map;
  }, [events]);

  const monthKey = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`;
  const monthName = new Date(cursor.y, cursor.m, 1).toLocaleDateString(ar ? 'ar-DZ' : 'fr-DZ', { month: 'long', year: 'numeric' });
  const firstDay = (new Date(cursor.y, cursor.m, 1).getDay() + 6) % 7; // Monday-first
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const weekDays = ar ? ['إث', 'ثل', 'أر', 'خم', 'جم', 'سب', 'أح'] : ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

  const move = (delta: number) => setCursor((c) => { const d = new Date(c.y, c.m + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  const monthEvents = events.filter((e) => e.date.startsWith(monthKey)).sort((a, b) => a.date.localeCompare(b.date));
  const agenda = useMemo(() => {
    const groups: Record<string, Event[]> = {};
    for (const e of monthEvents) (groups[e.date] ??= []).push(e);
    return Object.entries(groups);
  }, [monthEvents]);

  if (isLoading) return <LoadingBlock />;

  return (
    <>
      <PageHeader title={ar ? 'التقويم' : 'Calendrier'} subtitle={ar ? 'المواعيد والزيارات والتسليمات والاستحقاقات' : 'Rendez-vous, visites, livraisons et échéances'} icon={<CalIcon className="h-6 w-6" />} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="flex items-center justify-between border-b border-border p-3">
            <button className="btn-ghost p-1.5" onClick={() => move(-1)} aria-label="prev"><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
            <span className="font-semibold capitalize text-text">{monthName}</span>
            <button className="btn-ghost p-1.5" onClick={() => move(1)} aria-label="next"><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 p-3">
            {weekDays.map((w) => <div key={w} className="pb-1 text-center text-xs font-medium text-text-muted">{w}</div>)}
            {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} />)}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const key = `${monthKey}-${String(day).padStart(2, '0')}`;
              const dayEvents = byDate[key] ?? [];
              return (
                <div key={key} className="calendar-day tnum min-h-[52px] rounded-control border border-border p-1 text-xs">
                  <div className="text-text-muted">{day}</div>
                  <div className="mt-0.5 flex flex-wrap gap-0.5">
                    {dayEvents.slice(0, 4).map((e, j) => <span key={j} className={`h-1.5 w-1.5 rounded-full ${typeColor[e.type] ?? 'bg-text-muted'}`} title={e.label} />)}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="border-b border-border p-3 font-semibold text-text">{ar ? 'جدول الأعمال' : 'Agenda'}</div>
          {agenda.length === 0 ? (
            <EmptyState title={ar ? 'لا أحداث هذا الشهر' : 'Aucun événement ce mois-ci'} />
          ) : (
            <div className="max-h-[60vh] divide-y divide-border overflow-auto">
              {agenda.map(([date, evs]) => (
                <div key={date} className="p-3">
                  <div className="mb-1 text-xs font-medium text-text-muted">{new Date(date).toLocaleDateString(ar ? 'ar-DZ' : 'fr-DZ', { weekday: 'long', day: 'numeric', month: 'short' })}</div>
                  {evs.map((e, j) => (
                    <Link key={j} to={e.link} className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-surface-subtle/50">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${typeColor[e.type] ?? 'bg-text-muted'}`} />
                      <span className="shrink-0 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] text-text-muted">{(typeLabel[e.type] ?? { fr: e.type, ar: e.type })[ar ? 'ar' : 'fr']}</span>
                      <span className="truncate text-text">{e.label}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}

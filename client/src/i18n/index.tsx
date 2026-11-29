import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fr, ar, STATUS_LABELS } from './dictionaries';
import type { Locale } from '@shared/types';

interface I18nValue {
  locale: Locale;
  dir: 'ltr' | 'rtl';
  setLocale: (l: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  tStatus: (status: string | null | undefined) => string;
  /** Pick fr/ar from a bilingual pair. */
  pick: (frText: string | null | undefined, arText: string | null | undefined) => string;
}

const I18nContext = createContext<I18nValue | null>(null);
const DICTS: Record<Locale, Record<string, string>> = { fr, ar };

export function I18nProvider({ children, initialLocale = 'fr' }: { children: ReactNode; initialLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    const stored = typeof localStorage !== 'undefined' ? (localStorage.getItem('agro.locale') as Locale | null) : null;
    return stored ?? initialLocale;
  });

  const dir: 'ltr' | 'rtl' = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem('agro.locale', locale);
    } catch {
      /* ignore private-mode storage errors */
    }
  }, [locale, dir]);

  const value = useMemo<I18nValue>(() => {
    const dict = DICTS[locale];
    return {
      locale,
      dir,
      setLocale: setLocaleState,
      t: (key, vars) => {
        let s = dict[key] ?? fr[key] ?? key;
        if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
        return s;
      },
      tStatus: (status) => {
        if (!status) return '—';
        return STATUS_LABELS[status]?.[locale] ?? status;
      },
      pick: (frText, arText) => (locale === 'ar' ? arText || frText || '' : frText || arText || ''),
    };
  }, [locale, dir]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}

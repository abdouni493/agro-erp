import { Fieldscape } from '../components/Fieldscape';
import { useEffect, useState } from 'react';
import { Leaf, Sun, Moon, ShieldCheck, Briefcase, Sprout, ShoppingCart, ChevronRight } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { useTheme } from '../theme/theme';
import { api, ApiError } from '../api/client';
import { Button, Field, Input, Spinner } from '../components/ui';

interface DemoAccount {
  label: string;
  email: string;
  password: string;
  type: string;
}

const TYPE_ICON: Record<string, typeof ShieldCheck> = {
  ADMIN: ShieldCheck,
  WORKER: Briefcase,
  FARMER: Sprout,
  CLIENT: ShoppingCart,
};

export function Login() {
  const { login } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const { theme, toggle } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [demo, setDemo] = useState<{ demoMode: boolean; accounts: DemoAccount[] }>({ demoMode: false, accounts: [] });

  useEffect(() => {
    void api.get<{ demoMode: boolean; accounts: DemoAccount[] }>('/auth/demo-accounts').then(setDemo).catch(() => undefined);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  /** One-click demo login: signs in directly with the chosen profile. */
  const loginDemo = async (a: DemoAccount) => {
    setError('');
    setPending(a.email);
    try {
      await login(a.email, a.password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.error'));
      setPending(null);
    }
  };

  const admin = demo.accounts.filter((a) => a.type === 'ADMIN');
  const workers = demo.accounts.filter((a) => a.type === 'WORKER');
  const portals = demo.accounts.filter((a) => a.type === 'FARMER' || a.type === 'CLIENT');

  const DemoButton = ({ a }: { a: DemoAccount }) => {
    const Ico = TYPE_ICON[a.type] ?? Briefcase;
    const busy = pending === a.email;
    return (
      <button
        key={a.email}
        type="button"
        disabled={pending !== null}
        onClick={() => void loginDemo(a)}
        className="group demo-account flex w-full items-center gap-3 rounded-control border border-border bg-surface px-3 py-2.5 text-start transition-colors duration-fast hover:border-primary hover:bg-surface-subtle disabled:opacity-60"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
          <Ico className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1 text-sm font-medium leading-tight text-text">{a.label}</span>
        {busy ? <Spinner className="h-4 w-4 shrink-0 text-primary" /> : <ChevronRight className="h-4 w-4 shrink-0 text-text-muted transition-transform duration-fast demo-arrow" />}
      </button>
    );
  };

  return (
    <div className="login-shell app-canvas flex min-h-screen">
      {/* Brand panel */}
      <div className="brand-story relative hidden w-1/2 flex-col overflow-hidden p-12 text-sidebar-foreground lg:flex">
        <Fieldscape />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-card bg-primary text-primary-foreground">
            <Leaf className="h-6 w-6" />
          </div>
          <span className="text-xl font-semibold">{t('app.name')}</span>
        </div>
        <div className="brand-copy">
          <h1 className="brand-title font-semibold">{t('app.tagline')}</h1>
          <p className="mt-4 max-w-md text-sidebar-muted">
            Accompagnement des agriculteurs, gestion des projets, commercialisation, logistique et trésorerie — en français et en arabe.
          </p>
        </div>
        <div className="brand-location text-sm text-sidebar-foreground">Alger · DZD · Africa/Algiers</div>
        <div className="pointer-events-none absolute -bottom-24 -end-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
      </div>

      {/* Form panel */}
      <div className="flex w-full flex-col items-center justify-center overflow-y-auto px-5 pb-8 pt-16 lg:w-1/2">
        <div className="absolute end-4 top-4 flex items-center gap-2">
          <div className="flex items-center rounded-control border border-border p-0.5 text-sm">
            <button className={`rounded px-2 py-1 ${locale === 'fr' ? 'bg-primary text-primary-foreground' : 'text-text-muted'}`} aria-pressed={locale === 'fr'} onClick={() => setLocale('fr')}>
              FR
            </button>
            <button className={`rounded px-2 py-1 font-arabic ${locale === 'ar' ? 'bg-primary text-primary-foreground' : 'text-text-muted'}`} aria-pressed={locale === 'ar'} onClick={() => setLocale('ar')}>
              ع
            </button>
          </div>
          <button className="btn-ghost p-2" onClick={toggle} aria-label={theme === 'dark' ? t('theme.light') : t('theme.dark')}>
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>

        <div className="login-card w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-card bg-primary text-primary-foreground">
                <Leaf className="h-5 w-5" />
              </div>
              <span className="text-lg font-semibold">{t('app.name')}</span>
            </div>
          </div>
          <h2 className="text-2xl font-semibold text-text">{t('auth.welcome')}</h2>
          <p className="mt-1 text-sm text-text-muted">{t('auth.subtitle')}</p>

          {error && <div className="mt-4 rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}

          {/* One-click demo login — primary path for testing */}
          {demo.demoMode && (
            <div className="mt-6">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                <span className="rounded bg-warning/15 px-1.5 py-0.5 text-warning">{t('app.demo')}</span>
                {t('auth.demoAccounts')}
              </div>
              <p className="mb-3 text-xs text-text-muted">{t('auth.demoHint')}</p>

              <div className="space-y-2">
                {admin.map((a) => <DemoButton key={a.email} a={a} />)}
              </div>

              {workers.length > 0 && (
                <>
                  <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-text-muted">{t('auth.demoWorkers')}</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {workers.map((a) => <DemoButton key={a.email} a={a} />)}
                  </div>
                </>
              )}

              {portals.length > 0 && (
                <>
                  <div className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-text-muted">{t('auth.demoPortals')}</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {portals.map((a) => <DemoButton key={a.email} a={a} />)}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Manual credentials (optional) */}
          <details className="mt-6 rounded-control border border-border">
            <summary className="cursor-pointer select-none px-3 py-2 text-sm text-text-muted">{t('auth.loginTitle')}</summary>
            <form onSubmit={submit} className="space-y-4 border-t border-border p-3">
              <Field label={t('auth.email')}>
                <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="admin@agro.demo" />
              </Field>
              <Field label={t('auth.password')}>
                <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </Field>
              <Button type="submit" variant="primary" loading={loading} className="w-full">
                {t('auth.login')}
              </Button>
            </form>
          </details>
        </div>
      </div>
    </div>
  );
}

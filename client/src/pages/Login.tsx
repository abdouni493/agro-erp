import { useEffect, useState } from 'react';
import { Leaf, Sun, Moon } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { useTheme } from '../theme/theme';
import { api, ApiError } from '../api/client';
import { Button, Field, Input } from '../components/ui';

interface DemoAccount {
  label: string;
  email: string;
  password: string;
  type: string;
}

export function Login() {
  const { login } = useAuth();
  const { t, locale, setLocale } = useI18n();
  const { theme, toggle } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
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

  const fillDemo = (a: DemoAccount) => {
    setEmail(a.email);
    setPassword(a.password);
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-card bg-primary text-primary-foreground">
            <Leaf className="h-6 w-6" />
          </div>
          <span className="text-xl font-semibold">{t('app.name')}</span>
        </div>
        <div>
          <h1 className="text-4xl font-semibold leading-tight">{t('app.tagline')}</h1>
          <p className="mt-4 max-w-md text-sidebar-muted">
            Accompagnement des agriculteurs, gestion des projets, commercialisation, logistique et trésorerie — en français et en arabe.
          </p>
        </div>
        <div className="text-sm text-sidebar-muted">Alger · DZD · Africa/Algiers</div>
        <div className="pointer-events-none absolute -bottom-24 -end-24 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
      </div>

      {/* Form panel */}
      <div className="flex w-full flex-col items-center justify-center px-6 lg:w-1/2">
        <div className="absolute end-4 top-4 flex items-center gap-2">
          <div className="flex items-center rounded-control border border-border p-0.5 text-sm">
            <button className={`rounded px-2 py-1 ${locale === 'fr' ? 'bg-primary text-primary-foreground' : 'text-text-muted'}`} onClick={() => setLocale('fr')}>
              FR
            </button>
            <button className={`rounded px-2 py-1 font-arabic ${locale === 'ar' ? 'bg-primary text-primary-foreground' : 'text-text-muted'}`} onClick={() => setLocale('ar')}>
              ع
            </button>
          </div>
          <button className="btn-ghost p-2" onClick={toggle} aria-label="theme">
            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>

        <div className="w-full max-w-sm">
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

          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label={t('auth.email')}>
              <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="admin@agro.demo" />
            </Field>
            <Field label={t('auth.password')}>
              <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </Field>
            {error && <div className="rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
            <Button type="submit" variant="primary" loading={loading} className="w-full">
              {t('auth.login')}
            </Button>
          </form>

          {demo.demoMode && (
            <div className="mt-8">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                <span className="rounded bg-warning/15 px-1.5 py-0.5 text-warning">{t('app.demo')}</span>
                {t('auth.demoAccounts')}
              </div>
              <p className="mb-3 text-xs text-text-muted">{t('auth.demoHint')}</p>
              <div className="grid grid-cols-2 gap-2">
                {demo.accounts.map((a) => (
                  <button
                    key={a.email}
                    type="button"
                    onClick={() => fillDemo(a)}
                    className="rounded-control border border-border bg-surface px-3 py-2 text-start text-xs transition-colors duration-fast hover:border-primary hover:bg-surface-subtle"
                  >
                    <div className="font-medium text-text">{a.label}</div>
                    <div className="truncate text-text-muted">{a.email}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

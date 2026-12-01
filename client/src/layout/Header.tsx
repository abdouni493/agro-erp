import { useState, useRef, useEffect } from 'react';
import { Presence } from '../components/motion';
import { Menu, Sun, Moon, Bell, LogOut, ChevronDown, UserCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { useTheme } from '../theme/theme';
import type { Locale } from '@shared/types';

export function Header({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const { user, logout, updatePrefs } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const changeLocale = (l: Locale) => {
    setLocale(l);
    if (user) void updatePrefs({ locale: l });
  };

  return (
    <header className="surface-glass sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur">
      <button className="btn-ghost p-2" onClick={onToggleSidebar} aria-label="Menu">
        <Menu className="h-5 w-5" />
      </button>

      <div className="flex-1" />

      {/* Language switcher */}
      <div className="flex items-center rounded-control border border-border p-0.5 text-sm">
        <button
          className={`rounded px-2 py-1 transition-colors duration-fast ${locale === 'fr' ? 'bg-primary text-primary-foreground' : 'text-text-muted hover:text-text'}`}
          aria-pressed={locale === 'fr'} onClick={() => changeLocale('fr')}
        >
          FR
        </button>
        <button
          className={`rounded px-2 py-1 font-arabic transition-colors duration-fast ${locale === 'ar' ? 'bg-primary text-primary-foreground' : 'text-text-muted hover:text-text'}`}
          aria-pressed={locale === 'ar'} onClick={() => changeLocale('ar')}
        >
          ع
        </button>
      </div>

      <button className="btn-ghost p-2" onClick={toggle} aria-label={theme === 'dark' ? t('theme.light') : t('theme.dark')}>
        {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
      </button>

      <button className="btn-ghost relative p-2" onClick={() => navigate('/notifications')} aria-label={t('notifications.title')}>
        <Bell className="h-5 w-5" />
      </button>

      <div className="relative" ref={menuRef} onKeyDown={event => {
        if (event.key === 'Escape') {
          setMenuOpen(false);
          menuRef.current?.querySelector('button')?.focus();
        }
      }}>
        <button className="flex items-center gap-2 rounded-control px-2 py-1.5 hover:bg-surface-subtle" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-primary">
            <UserCircle className="h-5 w-5" />
          </div>
          <div className="hidden text-start sm:block">
            <div className="max-w-[140px] truncate text-sm font-medium leading-tight text-text">{user?.fullName}</div>
            <div className="text-[11px] text-text-muted">{user?.accountType}</div>
          </div>
          <ChevronDown className="h-4 w-4 text-text-muted" />
        </button>
        <Presence open={menuOpen}>
          <div className="menu-pop absolute end-0 mt-2 w-52 overflow-hidden rounded-card border border-border bg-surface shadow-lg">
            <div className="border-b border-border px-4 py-3">
              <div className="truncate text-sm font-medium text-text">{user?.email}</div>
            </div>
            <button className="flex w-full items-center gap-2 px-4 py-2.5 text-start text-sm text-danger hover:bg-surface-subtle" onClick={() => void logout()}>
              <LogOut className="h-4 w-4" />
              {t('auth.logout')}
            </button>
          </div>
        </Presence>
      </div>
    </header>
  );
}

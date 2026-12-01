import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useI18n } from '../i18n';
import { ModalLayer, Presence } from '../components/motion';

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useI18n();
  const { pathname } = useLocation();

  return (
    <div className="flex h-screen overflow-hidden app-canvas">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block">
        <Sidebar collapsed={collapsed} />
      </aside>

      {/* Mobile sidebar overlay */}
      <Presence open={mobileOpen}>
        <ModalLayer label={t('app.name')} onClose={() => setMobileOpen(false)}>
          <div className="mobile-panel absolute start-0 top-0 h-full">
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </ModalLayer>
      </Presence>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          onToggleSidebar={() => {
            if (window.innerWidth < 1024) setMobileOpen((o) => !o);
            else setCollapsed((c) => !c);
          }}
        />
        <main className="flex-1 overflow-y-auto">
          <div key={pathname} className="route-enter mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

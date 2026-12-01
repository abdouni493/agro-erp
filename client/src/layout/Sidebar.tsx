import { NavLink } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { modulesByGroup, GROUP_LABELS, type SidebarGroup } from '@shared/permissions';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { Icon } from '../components/Icon';

const GROUP_ORDER: SidebarGroup[] = ['PILOTAGE', 'RELATIONS', 'OPERATIONS', 'PRODUCTION', 'COMMERCIAL', 'ACHATS_STOCK', 'LOGISTIQUE', 'FINANCES', 'RH', 'ADMINISTRATION'];

export function Sidebar({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { can } = useAuth();
  const { locale, t } = useI18n();
  const grouped = modulesByGroup();

  return (
    <nav className={`sidebar-panel flex h-full flex-col bg-sidebar text-sidebar-foreground ${collapsed ? 'w-[68px]' : 'w-[260px]'} transition-[width] duration-standard`} aria-label="Navigation principale">
      <div className="flex h-16 items-center gap-2.5 px-4">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-card bg-primary text-primary-foreground">
          <Leaf className="h-5 w-5" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate font-semibold">{t('app.name')}</div>
            <div className="truncate text-[11px] text-sidebar-muted">{t('app.tagline')}</div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {GROUP_ORDER.map((group) => {
          const modules = grouped[group].filter((m) => m.path && can(m.accessKey));
          if (modules.length === 0) return null;
          return (
            <div key={group} className="mb-1 mt-3">
              {!collapsed && <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">{GROUP_LABELS[group][locale]}</div>}
              <ul className="space-y-0.5">
                {modules.map((m) => (
                  <li key={m.id}>
                    <NavLink
                      to={m.path!}
                      end={m.path === '/'}
                      onClick={onNavigate}
                      title={locale === 'ar' ? m.labelAr : m.labelFr}
                      className={({ isActive }) =>
                        `nav-item group flex items-center gap-3 rounded-control px-3 py-2 text-sm transition-colors duration-fast ${
                          isActive ? 'nav-active font-semibold' : 'text-sidebar-foreground hover:bg-sidebar-foreground/10'
                        } ${collapsed ? 'justify-center' : ''}`
                      }
                    >
                      <Icon name={m.icon} className="h-[18px] w-[18px] shrink-0" />
                      {!collapsed && <span className="truncate">{locale === 'ar' ? m.labelAr : m.labelFr}</span>}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

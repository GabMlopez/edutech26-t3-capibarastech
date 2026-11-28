import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Icon, IconName } from '@/components/common/Icon';
import { useSession } from '@/auth/session';
import { roleLabels } from '@/auth/demo';

interface SidebarProps {
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  isCollapsed?: boolean;
}

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  match?: 'exact' | 'prefix';
}

const navItems: NavItem[] = [
  { to: '/profesor/planificaciones/agenda', label: 'Agenda semanal', icon: 'calendar', match: 'exact' },
  { to: '/profesor/planificaciones', label: 'Planificaciones', icon: 'layers', match: 'prefix' },
  { to: '/profesor/gestion-academica', label: 'Gestión académica', icon: 'book', match: 'prefix' },
  { to: '/profesor/evidencias', label: 'Evidencias de seguimiento', icon: 'evidence' },
];

export const Sidebar: React.FC<SidebarProps> = ({
  isOpenMobile,
  onCloseMobile,
  isCollapsed = false,
}) => {
  const location = useLocation();
  const {user} = useSession();
  const profile={name:user?.name??'',initials:user?.name.split(/\s+/).slice(0,2).map(n=>n[0]).join('')??'',roleLabel:user?roleLabels[user.role]:''};

  // Desktop Content
  const desktopContent = (
    <div className={`flex h-full flex-col py-6 transition-all duration-200 ${isCollapsed ? 'px-2' : 'px-5'}`}>
      {/* Brand Header */}
      <div className={`mb-8 flex items-center ${isCollapsed ? 'justify-center' : 'justify-between'}`}>
        <div className="flex items-center gap-3 px-1">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#176b5d] text-white"
            title="Pladin · Gestión académica"
          >
            <Icon name="book" size={18} />
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden transition-opacity duration-200">
              <div className="text-[21px] font-bold tracking-[-1px] text-[#1d2c25]">
                pladin<span className="text-[#176b5d]">.</span>
              </div>
              <div className="text-[9px] uppercase tracking-[.2em] text-[#83918b]">
                Gestión académica
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section Title */}
      {!isCollapsed ? (
        <p className="mb-2.5 px-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#89948e]">
          Menú principal
        </p>
      ) : (
        <div className="mx-auto mb-3 h-[1px] w-6 bg-[#e6e9e3]" />
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto text-[13px]">
        {navItems.map(item => {
          const isActive = item.match
            ? item.match === 'exact'
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)
            : location.pathname === item.to;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              title={isCollapsed ? item.label : undefined}
              className={`group relative flex items-center rounded-md transition-colors ${
                isCollapsed
                  ? 'h-10 w-10 mx-auto justify-center'
                  : 'justify-between border-l-[3px] px-3 py-2.5 text-left'
              } ${
                isActive
                  ? isCollapsed
                    ? 'bg-[#edf3ee] text-[#176b5d] font-semibold ring-1 ring-[#176b5d]/30'
                    : 'border-[#176b5d] bg-[#edf3ee] font-semibold text-[#176b5d]'
                  : 'border-transparent text-[#68756f] hover:bg-[#f0f3ef] hover:text-[#202b28]'
              }`}
            >
              <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
                <span className="shrink-0 text-current">
                  <Icon name={item.icon} size={17} />
                </span>
                {!isCollapsed && <span>{item.label}</span>}
              </div>

              {/* Floating Tooltip when collapsed */}
              {isCollapsed && (
                <span className="pointer-events-none absolute left-full ml-2 z-50 hidden rounded border border-[#dce2da] bg-[#1d2c25] px-2.5 py-1 text-xs font-medium text-white shadow-md group-hover:block whitespace-nowrap">
                  {item.label}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User profile footer */}
      <div className="mt-auto border-t border-[#e6e9e3] pt-5">
        <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#dce9df] text-xs font-bold text-[#285f50]"
            title={`${profile.name} (${profile.roleLabel})`}
          >
            {profile.initials}
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[#202b28]">
                {profile.name}
              </p>
              <p className="truncate text-[10px] text-[#89948e]">
                {profile.roleLabel}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Mobile Drawer Content (always expanded, with close button)
  const mobileContent = (
    <div className="flex h-full flex-col px-5 py-6">
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#176b5d] text-white">
            <Icon name="book" size={18} />
          </div>
          <div>
            <div className="text-[21px] font-bold tracking-[-1px] text-[#1d2c25]">
              pladin<span className="text-[#176b5d]">.</span>
            </div>
            <div className="text-[9px] uppercase tracking-[.2em] text-[#83918b]">
              Gestión académica
            </div>
          </div>
        </div>
        <button
          onClick={onCloseMobile}
          className="rounded p-1 text-[#718078] hover:bg-[#edf2ec]"
          aria-label="Cerrar menú"
        >
          <Icon name="close" size={18} />
        </button>
      </div>

      <p className="mb-2.5 px-2 text-[10px] font-semibold uppercase tracking-[.16em] text-[#89948e]">
        Menú principal
      </p>
      <nav className="flex-1 space-y-1 overflow-y-auto text-[13px]">
        {navItems.map(item => {
          const isActive = item.match
            ? item.match === 'exact'
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to)
            : location.pathname === item.to;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              className={`flex items-center justify-between rounded-md border-l-[3px] px-3 py-2.5 text-left transition-colors ${
                isActive
                  ? 'border-[#176b5d] bg-[#edf3ee] font-semibold text-[#176b5d]'
                  : 'border-transparent text-[#68756f] hover:bg-[#f0f3ef] hover:text-[#202b28]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="shrink-0 text-current">
                  <Icon name={item.icon} size={16} />
                </span>
                <span>{item.label}</span>
              </div>
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-[#e6e9e3] pt-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#dce9df] text-xs font-bold text-[#285f50]">
            {profile.initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#202b28]">
              {profile.name}
            </p>
            <p className="truncate text-[10px] text-[#89948e]">
              {profile.roleLabel}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar with dynamic collapsed width */}
      <aside
        className={`hidden shrink-0 border-r border-[#e1e5df] bg-[#fbfcf9] transition-all duration-200 md:flex ${
          isCollapsed ? 'w-[68px]' : 'w-[230px]'
        }`}
      >
        {desktopContent}
      </aside>

      {/* Mobile drawer overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-[#17231e]/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-[260px] flex-col border-r border-[#e1e5df] bg-[#fbfcf9] shadow-2xl">
            {mobileContent}
          </aside>
        </div>
      )}
    </>
  );
};

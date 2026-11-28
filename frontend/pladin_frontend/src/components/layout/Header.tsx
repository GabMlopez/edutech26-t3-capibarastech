import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { useSession } from '@/auth/session';
import { roleLabels } from '@/auth/demo';

interface HeaderProps {
  onToggleSidebar: () => void;
  unreadCount: number;
}

const sectionTitles: Record<string, string> = {
  '/profesor': 'Planificaciones',
  '/profesor/planificaciones': 'Planificaciones',
  '/profesor/planificaciones/agenda': 'Agenda semanal detallada',
  '/profesor/evidencias': 'Evidencias de seguimiento',
  '/profesor/gestion-academica': 'Gestión académica',
  '/profesor/asistente': 'Asistente de planificación IA',
  '/profesor/notificaciones': 'Notificaciones académicas',
};

export const Header: React.FC<HeaderProps> = ({ onToggleSidebar, unreadCount }) => {
  const location = useLocation();
  const { user, logout } = useSession();
  const currentTitle = sectionTitles[location.pathname] || 'Espacio docente';

  return (
    <header className="flex h-[58px] items-center justify-between border-b border-[#e1e5df] bg-[#fbfcf9] px-4 md:px-8">
      <div className="flex items-center gap-3">
        {/* Toggle sidebar button (functional on both mobile and desktop) */}
        <button
          onClick={onToggleSidebar}
          className="flex h-8 w-8 items-center justify-center rounded p-1 text-[#576660] hover:bg-[#edf2ec] hover:text-[#176b5d] transition-colors"
          aria-label="Contraer o expandir menú lateral"
          title="Contraer / Expandir menú"
        >
          <Icon name="menu" size={19} />
        </button>

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#87928c]">
          <span className="font-semibold text-[#26342e]">{currentTitle}</span>
          <span className="hidden sm:inline">/</span>
          <span className="hidden sm:inline">Espacio académico</span>
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs text-[#69766f]">
        {/* Notification Bell (Permanent in header) */}
        <Link
          to="/profesor/notificaciones"
          className="relative flex h-8 w-8 items-center justify-center rounded-full text-[#69766f] hover:bg-[#f0f4ef] hover:text-[#176b5d] transition-colors"
          aria-label="Ver notificaciones académicas"
          title="Notificaciones académicas"
        >
          <Icon name="bell" size={17} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#176b5d] px-1 text-[9px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </Link>
        <span className="hidden text-xs text-[#829087] sm:inline">
          {user?.name} · {user && roleLabels[user.role]}
        </span>
        <Link
          to="/perfil"
          className="rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
        >
          Mi perfil
        </Link>
        <button
          onClick={logout}
          className="rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
        >
          Cerrar sesión
        </button>
      </div>
    </header>
  );
};

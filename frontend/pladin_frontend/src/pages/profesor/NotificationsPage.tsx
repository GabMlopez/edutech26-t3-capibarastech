import React, { useState, useEffect } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { AcademicNotification, NotificationCategory } from '@/types/notification';
import { notificationsService } from '@/services/api/notifications.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const NotificationsPage: React.FC = () => {
  const { setNotice } = useOutletContext<LayoutContextType>();
  const [notifications, setNotifications] = useState<AcademicNotification[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<NotificationCategory | 'todas'>('todas');

  useEffect(() => {
    notificationsService.getAll().then(setNotifications);
  }, []);

  const handleMarkAsRead = async (id: string) => {
    await notificationsService.markAsRead(id);
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllAsRead = async () => {
    await notificationsService.markAllAsRead();
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setNotice('Todas las notificaciones han sido marcadas como leídas.');
  };

  const filtered = notifications.filter(n => {
    if (categoryFilter !== 'todas' && n.category !== categoryFilter) return false;
    return true;
  });

  const getCategoryBadge = (cat: NotificationCategory) => {
    switch (cat) {
      case 'evaluacion':
        return { label: 'Evaluación', color: 'bg-[#f5eee5] text-[#8c5b2a] border-[#a36d3e]' };
      case 'atraso':
        return { label: 'Atraso', color: 'bg-[#fdf5f3] text-[#8c3523] border-[#b95039]' };
      case 'actividad_pendiente':
        return { label: 'Pendiente', color: 'bg-[#fbf5eb] text-[#82561e] border-[#c18a43]' };
      case 'cambio_planificacion':
        return { label: 'Planificación', color: 'bg-[#edf3ee] text-[#176b5d] border-[#176b5d]' };
      default:
        return { label: 'Recordatorio', color: 'bg-[#f0f3ee] text-[#55635b] border-[#cbd4cc]' };
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Avisos y alertas
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Notificaciones académicas
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Seguimiento de próximas evaluaciones, retrasos curriculares y avisos institucionales.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleMarkAllAsRead}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd4cc] bg-white px-3.5 py-2 text-xs font-semibold text-[#40534a] hover:bg-[#f6f8f4]"
          >
            <Icon name="check" size={14} /> Marcar todas como leídas
          </button>
        </div>
      </div>

      {/* Filter Category Tabs */}
      <div className="mt-6 flex flex-wrap gap-1 border-b border-[#dce2da] pb-3 text-xs">
        {(['todas', 'evaluacion', 'atraso', 'actividad_pendiente', 'cambio_planificacion', 'recordatorio'] as const).map(
          cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded px-3 py-1.5 font-semibold capitalize transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#176b5d] text-white'
                  : 'text-[#6d7c74] hover:bg-[#edf3ee] hover:text-[#176b5d]'
              }`}
            >
              {cat === 'todas' ? 'Todas' : cat.replace('_', ' ')}
            </button>
          )
        )}
      </div>

      {/* Notifications List */}
      <div className="mt-6 divide-y divide-[#e5e9e2] border border-[#dce2da] bg-[#fbfcf9]">
        {filtered.length ? (
          filtered.map(notif => {
            const badge = getCategoryBadge(notif.category);

            return (
              <div
                key={notif.id}
                className={`p-4 transition-colors ${
                  !notif.read ? 'bg-[#f8fbf8]' : 'hover:bg-[#fbfcf9]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 inline-block h-2 w-2 rounded-full ${
                        !notif.read ? 'bg-[#176b5d]' : 'bg-transparent'
                      }`}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[9px] font-semibold uppercase ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] text-[#89948e]">{notif.timeAgo}</span>
                      </div>
                      <h3 className="mt-1 text-xs font-semibold text-[#1d2c25]">
                        {notif.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#54645c]">{notif.message}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {notif.actionUrl && (
                      <Link
                        to={notif.actionUrl}
                        className="rounded border border-[#cbd4cc] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#176b5d] hover:bg-[#edf3ee]"
                      >
                        Revisar →
                      </Link>
                    )}
                    {!notif.read && (
                      <button
                        onClick={() => handleMarkAsRead(notif.id)}
                        className="text-[11px] text-[#89948e] hover:text-[#202b28]"
                      >
                        Marcar leída
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="py-12 text-center text-xs text-[#89948e]">
            No hay notificaciones en esta categoría.
          </div>
        )}
      </div>
    </div>
  );
};

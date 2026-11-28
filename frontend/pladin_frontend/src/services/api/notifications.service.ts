import { AcademicNotification, NotificationCategory } from '@/types/notification';
import { api } from './client';

const ALERTAS_PATH = '/api/v1/automatizacion/alertas';

function etiquetaFecha(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('es-EC', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

function minutosTranscurridos(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  const fecha = new Date(y, (m ?? 1) - 1, d ?? 1);
  const diff = Date.now() - fecha.getTime();
  return Math.max(0, Math.floor(diff / 60000));
}

function tiempoTranscurrido(iso: string): string {
  const min = minutosTranscurridos(iso);
  if (min < 60) return 'Hace minutos';
  const horas = Math.floor(min / 60);
  if (horas < 24) return `Hace ${horas} ${horas === 1 ? 'hora' : 'horas'}`;
  const dias = Math.floor(horas / 24);
  return `Hace ${dias} ${dias === 1 ? 'día' : 'días'}`;
}

function mapAlerta(item: Record<string, unknown>, index: number): AcademicNotification {
  const tipo = String(item.tipo ?? 'recordatorio');
  const fecha = String(item.fecha ?? '');
  const base: AcademicNotification = {
    id: `alerta-${index}-${fecha}`,
    title: String(item.titulo ?? 'Aviso académico'),
    message: String(item.mensaje ?? item.nombre ?? `Aviso del sistema (${tipo}).`),
    category: (['evaluacion', 'actividad_pendiente', 'atraso', 'cambio_planificacion', 'recordatorio'] as NotificationCategory[]).includes(tipo as NotificationCategory)
      ? (tipo as NotificationCategory)
      : 'recordatorio',
    date: fecha,
    timeAgo: tiempoTranscurrido(fecha),
    read: false,
    actionUrl: tipo === 'feriado' ? '/profesor/planificaciones' : tipo === 'atraso' ? '/profesor/planificaciones/agenda' : '/profesor/notificaciones',
    relatedEntityId: item.parcial_id ? String(item.parcial_id) : undefined,
  };
  if (tipo === 'feriado') {
    base.title = `Feriado: ${String(item.nombre ?? 'Institucional')}`;
    base.message = `Feriado ${String(item.nombre ?? 'institucional')} el ${etiquetaFecha(fecha)} (aviso ${Number(item.dias)} días antes). Revisa la planificación.`;
    base.category = 'cambio_planificacion';
  }
  return base;
}

let cached: AcademicNotification[] = [];

export const notificationsService = {
  /** Notificaciones y avisos reales desde el backend (alertas/feriados). */
  async getAll(): Promise<AcademicNotification[]> {
    const data = await api<{ items?: Array<Record<string, unknown>>; fecha?: string; truncado?: boolean }>(ALERTAS_PATH);
    const items = Array.isArray(data) ? [] : (data?.items ?? []);
    cached = items.map((it, i) => mapAlerta(it, i));
    return [...cached];
  },

  async markAsRead(id: string): Promise<void> {
    cached = cached.map(n => (n.id === id ? { ...n, read: true } : n));
    return Promise.resolve();
  },

  async markAllAsRead(): Promise<void> {
    cached = cached.map(n => ({ ...n, read: true }));
    return Promise.resolve();
  },

  async getUnreadCount(): Promise<number> {
    if (cached.length === 0) {
      try { cached = await this.getAll(); } catch { return 0; }
    }
    return cached.filter(n => !n.read).length;
  },
};

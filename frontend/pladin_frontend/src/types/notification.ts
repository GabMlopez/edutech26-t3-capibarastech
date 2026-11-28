export type NotificationCategory =
  | 'evaluacion'
  | 'actividad_pendiente'
  | 'atraso'
  | 'cambio_planificacion'
  | 'recordatorio';

export interface AcademicNotification {
  id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  date: string;
  timeAgo: string;
  read: boolean;
  actionUrl?: string;
  relatedEntityId?: string;
}

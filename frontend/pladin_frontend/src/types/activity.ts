export type ActivityType = 'Clase' | 'Deber' | 'Lección' | 'Prueba' | 'Examen' | 'Evaluación' | 'Tutoría';

export type ActivityStatus = 'Programada' | 'En curso' | 'Completada' | 'Atrasada' | 'Cancelada' | 'Reprogramada';

export interface Activity {
  id: string;
  title: string;
  description?: string;
  /** Tema curricular asociado (texto libre que puede registrar o casar con un tema del parcial). */
  tema?: string;
  type: ActivityType;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  classroom: string;
  subjectId: string;
  /** Nombre persistido en actividades.asignatura; vacío en filas antiguas (se muestra como "Sin asignatura"). */
  subjectName: string;
  courseId: string;
  courseName: string; // e.g. "2.º BGU"
  parallel: string; // e.g. "A"
  topicId?: string;
  topicName?: string;
  status: ActivityStatus;
  weekNumber: number;
  partialId: string;
  hasEvidence?: boolean;
  hasInclusionAdjustment?: boolean;
  /** Switch accionado por el profesor durante la carga/edición de la actividad (DCI). */
  ajusteInclusion?: boolean;
  /** Detalle práctico de la adaptación cuando el switch está activo. */
  detalleInclusion?: string;
  delayReason?: string;
  delayJustification?: string;
  justificacionAtraso?: string;
  /** Fecha original de la actividad antes de una replanificación diferida. */
  fechaOriginal?: string | null;
}

export interface ActivityFilterOptions {
  subject?: string;
  course?: string;
  type?: ActivityType | 'Todas';
  status?: ActivityStatus | 'Todas';
  week?: number;
  search?: string;
}

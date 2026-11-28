export type ActivityType = 'Clase' | 'Deber' | 'Lección' | 'Prueba' | 'Examen' | 'Evaluación' | 'Tutoría';

export type ActivityStatus = 'Programada' | 'En curso' | 'Completada' | 'Atrasada' | 'Cancelada' | 'Reprogramada';

export interface Activity {
  id: string;
  title: string;
  description?: string;
  type: ActivityType;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  classroom: string;
  subjectId: string;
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
  delayReason?: string;
  delayJustification?: string;
}

export interface ActivityFilterOptions {
  subject?: string;
  course?: string;
  type?: ActivityType | 'Todas';
  status?: ActivityStatus | 'Todas';
  week?: number;
  search?: string;
}

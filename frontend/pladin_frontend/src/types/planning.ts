import { Activity } from './activity';

export interface PartialConfig {
  id: string;
  name: string; // e.g. "Parcial 1", "Parcial 2", "Parcial 3", "Parcial 4"
  order: number;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
}

export interface PlanningWeek {
  weekNumber: number;
  academicWeekNumber: number; // e.g. Semana 48
  startDate: string;
  endDate: string;
  topics: PlanningTopic[];
}

export interface PlanningTopic {
  id: string;
  title: string;
  description: string;
  unit: string;
  weekNumber: number;
  status: 'Completado' | 'En desarrollo' | 'Pendiente' | 'Atrasado';
  activities: Activity[];
  hasDelay?: boolean;
  delayDetails?: {
    cause: 'Feriado' | 'Pérdida de jornada' | 'Alteración de jornada' | 'Atraso en contenidos' | 'Otro';
    justification: string;
    reportedAt: string;
  };
}

export interface SubjectPlanning {
  id: string;
  subjectId: string;
  subjectName: string;
  courseId: string;
  courseName: string;
  parallel: string;
  partial: PartialConfig;
  weeks: PlanningWeek[];
  totalPlannedActivities: number;
  completedActivities: number;
  pendingActivities: number;
  unregisteredActivities: number;
  progressPercentage: number;
}

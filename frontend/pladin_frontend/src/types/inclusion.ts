export type InclusionCategory =
  | 'Adaptaciones de evaluación'
  | 'Adaptaciones metodológicas'
  | 'Adaptaciones de acceso y recursos'
  | 'Adaptaciones de tiempo';

export interface InclusionAdjustment {
  id: string;
  title: string;
  activityId?: string;
  activityTitle?: string;
  subjectName?: string;
  courseName?: string;
  parallel?: string;
  date?: string;
  adaptationSummary: string; // e.g. "Material visual ampliado y tiempo adicional en taller."
  adaptationCategory: InclusionCategory;
  applied: boolean;
  notes?: string;
  createdAt?: string;
}

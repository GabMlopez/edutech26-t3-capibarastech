export interface CourseParallel {
  id: string;
  courseName: string; // e.g. "2.º BGU"
  level: string; // e.g. "Bachillerato General Unificado"
  parallel: string; // e.g. "A"
  classroom: string;
  tutorName?: string;
  subjects: {
    subjectId: string;
    subjectName: string;
    hoursPerWeek: number;
    progressPercentage: number;
  }[];
}

export type UserRole = 'profesor' | 'supervisor' | 'administrador';

export interface UserProfile {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  primarySubject: string;
  institutionName: string;
  workShift: string; // e.g. "Jornada matutina"
  academicYear: string; // e.g. "2026–2027"
}

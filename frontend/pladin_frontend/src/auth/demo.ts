import type { UserRole } from '@/types/user';

export interface Account {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  subjectId: string;
  active: boolean;
  provisional: boolean;
  version: string;
  phone?: string;
  whatsapp?: boolean;
}
interface StoredAccount extends Account {
  digest: string;
  salt: string;
}
export interface SubjectOption {
  id: string;
  name: string;
}
export interface ClassOption {
  id: string;
  name: string;
}
export interface Assignment {
  id: string;
  professorId: string;
  subjectId: string;
  classId: string;
}
export interface Institution {
  accounts: StoredAccount[];
  subjects: SubjectOption[];
  classes: ClassOption[];
  assignments: Assignment[];
  template?: string;
}
export const DB = 'pladin.institution.preview.v1';
export const SESSION = 'pladin.session.preview.v1';
export const demoPassword = 'PladinDemo#2026';
export const demoEmails = {
  administrador: 'admin@pladin.test',
  supervisor: 'supervisor@pladin.test',
  profesor: 'profesor@pladin.test',
};
export const roleLabels: Record<UserRole, string> = {
  administrador: 'Administrador general',
  supervisor: 'Supervisor de área',
  profesor: 'Profesor',
};
export const dashboards: Record<UserRole, string> = {
  administrador: '/admin/dashboard',
  supervisor: '/supervisor/dashboard',
  profesor: '/profesor/planificaciones/agenda',
};

export interface Room {
  id: string;
  name: string;
  classId: string;
}
export interface Schedule {
  id: string;
  subjectId: string;
  classId: string;
  day: number;
  start: string;
  end: string;
  roomId: string;
}
export type InstitutionData = Omit<Institution, 'accounts'> & {
  accounts: Account[];
  rooms: Room[];
  schedules: Schedule[];
};
const CACHE = 'pladin.server.session.v1';
export const TOKEN = 'pladin.server.token.v1';
interface Snapshot {
  user: Account;
  data: InstitutionData;
}
function snapshot(): Snapshot | null {
  try {
    return JSON.parse(sessionStorage.getItem(CACHE) || 'null');
  } catch {
    return null;
  }
}
export function current(): Account | null {
  return snapshot()?.user ?? null;
}
export function institution(): InstitutionData {
  return (
    snapshot()?.data ?? {
      accounts: [],
      subjects: [],
      classes: [],
      assignments: [],
      rooms: [],
      schedules: [],
    }
  );
}
export function scopedData() {
  return institution();
}
async function request(path: string, body?: unknown) {
  const response = await fetch('/api/v1/institucion' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + (sessionStorage.getItem(TOKEN) || ''),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw Error(
      'No se pudo conectar con la API. Inicia el servidor de Pladin y revisa su configuración.'
    );
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw Error(
      typeof result?.detail === 'string'
        ? result.detail
        : 'La API no está disponible. Revisa el servidor y la clave de servicio.'
    );
  return result;
}
function cache(value: Snapshot) {
  sessionStorage.setItem(CACHE, JSON.stringify(value));
  window.dispatchEvent(new Event('pladin-session'));
  return value.user;
}
export async function refreshInstitution() {
  return cache(await request(''));
}
export async function institutionAction(action: string, payload: unknown) {
  cache(await request('', { action, payload }));
}
export const authService = {
  async login(email: string, password: string) {
    const result = await request('/login', { email, password });
    sessionStorage.setItem(TOKEN, result.token);
    return cache(result);
  },
  logout() {
    void request('/logout', {}).catch(() => {});
    sessionStorage.removeItem(TOKEN);
    sessionStorage.removeItem(CACHE);
    window.dispatchEvent(new Event('pladin-session'));
  },
  async changePassword(password: string) {
    await institutionAction('password', { password });
    return current()!;
  },
  async recover(email: string) {
    if (!email.includes('@')) throw Error('Ingresa un correo válido.');
  },
};
export async function saveAccount(input: {
  id?: string;
  name: string;
  email: string;
  role: 'profesor' | 'supervisor';
  subjectId: string;
  active: boolean;
  password: string;
  phone: string;
  whatsapp: boolean;
}) {
  await institutionAction('account', input);
}
export async function deleteAccount(id: string) {
  await institutionAction('deleteAccount', { id });
}
export async function addCatalog(kind: 'subjects' | 'classes', name: string) {
  await institutionAction('catalog', { [kind]: [name] });
}
export async function importCatalog(subjects: string[], classes: string[]) {
  await institutionAction('catalog', { subjects, classes });
}
export async function saveTemplate(name: string) {
  await institutionAction('template', { name });
}
export async function assign(professorId: string, subjectId: string, classId: string) {
  await institutionAction('assign', { professorId, subjectId, classId });
}
export async function unassign(id: string) {
  await institutionAction('unassign', { id });
}

import { ClassEvidence } from '@/types/evidence';
import { api, apiBlob } from './client';

const EVIDENCIAS_PATH = '/api/v1/evidencias';
const TIPOS_PERMITIDOS = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];
const TAMANO_MAXIMO = 5 * 1024 * 1024; // 5 MiB

function normalizar(e: ClassEvidence & { actividad_id?: string; nombre_archivo?: string; tipo_archivo?: string; registrado_en?: string }): ClassEvidence {
  return {
    ...e,
    id: String(e.id),
    actividadId: String(e.actividadId ?? e.actividad_id ?? ''),
    actividadTitulo: e.actividadTitulo ?? '',
    actividadType: e.actividadType,
    subjectName: e.subjectName,
    courseName: e.courseName,
    parallel: e.parallel,
    date: e.date,
    descripcion: e.descripcion ?? '',
    nombreArchivo: e.nombreArchivo ?? e.nombre_archivo ?? '',
    tipoArchivo: e.tipoArchivo ?? e.tipo_archivo ?? 'application/octet-stream',
    tamano: typeof e.tamano === 'number' ? e.tamano : Number(e.tamano ?? 0) || 0,
    registradoEn: e.registradoEn ?? e.registrado_en ?? '',
    status: e.status ?? 'Registrada',
    observations: e.observations,
  };
}

export const evidenceService = {
  /** Metadatos de las evidencias registradas (GET /api/v1/evidencias). */
  async getAll(): Promise<ClassEvidence[]> {
    const data = await api<ClassEvidence[] | { items?: ClassEvidence[] }>(EVIDENCIAS_PATH);
    const items = Array.isArray(data) ? data : (data?.items ?? []);
    return items.map(normalizar);
  },

  /** Registra una evidencia real contra el backend (multipart: archivo + descripcion opcional). */
  async create(activityId: string, file: File, descripcion?: string): Promise<ClassEvidence> {
    if (!TIPOS_PERMITIDOS.includes(file.type)) {
      throw new Error('Tipo de archivo no permitido. Usa imagen (PNG/JPEG/WebP), PDF, Word (.docx) o documento.');
    }
    if (file.size > TAMANO_MAXIMO) {
      throw new Error('El archivo supera el máximo de 5 MiB.');
    }
    const form = new FormData();
    form.append('archivo', file);
    const desc = descripcion?.trim();
    if (desc) form.append('descripcion', desc.slice(0, 2000));
    const data = await api<ClassEvidence>(`/api/v1/actividades/${encodeURIComponent(activityId)}/evidencias`, {
      method: 'POST',
      body: form,
    });
    return normalizar(data);
  },

  /** Descarga los bytes guardados de una evidencia (GET /api/v1/evidencias/{id}/archivo). */
  async download(id: string): Promise<Blob> {
    return apiBlob(`${EVIDENCIAS_PATH}/${encodeURIComponent(id)}/archivo`);
  },
};

export const evidenciaService = evidenceService;
export { TIPOS_PERMITIDOS, TAMANO_MAXIMO };

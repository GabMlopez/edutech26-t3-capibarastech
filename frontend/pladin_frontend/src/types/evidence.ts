export type EvidenceStatus = 'Registrada' | 'Pendiente' | 'Con observaciones';

/**
 * Metadatos de evidencia alineados con el contrato:
 * POST /api/v1/actividades/{id}/evidencias (multipart: archivo + descripcion),
 * GET /api/v1/evidencias (metadata) y GET /api/v1/evidencias/{id}/archivo (bytes).
 */
export interface ClassEvidence {
  id: string;
  /** Identificador de la actividad a la que pertenece la evidencia. */
  actividadId: string;
  actividadTitulo?: string;
  actividadType?: string;
  subjectName?: string;
  courseName?: string;
  parallel?: string;
  date?: string;
  /** Descripción opcional dictada (máx. 2000 caracteres). */
  descripcion: string;
  nombreArchivo: string;
  tipoArchivo: string;
  tamano: number;
  /** Marcador de registro (datetime local). */
  registradoEn: string;
  status: EvidenceStatus;
  observations?: string;
}

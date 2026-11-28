import { api } from './client';

export interface ReporteParcial {
  parcial_id: number;
  total_temas: number;
  total_actividades: number;
  documentadas: number;
  no_documentadas: number;
  total_ajustes_inclusion: number;
  temas: Array<{
    id: number | null;
    nombre: string;
    total_actividades: number;
    documentadas: number;
    no_documentadas: number;
    ajustes_inclusion: number;
    actividades: Array<{
      id: number;
      titulo: string;
      estado: string;
      tiene_evidencia: boolean;
      ajuste_inclusion: boolean;
      detalle_inclusion: string;
    }>;
  }>;
}

export const reportService = {
  generar(parcialId: number): Promise<ReporteParcial> {
    if (!Number.isSafeInteger(parcialId) || parcialId < 1) {
      throw new Error('Selecciona un parcial válido para el reporte.');
    }
    return api<ReporteParcial>(`/api/v1/parciales/${parcialId}/reporte`, { method: 'GET' });
  },
};

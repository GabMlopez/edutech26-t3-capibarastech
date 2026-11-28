import { ReporteResponse } from '@/types/planning';
import { api } from './client';

export const reportService = {
  /** Genera el reporte de parcial: compara los temas del sílabo con las actividades documentadas/no documentadas. */
  async generar(desde: string, hasta: string): Promise<ReporteResponse> {
    return api<ReporteResponse>('/api/v1/automatizacion/reporte', {
      method: 'POST',
      body: JSON.stringify({ desde, hasta }),
    });
  },
};

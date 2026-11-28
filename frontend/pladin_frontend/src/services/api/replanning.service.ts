import { api } from '@/services/api/client';

export interface Parcial {
  id: number;
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
}

export interface PropuestaReplanificacion {
  id: number;
  titulo: string;
  fecha_propuesta: string;
  semana_id: number;
}

export type DecisionReplanificacion = 'confirmacion_requerida' | 'ajuste_manual' | 'sin_cambios';

/** Vista previa devuelta por n8n a través de FastAPI. Nunca aplica cambios. */
export interface PropuestaRespuesta {
  decision: DecisionReplanificacion;
  propuestas: PropuestaReplanificacion[];
  sin_cupo: number[];
  fecha_original: string;
  siguiente_paso: string;
  aplicado: false;
}

export const replanningService = {
  apply(parcial_id: number, proposal: PropuestaRespuesta) {
    return api<{ aplicado: boolean; actualizadas: number }>('/api/v1/automatizacion/replanificar/aplicar', {
      method: 'POST', body: JSON.stringify({parcial_id, fecha_no_laborable: proposal.fecha_original,
        cambios: proposal.propuestas.map(p => ({actividad_id:p.id, fecha:p.fecha_propuesta, semana_id:p.semana_id}))}),
    });
  },
  getParciales(): Promise<Parcial[]> {
    return api<Parcial[]>('/api/v1/parciales');
  },

  getPropuesta(parcial_id: number, fecha_no_laborable: string): Promise<PropuestaRespuesta> {
    return api<PropuestaRespuesta>('/api/v1/automatizacion/replanificar/propuesta', {
      method: 'POST',
      body: JSON.stringify({ parcial_id, fecha_no_laborable }),
    });
  },
};

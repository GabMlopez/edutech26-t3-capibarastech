import { api } from './client';

export interface AIPromptRequest {
  parcialId: number;
  subject: string;
  courseId: string;
  topic: string;

  /** Rango horario sugerido para la semana de actividades generadas. */
  startDate?: string;
  endDate?: string;
  startTime?: string;
  endTime?: string;
}

export interface AIWeeklyPlanItem {
  id: string;
  tipo: string;
  titulo: string;
  descripcion: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  aula?: string;
  tema?: string;
  selected: boolean;
}

export interface AIWeeklyPlan {
  id: string;
  topic: string;
  items: AIWeeklyPlanItem[];
  /** La generación siempre exige confirmación explícita antes de cualquier escritura. */
  requiereConfirmacion: true;
  fuente: string;
}

const PLAN_ENDPOINT = '/api/v1/academico/planificar';

/**
 * Genera una propuesta semanal de actividades a partir del tema, el rango horario
 * y el enfoque pedagógico. Nunca devuelve actividades falsas: si el webhook de
 * generación de n8n no está integrado o falla, se rechaza la operación.
 */
export const aiAssistantService = {
  async generateWeeklyPlan(request: AIPromptRequest): Promise<AIWeeklyPlan> {
    const res = await api<AIWeeklyPlan>(PLAN_ENDPOINT, {
      method: 'POST',
      body: JSON.stringify({
        parcial_id: request.parcialId,
        tema: request.topic,
        asignatura: request.subject,
        curso_id: request.courseId,
        desde: request.startDate,
        hasta: request.endDate,
        hora_inicio: request.startTime,
        hora_fin: request.endTime,
      }),
    });
    const payload = res as AIWeeklyPlan & {
      aplicado?: boolean;
      decision?: string;
      actividades?: AIWeeklyPlanItem[];
    };
    if (
      payload?.aplicado !== false ||
      payload.decision !== 'propuesta' ||
      !Array.isArray(payload.actividades)
    ) {
      throw new Error('La generación devolvió una propuesta inválida.');
    }
    const proposed = payload.actividades;
    if (proposed.length === 0) {
      throw new Error('La generación no encontró actividades para el rango solicitado.');
    }
    if (
      proposed.some(
        item =>
          !item ||
          !item.titulo ||
          !item.fecha ||
          !item.tipo ||
          !item.hora_inicio ||
          !item.hora_fin ||
          typeof item.descripcion !== 'string'
      )
    ) {
      throw new Error('La propuesta del webhook carece de campos obligatorios; no se guardó nada.');
    }
    const items = proposed.map((item, i) => ({
      ...item,
      id: String(item.id ?? `propuesta-${i}`),
      selected: true,
    }));
    return {
      id: res.id ?? '',
      topic: res.topic ?? request.topic,
      items,
      requiereConfirmacion: true,
      fuente: res.fuente ?? 'propuesta',
    };
  },
};

import type { PartialConfig } from '@/types/planning';
import { api } from './client';

export interface ApiPartial {
  id: number;
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
}
export interface ApiWeek {
  id: number;
  parcial_id: number;
  numero: number;
  fecha_inicio: string;
  fecha_fin: string;
}
export interface ApiTema {
  id: number;
  parcial_id: number;
  nombre: string;
}
export interface SyllabusResumen {
  parcialId: string;
  total: number;
  completados: number;
}

export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const planningService = {
  async getPartials(): Promise<PartialConfig[]> {
    const data = await api<ApiPartial[]>('/api/v1/parciales');
    const today = localDate();
    return data.map((p, i) => ({
      id: String(p.id),
      name: p.nombre,
      order: i + 1,
      startDate: p.fecha_inicio,
      endDate: p.fecha_fin,
      isCurrent: p.fecha_inicio <= today && p.fecha_fin >= today,
    }));
  },
  createPartial(nombre: string, fecha_inicio: string, fecha_fin: string) {
    return api<ApiPartial>('/api/v1/parciales', {
      method: 'POST',
      body: JSON.stringify({ nombre, fecha_inicio, fecha_fin }),
    });
  },
  getWeeks(id: string) {
    return api<ApiWeek[]>(`/api/v1/parciales/${encodeURIComponent(id)}/semanas`);
  },
  async getTemas(parcialId: string, asignatura?: string): Promise<ApiTema[]> {
    return api<ApiTema[]>(
      `/api/v1/parciales/${encodeURIComponent(parcialId)}/temas${asignatura ? `?asignatura=${encodeURIComponent(asignatura)}` : ''}`
    );
  },
  async getTemaResumen(parcialId: string, asignatura?: string): Promise<SyllabusResumen> {
    const data = await api<{ total?: number; completados?: number }>(
      `/api/v1/parciales/${encodeURIComponent(parcialId)}/temas/resumen${asignatura ? `?asignatura=${encodeURIComponent(asignatura)}` : ''}`
    );
    const r = Array.isArray(data) ? data[0] : data;
    return { parcialId, total: r?.total ?? 0, completados: r?.completados ?? 0 };
  },
};

import type {
  Activity,
  ActivityFilterOptions,
  ActivityStatus,
  ActivityType,
} from '@/types/activity';
import { api } from './client';
import { planningService, localDate, type ApiWeek } from './planning.service';

const labels = {
  clase: 'Clase',
  tarea: 'Deber',
  leccion: 'Lección',
  prueba: 'Prueba',
  examen: 'Examen',
  tutoria: 'Tutoría',
} as const;
const types: Record<ActivityType, keyof typeof labels> = {
  Clase: 'clase',
  Deber: 'tarea',
  Lección: 'leccion',
  Prueba: 'prueba',
  Examen: 'examen',
  Evaluación: 'prueba',
  Tutoría: 'tutoria',
};
const states = {
  planificada: 'Programada',
  dictada: 'Completada',
  reprogramada: 'Reprogramada',
  cancelada: 'Cancelada',
} as const;
const codes: Partial<Record<ActivityStatus, keyof typeof states>> = {
  Programada: 'planificada',
  Completada: 'dictada',
  Reprogramada: 'reprogramada',
  Cancelada: 'cancelada',
};
interface Row {
  id: number;
  semana_id: number;
  curso_id?: string;
  titulo: string;
  descripcion: string;
  tipo: keyof typeof labels;
  tema?: string;
  asignatura?: string;
  fecha: string;
  hora_inicio: string | null;
  hora_fin: string | null;
  aula: string;
  estado: keyof typeof states;
  ajuste_inclusion?: number;
  detalle_inclusion?: string;
  justificacion_atraso?: string;
  fecha_original?: string | null;
  tiene_evidencia?: boolean;
}
interface Page {
  items: Row[];
  total: number;
}

async function weeks() {
  return (
    await Promise.all(
      (await planningService.getPartials()).map(p => planningService.getWeeks(p.id))
    )
  ).flat();
}

function model(r: Row, w?: ApiWeek): Activity {
  return {
    id: String(r.id),
    title: r.titulo,
    description: r.descripcion,
    tema: r.tema,
    type: labels[r.tipo],
    date: r.fecha,
    startTime: r.hora_inicio?.slice(0, 5) ?? '',
    endTime: r.hora_fin?.slice(0, 5) ?? '',
    classroom: r.aula,
    status: r.estado === 'planificada' && r.fecha < localDate() ? 'Atrasada' : states[r.estado],
    subjectId: '',
    subjectName: r.asignatura?.trim() || 'Sin asignatura',
    courseId: r.curso_id ?? '',
    courseName: r.curso_id ?? 'Sin curso',
    parallel: '',
    partialId: w ? String(w.parcial_id) : '',
    weekNumber: w?.numero ?? 0,
    ajusteInclusion: r.ajuste_inclusion === 1,
    detalleInclusion: r.detalle_inclusion || undefined,
    justificacionAtraso: r.justificacion_atraso || undefined,
    fechaOriginal: r.fecha_original ?? null,
    hasEvidence: !!r.tiene_evidencia,
  };
}

const path = (id: string) => `/api/v1/actividades/${encodeURIComponent(id)}`;

/** Atomic bulk import: only the explicit confirmation action may call this. */
export async function importGeneratedActivities(
  items: Array<{
    titulo: string;
    descripcion: string;
    tipo: string;
    fecha: string;
    hora_inicio: string;
    hora_fin: string;
    aula?: string;
    tema?: string;
  }>,
  parcialId: number,
  asignatura: string,
  curso_id?: string
) {
  if (!items.length || items.length > 500) throw new Error('Selecciona entre 1 y 500 actividades.');
  if (!asignatura.trim())
    throw new Error('Selecciona una asignatura antes de incorporar actividades.');
  const list = await weeks();
  const actividades = items.map(item => {
    const semana = list.find(
      w => w.parcial_id === parcialId && w.fecha_inicio <= item.fecha && item.fecha <= w.fecha_fin
    );
    const tipo =
      (Object.keys(labels) as Array<keyof typeof labels>).find(
        k => k === item.tipo.toLowerCase()
      ) ?? types[item.tipo as ActivityType];
    if (!semana) throw new Error(`No existe una semana académica para ${item.fecha}.`);
    if (
      !item.titulo?.trim() ||
      typeof item.descripcion !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(item.fecha) ||
      !item.hora_inicio ||
      !item.hora_fin ||
      item.hora_fin <= item.hora_inicio ||
      !tipo
    ) {
      throw new Error(`La propuesta contiene una actividad inválida para ${item.fecha}.`);
    }
    return {
      semana_id: semana.id,
      titulo: item.titulo,
      descripcion: item.descripcion,
      tipo,
      fecha: item.fecha,
      hora_inicio: item.hora_inicio,
      hora_fin: item.hora_fin,
      aula: item.aula ?? '',
      tema: item.tema ?? '',
      asignatura,
      curso_id,
      estado: 'planificada',
    };
  });
  return api<{ creadas: number; ids: number[] }>('/api/v1/actividades/importar', {
    method: 'POST',
    body: JSON.stringify({ actividades, confirmar: true }),
  });
}

async function save(d: Partial<Activity>, id?: string) {
  const list = await weeks();
  const date = d.date;
  const w = date
    ? list.find(
        x => String(x.parcial_id) === d.partialId && x.fecha_inicio <= date && date <= x.fecha_fin
      )
    : undefined;
  if (date && !w) throw new Error('Selecciona un parcial que incluya la fecha de la actividad.');
  const estado = d.status ? codes[d.status] : undefined;
  if (d.status && !estado && d.status !== 'Atrasada')
    throw new Error('Estado no disponible en la API.');
  const body: Record<string, unknown> = {
    semana_id: w?.id,
    titulo: d.title,
    curso_id: d.courseId,
    descripcion: d.description,
    tipo: d.type ? types[d.type] : undefined,
    fecha: date,
    hora_inicio: d.startTime === undefined ? undefined : d.startTime || null,
    hora_fin: d.endTime === undefined ? undefined : d.endTime || null,
    aula: d.classroom,
    estado,
  };
  if (d.tema !== undefined) body['tema'] = d.tema;
  if (d.subjectName !== undefined)
    body['asignatura'] = d.subjectName === 'Sin asignatura' ? '' : d.subjectName;
  if (d.ajusteInclusion !== undefined) body['ajuste_inclusion'] = d.ajusteInclusion ? 1 : 0;
  if (d.detalleInclusion !== undefined) body['detalle_inclusion'] = d.detalleInclusion;
  if (d.justificacionAtraso !== undefined) body['justificacion_atraso'] = d.justificacionAtraso;
  if (d.fechaOriginal !== undefined) body['fecha_original'] = d.fechaOriginal;
  const r = await api<Row>(id ? path(id) : '/api/v1/actividades', {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify(body),
  });
  return model(
    r,
    list.find(x => x.id === r.semana_id)
  );
}

export const activitiesService = {
  async getAll(filters?: ActivityFilterOptions) {
    const [ws, first] = await Promise.all([weeks(), api<Page>('/api/v1/actividades?limit=500')]);
    const rows = [...first.items];
    while (rows.length < first.total) {
      const page = await api<Page>(`/api/v1/actividades?limit=500&offset=${rows.length}`);
      if (!page.items.length) break;
      rows.push(...page.items);
    }
    const map = new Map(ws.map(w => [w.id, w]));
    const activities = rows
      .map(r => model(r, map.get(r.semana_id)))
      .filter(
        a =>
          (!filters?.type || filters.type === 'Todas' || filters.type === a.type) &&
          (!filters?.status || filters.status === 'Todas' || filters.status === a.status)
      );
    return activities;
  },
  async getById(id: string) {
    const [r, ws] = await Promise.all([api<Row>(path(id)), weeks()]);
    return model(
      r,
      ws.find(w => w.id === r.semana_id)
    );
  },
  create(d: Omit<Activity, 'id'>) {
    return save(d);
  },
  async update(id: string, d: Partial<Activity>) {
    if (d.hasEvidence !== undefined)
      return Promise.reject(new Error('La API no almacena evidencias.'));
    return save(d, id);
  },
  async delete(id: string) {
    await api<void>(path(id), { method: 'DELETE' });
    return true;
  },
  updateStatus(id: string, status: ActivityStatus) {
    if (!codes[status]) return Promise.reject(new Error('Ese estado no se puede asignar.'));
    return save({ status }, id);
  },
  /** Guarda la justificación de atraso manteniendo la actividad original como red (sin reprogramar). */
  async justifyDelay(id: string, reason: string, justification: string) {
    const activity = await this.getById(id);
    const updated = await save(
      {
        ...activity,
        status: 'Atrasada',
        justificacionAtraso: justification,
        delayReason: reason,
        fechaOriginal: activity.date,
      },
      id
    );
    return updated;
  },
};

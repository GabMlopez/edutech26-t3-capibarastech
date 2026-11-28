import { useEffect, useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { SpeechDictation } from '@/components/common/SpeechDictation';
import type { Activity, ActivityType } from '@/types/activity';
import { planningService, localDate, type ApiTema } from '@/services/api/planning.service';
import { api, apiError } from '@/services/api/client';
import type { PartialConfig } from '@/types/planning';
import { scopedData } from '@/auth/demo';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (a: Omit<Activity, 'id'>) => void | Promise<void>;
  initialData?: Activity | null;
  defaultDate?: string;
}
const field = 'mt-1 block w-full rounded border border-[#d4ddd4] bg-white p-2 text-sm';
const button =
  'rounded bg-[#176b5d] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50';
export function ActivityFormModal({ isOpen, onClose, onSave, initialData, defaultDate }: Props) {
  const data = scopedData();
  const [title, setTitle] = useState(''),
    [description, setDescription] = useState(''),
    [tema, setTema] = useState('');
  const [type, setType] = useState<ActivityType>('Clase'),
    [date, setDate] = useState(localDate());
  const [subjectId, setSubjectId] = useState(''),
    [courseId, setCourseId] = useState(''),
    [classroom, setClassroom] = useState('');
  const [partialId, setPartialId] = useState(''),
    [partials, setPartials] = useState<PartialConfig[]>([]),
    [topics, setTopics] = useState<ApiTema[]>([]);
  const [prompt, setPrompt] = useState(''),
    [query, setQuery] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [inclusion, setInclusion] = useState(false),
    [adaptation, setAdaptation] = useState('');
  const subject = data.subjects.find(s => s.id === subjectId);
  const assignments = data.assignments.filter(a => a.subjectId === subjectId);
  const courses = data.classes.filter(c => assignments.some(a => a.classId === c.id));
  const eligible = partials.filter(p => p.startDate <= date && date <= p.endDate);
  const chosen =
    eligible.find(p => p.id === partialId)?.id ?? (eligible.length === 1 ? eligible[0].id : '');
  const rooms = data.rooms.filter(r => r.classId === courseId);
  const day = (new Date(date + 'T12:00:00').getDay() + 6) % 7;
  const schedule = data.schedules.find(
    s => s.subjectId === subjectId && s.classId === courseId && s.day === day
  );
  useEffect(() => {
    if (!isOpen) return;
    setTitle(initialData?.title ?? '');
    setDescription(initialData?.description ?? '');
    setTema(initialData?.tema ?? '');
    setType(initialData?.type ?? 'Clase');
    setDate(initialData?.date ?? defaultDate ?? localDate());
    setSubjectId(
      initialData?.subjectId ||
        data.subjects.find(s => s.name === initialData?.subjectName)?.id ||
        ''
    );
    setCourseId(initialData?.courseId ?? '');
    setClassroom(initialData?.classroom ?? '');
    setPartialId(initialData?.partialId ?? '');
    setPrompt('');
    setQuery('');
    setError('');
    setInclusion(!!initialData?.ajusteInclusion);
    setAdaptation(initialData?.detalleInclusion ?? '');
    let active = true;
    planningService
      .getPartials()
      .then(p => {
        if (active) setPartials(p);
      })
      .catch(e => {
        if (active) setError(apiError(e));
      });
    return () => {
      active = false;
    };
  }, [isOpen, initialData, defaultDate]);
  useEffect(() => {
    setTopics([]);
    if (!isOpen || !chosen || !subject) return;
    let active = true;
    planningService
      .getTemas(chosen, subject.name)
      .then(t => {
        if (active) setTopics(t);
      })
      .catch(e => {
        if (active) setError(apiError(e));
      });
    return () => {
      active = false;
    };
  }, [isOpen, chosen, subject?.name]);
  useEffect(() => {
    if (schedule) {
      setClassroom(data.rooms.find(r => r.id === schedule.roomId)?.name ?? '');
    } else setClassroom('');
  }, [schedule?.id]);
  async function draft(text = prompt) {
    if (!chosen || !text.trim()) return;
    setBusy(true);
    setError('');
    try {
      const d = await api<{
        subjectId: string;
        tema: string;
        titulo: string;
        tipo: ActivityType;
        descripcion: string;
      }>('/api/v1/academico/actividad/borrador', {
        method: 'POST',
        body: JSON.stringify({
          prompt: text,
          parcial_id: Number(chosen),
          asignatura: subject?.name ?? '',
        }),
      });
      setSubjectId(d.subjectId);
      setTema(d.tema);
      setTitle(d.titulo);
      setType(d.tipo);
      setDescription(d.descripcion);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !subject ||
      !chosen ||
      !schedule ||
      !topics.some(t => t.nombre === tema) ||
      !courses.some(c => c.id === courseId)
    )
      return;
    setBusy(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        description,
        tema,
        type,
        date,
        startTime: schedule.start,
        endTime: schedule.end,
        classroom,
        subjectId,
        subjectName: subject.name,
        courseId,
        courseName: courses.find(c => c.id === courseId)?.name ?? '',
        parallel: '',
        status: initialData?.status ?? 'Programada',
        weekNumber: 0,
        partialId: chosen,
        ajusteInclusion: inclusion,
        detalleInclusion: adaptation,
      });
      onClose();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={initialData ? 'Editar actividad académica' : 'Nueva actividad académica'}
      category="Planificación"
      maxWidth="lg"
    >
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <label className="block text-sm">
          Fecha
          <input
            type="date"
            required
            value={date}
            onChange={e => setDate(e.target.value)}
            className={field}
          />
        </label>
        <label className="block text-sm">
          Parcial
          <select
            required
            value={chosen}
            onChange={e => {
              setPartialId(e.target.value);
              setTema('');
            }}
            className={field}
          >
            <option value="">Selecciona un parcial para la fecha</option>
            {eligible.map(p => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Asignatura
          <select
            required
            value={subjectId}
            onChange={e => {
              setSubjectId(e.target.value);
              setTema('');
              setCourseId('');
            }}
            className={field}
          >
            <option value="">Selecciona una asignatura asignada</option>
            {data.subjects.map(s => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <section className="rounded border border-[#dce2da] bg-[#edf3ee] p-3">
          <h3 className="mb-2 text-sm font-semibold">Dicta o escribe la actividad completa</h3>
          <SpeechDictation
            value={prompt}
            onValueChange={setPrompt}
            onTranscript={text => {
              void draft(prompt ? prompt + ' ' + text : text);
            }}
            disabled={busy || !chosen}
            placeholder="Ej.: En Física, una prueba sobre Cinemática; título: Evaluación de movimiento. Resolver cinco ejercicios."
          />
          <button
            type="button"
            disabled={busy || !chosen || !prompt.trim()}
            onClick={() => void draft()}
            className={button + ' mt-2'}
          >
            Completar campos
          </button>
          <p className="mt-2 text-xs">
            Menciona un tema cargado por el supervisor. Revisa los campos antes de registrar.
          </p>
        </section>
        <label className="block text-sm">
          Tema cargado por el supervisor
          <select required value={tema} onChange={e => setTema(e.target.value)} className={field}>
            <option value="">Selecciona un tema del parcial</option>
            {topics.map(t => (
              <option key={t.id} value={t.nombre}>
                {t.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Nombre de la actividad
          <input
            required
            maxLength={200}
            value={title}
            onChange={e => setTitle(e.target.value)}
            className={field}
          />
        </label>
        <label className="block text-sm">
          Tipo de actividad
          <select
            value={type}
            onChange={e => setType(e.target.value as ActivityType)}
            className={field}
          >
            {['Clase', 'Deber', 'Lección', 'Prueba', 'Examen', 'Tutoría'].map(t => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Descripción
          <textarea
            maxLength={2000}
            value={description}
            onChange={e => setDescription(e.target.value)}
            className={field}
          />
        </label>
        <label className="block text-sm">
          Buscar curso
          <input
            placeholder="Ej.: 4to, 5to"
            value={query}
            onChange={e => setQuery(e.target.value)}
            className={field}
          />
        </label>
        <label className="block text-sm">
          Curso y paralelo
          <select
            required
            value={courseId}
            onChange={e => setCourseId(e.target.value)}
            className={field}
          >
            <option value="">Selecciona un curso asignado</option>
            {courses
              .filter(
                c =>
                  !query ||
                  c.name.toLowerCase().includes(query.toLowerCase()) ||
                  c.name.match(/\d+/)?.[0] === query.match(/\d+/)?.[0]
              )
              .map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </label>
        <label className="block text-sm">
          Aula
          <select
            required
            value={classroom}
            onChange={e => setClassroom(e.target.value)}
            className={field}
          >
            <option value="">Selecciona un aula del curso</option>
            {rooms.map(r => (
              <option key={r.id} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm">
          {schedule
            ? `Horario del curso: ${schedule.start}–${schedule.end}`
            : 'El supervisor debe registrar el horario de esta materia, curso y día.'}
        </p>
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={inclusion}
            onChange={e => setInclusion(e.target.checked)}
          />
          Aplicar ajuste de inclusión curricular
        </label>
        {inclusion && (
          <textarea
            aria-label="Detalle de adaptación"
            value={adaptation}
            onChange={e => setAdaptation(e.target.value)}
            className={field}
          />
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded border px-4 py-2"
          >
            Cancelar
          </button>
          <button
            disabled={busy || !schedule || !chosen || !topics.some(t => t.nombre === tema)}
            className={button}
          >
            {busy ? 'Procesando…' : 'Guardar actividad'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

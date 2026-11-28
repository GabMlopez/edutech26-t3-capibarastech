import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { SpeechDictation } from '@/components/common/SpeechDictation';
import { Activity, ActivityStatus, ActivityType } from '@/types/activity';
import { planningService, localDate } from '@/services/api/planning.service';
import { apiError } from '@/services/api/client';
import type { PartialConfig } from '@/types/planning';
import { scopedData, type SubjectOption } from '@/auth/demo';

interface ActivityFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (activity: Omit<Activity, 'id'>) => void | Promise<void>;
  initialData?: Activity | null;
  defaultDate?: string;
}

export const ActivityFormModal: React.FC<ActivityFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
  defaultDate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tema, setTema] = useState('');
  const [type, setType] = useState<ActivityType>('Clase');
  const [date, setDate] = useState(defaultDate || localDate());
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('08:00');
  const [classroom, setClassroom] = useState('Aula 14');
  const [partials, setPartials] = useState<PartialConfig[]>([]);
  const [partialId, setPartialId] = useState('');
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<ActivityStatus>('Programada');
  const [ajusteInclusion, setAjusteInclusion] = useState(false);
  const [detalleInclusion, setDetalleInclusion] = useState('');

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title);
      setDescription(initialData.description || '');
      setTema(initialData.tema || initialData.topicName || '');
      setType(initialData.type);
      setDate(initialData.date);
      setStartTime(initialData.startTime);
      setEndTime(initialData.endTime);
      setClassroom(initialData.classroom);
      setPartialId(initialData.partialId);
      setSubjectId(initialData.subjectId);
      setStatus(initialData.status === 'Atrasada' ? 'Programada' : initialData.status);
      setAjusteInclusion(!!initialData.ajusteInclusion);
      setDetalleInclusion(initialData.detalleInclusion || '');
    } else {
      setTitle('');
      setDescription('');
      setTema('');
      setType('Clase');
      setDate(defaultDate || localDate());
      setStartTime('07:00');
      setEndTime('08:00');
      setClassroom('Aula 14');
      setPartialId('');
      setSubjectId('');
      setStatus('Programada');
      setAjusteInclusion(false);
      setDetalleInclusion('');
    }
  }, [initialData, defaultDate, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setError('');
    try {
      const data = scopedData();
      setSubjects(data.subjects.filter(s => data.assignments.some(a => a.subjectId === s.id)));
    } catch (e) { setError(apiError(e)); setSubjects([]); }
    planningService.getPartials().then(data => { if (active) setPartials(data); })
      .catch(e => { if (active) setError(apiError(e)); });
    return () => { active = false; };
  }, [isOpen]);

  const eligible = partials.filter(p => p.startDate <= date && date <= p.endDate);
  const chosen = eligible.find(p => p.id === partialId)?.id ?? (eligible.length === 1 ? eligible[0]?.id ?? '' : '');
  const selectedSubject = subjects.find(s => s.id === subjectId)
    ?? subjects.find(s => s.name === initialData?.subjectName && !subjectId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !chosen || !selectedSubject || saving) return;
    if (startTime && endTime && endTime <= startTime) {
      setError('La hora fin debe ser posterior a la hora de inicio.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        tema: tema.trim() || undefined,
        type,
        date,
        startTime,
        endTime,
        classroom,
        subjectId: selectedSubject.id,
        subjectName: selectedSubject.name,
        courseId: '',
        courseName: 'Sin curso',
        parallel: '',
        status,
        weekNumber: 0,
        partialId: chosen,
        ajusteInclusion,
        detalleInclusion: ajusteInclusion ? detalleInclusion.trim() || undefined : undefined,
      });
      onClose();
    } catch (e) { setError(apiError(e)); } finally { setSaving(false); }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { if (!saving) onClose(); }}
      title={initialData ? 'Editar actividad académica' : 'Nueva actividad académica'}
      category="Gestión de actividades"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <label className="block text-xs font-semibold">Asignatura
          <select required value={selectedSubject?.id ?? ''} onChange={e => setSubjectId(e.target.value)} className="mt-1 block w-full border bg-white p-2">
            <option value="">Selecciona una asignatura asignada</option>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="block text-xs font-semibold">Parcial
          <select required value={chosen} onChange={e => setPartialId(e.target.value)} className="mt-1 block w-full border bg-white p-2">
            <option value="">Selecciona un parcial para la fecha</option>
            {eligible.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Título de la actividad *
            <input
              type="text"
              required
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder="Ej. Movimiento rectilíneo uniformemente variado (MRUV)"
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2.5 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            />
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Tema curricular
            <input
              type="text"
              value={tema}
              onChange={e => setTema(e.target.value)}
              placeholder="Ej. Cinemática: MRU y MRUV"
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2.5 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            />
          </label>
          <p className="mt-1 text-[11px] text-[#89948e]">El tema puede registrarse o casarse con un tema del parcial al guardarse.</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Descripción o contenido a desarrollar
            <SpeechDictation
              value={description}
              onValueChange={setDescription}
              placeholder="Detalle conceptual, ejercicios o instrucciones... (dicta o escribe)"
              maxLength={2000}
              id="actividad-descripcion"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Tipo de actividad
              <select
                value={type}
                onChange={e => setType(e.target.value as ActivityType)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                <option value="Clase">Clase</option>
                <option value="Deber">Deber</option>
                <option value="Lección">Lección</option>
                <option value="Prueba">Prueba</option>
                <option value="Examen">Examen</option>
                <option value="Tutoría">Tutoría</option>
              </select>
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Estado inicial
              <select
                value={status}
                onChange={e => setStatus(e.target.value as ActivityStatus)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                <option value="Programada">Programada</option>
                <option value="Reprogramada">Reprogramada</option>
                <option value="Completada">Completada</option>
                <option value="Cancelada">Cancelada</option>
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Fecha
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Hora inicio
              <input
                type="time"
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Hora fin
              <input
                type="time"
                value={endTime}
                onChange={e => setEndTime(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Aula o laboratorio
              <input
                type="text"
                value={classroom}
                onChange={e => setClassroom(e.target.value)}
                placeholder="Ej. Aula 14 / Lab 2"
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>
        </div>

        {/* Ajuste de inclusión: switch accionado por el docente (DCI). */}
        <div className="border border-[#dce2da] bg-[#fbfcf9] p-3.5">
          <label className="flex cursor-pointer items-start gap-2 text-xs font-semibold text-[#46564d]">
            <input
              type="checkbox"
              checked={ajusteInclusion}
              onChange={e => setAjusteInclusion(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#176b5d]"
            />
            <span>
              Aplicar ajuste de inclusión curricular (DCI) a esta actividad
              <span className="mt-1 block text-[11px] font-normal text-[#718078]">
                El docente activa el switch y describe la adaptación; no se infiere del dictado.
              </span>
            </span>
          </label>
          {ajusteInclusion && (
            <div className="mt-3">
              <label className="block text-xs font-semibold text-[#46564d]">
                Detalle de la adaptación
                <textarea
                  rows={2}
                  value={detalleInclusion}
                  onChange={e => setDetalleInclusion(e.target.value)}
                  placeholder="Ej. Material visual ampliado y tiempo adicional en taller..."
                  className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
                />
              </label>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
          <button type="button" onClick={() => { if (!saving) onClose(); }} className="px-4 py-2.5 text-xs font-medium text-[#718078] hover:text-[#202b28]">
            Cancelar
          </button>
          <button type="submit" disabled={saving || !chosen} className="bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40">
            {initialData ? 'Guardar cambios' : 'Registrar actividad'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

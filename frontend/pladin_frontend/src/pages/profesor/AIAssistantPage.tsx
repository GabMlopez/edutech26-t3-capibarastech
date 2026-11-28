import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Badge } from '@/components/common/Badge';
import { aiAssistantService, AIWeeklyPlan } from '@/services/api/ai-assistant.service';
import { replanningService, type PropuestaRespuesta } from '@/services/api/replanning.service';
import { importGeneratedActivities } from '@/services/api/activities.service';
import { localDate, planningService } from '@/services/api/planning.service';
import { apiError } from '@/services/api/client';
import { Activity } from '@/types/activity';
import { LayoutContextType } from '@/layouts/ProfessorLayout';
import { scopedData, type SubjectOption } from '@/auth/demo';

type AIView = 'generacion' | 'replanificacion';

export const AIAssistantPage: React.FC = () => {
  const { setNotice } = useOutletContext<LayoutContextType>();
  const [view, setView] = useState<AIView>('generacion');
  const [planningPartials, setPlanningPartials] = useState<
    Array<{ id: string; name: string; startDate: string; endDate: string }>
  >([]);
  const [planningPartialId, setPlanningPartialId] = useState('');
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [catalogTopics, setCatalogTopics] = useState<Array<{ id: number; nombre: string }>>([]);
  const scope = scopedData();
  useEffect(() => {
    setCatalogTopics([]);
    setPromptTopic('');
    setProposal(null);
    if (planningPartialId && subjectId)
      void planningService
        .getTemas(planningPartialId, scope.subjects.find(s => s.id === subjectId)?.name)
        .then(setCatalogTopics)
        .catch(e => setGenerationError(apiError(e)));
  }, [planningPartialId, subjectId]);
  useEffect(() => {
    try {
      const data = scopedData();
      setSubjects(data.subjects.filter(s => data.assignments.some(a => a.subjectId === s.id)));
    } catch (e) {
      setGenerationError(apiError(e));
    }
    planningService
      .getPartials()
      .then(p => {
        setPlanningPartials(p);
        setPlanningPartialId(p.find(x => x.isCurrent)?.id ?? p[0]?.id ?? '');
      })
      .catch(e => setGenerationError(apiError(e)));
    replanningService
      .getParciales()
      .then(setParciales)
      .catch(e => setReplanError(apiError(e)));
  }, []);

  // Generation state
  const [promptTopic, setPromptTopic] = useState('');

  const [startDate, setStartDate] = useState(localDate());
  const [endDate, setEndDate] = useState(localDate(new Date(Date.now() + 6 * 86400000)));
  const selectedPeriod = planningPartials.find(p => p.id === planningPartialId);
  useEffect(() => {
    if (selectedPeriod) {
      setStartDate(selectedPeriod.startDate);
      setEndDate(selectedPeriod.endDate);
      setProposal(null);
    }
  }, [selectedPeriod?.id, selectedPeriod?.startDate, selectedPeriod?.endDate]);
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('08:00');

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState('');
  const [proposal, setProposal] = useState<AIWeeklyPlan | null>(null);
  const selectedSubject = subjects.find(s => s.id === subjectId);

  // Replan state
  const [parciales, setParciales] = useState<
    { id: number; nombre: string; fecha_inicio: string; fecha_fin: string }[]
  >([]);
  const [parcialId, setParcialId] = useState<number | ''>('');
  const [fechaNoLaborable, setFechaNoLaborable] = useState('');
  const [justificacion, setJustificacion] = useState('');
  const [propuestaReplan, setPropuestaReplan] = useState<PropuestaRespuesta | null>(null);
  const [isGeneratingReplan, setIsGeneratingReplan] = useState(false);
  const [replanError, setReplanError] = useState('');
  const [applying, setApplying] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptTopic.trim()) return;
    if (!planningPartialId) {
      setGenerationError('Selecciona un parcial antes de generar.');
      return;
    }
    if (!selectedSubject || !courseId) {
      setGenerationError('Selecciona una asignatura asignada antes de generar.');
      return;
    }
    if (
      !selectedPeriod ||
      startDate < selectedPeriod.startDate ||
      endDate > selectedPeriod.endDate ||
      endDate < startDate ||
      endTime <= startTime
    ) {
      setGenerationError('Revisa el rango de fechas y horas antes de generar.');
      return;
    }
    setIsGenerating(true);
    setGenerationError('');
    setProposal(null);
    try {
      const res = await aiAssistantService.generateWeeklyPlan({
        parcialId: Number(planningPartialId),
        subject: selectedSubject.name,
        courseId,
        topic: promptTopic.trim(),

        startDate,
        endDate,
        startTime,
        endTime,
      });
      setProposal(res);
    } catch (err) {
      setGenerationError(apiError(err));
      setProposal(null);
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleItemSelection = (itemId: string) => {
    if (!proposal) return;
    setProposal({
      ...proposal,
      items: proposal.items.map(item =>
        item.id === itemId ? { ...item, selected: !item.selected } : item
      ),
    });
  };

  const handleAcceptProposal = async () => {
    if (!proposal) return;
    if (!selectedSubject || !courseId) {
      setGenerationError('Selecciona una asignatura asignada antes de incorporar.');
      return;
    }
    const selected = proposal.items.filter(i => i.selected);
    if (selected.length === 0) {
      setNotice('Selecciona al menos una actividad de la propuesta para incorporar.', 'warning');
      return;
    }
    if (
      !window.confirm(
        `¿Incorporar ${selected.length} ${selected.length === 1 ? 'actividad' : 'actividades'} generadas en tu planificación?`
      )
    ) {
      return;
    }
    setIsGenerating(true);
    setGenerationError('');
    try {
      const result = await importGeneratedActivities(
        selected,
        Number(planningPartialId),
        selectedSubject.name,
        courseId
      );
      setProposal(null);
      setNotice(
        `${result.creadas} ${result.creadas === 1 ? 'actividad fue' : 'actividades fueron'} incorporadas a la planificación.`,
        'success'
      );
    } catch (e) {
      setGenerationError(apiError(e));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateReplan = async () => {
    if (!parcialId || !fechaNoLaborable) return;
    setIsGeneratingReplan(true);
    setReplanError('');
    setPropuestaReplan(null);
    try {
      const res = await replanningService.getPropuesta(parcialId, fechaNoLaborable);
      setPropuestaReplan(res);
    } catch (e) {
      setReplanError(apiError(e));
    } finally {
      setIsGeneratingReplan(false);
    }
  };

  const handleApplyReplan = async () => {
    if (!parcialId || !propuestaReplan) return;
    if (
      !window.confirm(
        '¿Confirmas guardar la replanificación? Esta acción reescribirá las fechas propuestas.'
      )
    ) {
      return;
    }
    setApplying(true);
    setReplanError('');
    try {
      const res = await replanningService.apply(parcialId, propuestaReplan, justificacion);
      setPropuestaReplan(null);
      setJustificacion('');
      setNotice(`${res.actualizadas} actividades reprogramadas y guardadas.`, 'success');
    } catch (e) {
      setReplanError(apiError(e));
    } finally {
      setApplying(false);
    }
  };

  const formatFecha = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Date(y, m - 1, d).toLocaleDateString('es-EC', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Herramientas pedagógicas
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Asistente de planificación
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Genera planes semanales con IA desde un tema y rango horario; las propuestas requieren
            confirmación explícita antes de guardarse.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex border-b border-[#dce2da]">
        <button
          onClick={() => {
            setView('generacion');
            setProposal(null);
            setGenerationError('');
          }}
          className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
            view === 'generacion'
              ? 'border-[#176b5d] text-[#176b5d]'
              : 'border-transparent text-[#718078] hover:text-[#202b28]'
          }`}
        >
          Generación semanal con IA
        </button>
        <button
          onClick={() => {
            setView('replanificacion');
            setPropuestaReplan(null);
            setReplanError('');
          }}
          className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
            view === 'replanificacion'
              ? 'border-[#176b5d] text-[#176b5d]'
              : 'border-transparent text-[#718078] hover:text-[#202b28]'
          }`}
        >
          Propuestas de replanificación
        </button>
      </div>

      {view === 'generacion' && (
        <>
          <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-6">
            <form onSubmit={handleGenerate} className="space-y-4">
              <label className="block text-xs font-semibold text-[#46564d]">
                Asignatura
                <select
                  required
                  value={subjectId}
                  onChange={e => {
                    setSubjectId(e.target.value);
                    setProposal(null);
                  }}
                  className="mt-1.5 block w-full border bg-white p-2"
                >
                  <option value="">Selecciona una asignatura asignada</option>
                  {subjects.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs">
                Curso asignado
                <select
                  required
                  value={courseId}
                  onChange={e => {
                    setCourseId(e.target.value);
                    setProposal(null);
                  }}
                  className="mt-1 block w-full rounded border bg-white p-2"
                >
                  <option value="">Selecciona un curso</option>
                  {scope.classes
                    .filter(c =>
                      scope.assignments.some(a => a.classId === c.id && a.subjectId === subjectId)
                    )
                    .map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#46564d]">
                Parcial
                <select
                  required
                  value={planningPartialId}
                  onChange={e => {
                    setPlanningPartialId(e.target.value);
                    setProposal(null);
                  }}
                  className="mt-1.5 block w-full border bg-white p-2"
                >
                  <option value="">Selecciona un parcial</option>
                  {planningPartials.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.startDate} a {p.endDate}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <label className="block text-xs font-semibold text-[#46564d]">
                  Tema cargado por el supervisor *
                  <select
                    required
                    value={promptTopic}
                    onChange={e => {
                      setPromptTopic(e.target.value);
                      setProposal(null);
                    }}
                    className="mt-2 w-full rounded border bg-white p-2"
                  >
                    <option value="">Selecciona un tema del supervisor</option>
                    {catalogTopics.map(t => (
                      <option key={t.id} value={t.nombre}>
                        {t.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="mt-1 text-[11px] text-[#89948e]">
                  Selecciona el tema del parcial. La generación produce una propuesta que deberás
                  revisar y confirmar.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-[#46564d]">
                    Fecha inicio
                    <input
                      type="date"
                      required
                      min={selectedPeriod?.startDate}
                      max={selectedPeriod?.endDate}
                      value={startDate}
                      onChange={e => setStartDate(e.target.value)}
                      className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                    />
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#46564d]">
                    Fecha fin
                    <input
                      type="date"
                      required
                      min={startDate || selectedPeriod?.startDate}
                      max={selectedPeriod?.endDate}
                      value={endDate}
                      onChange={e => setEndDate(e.target.value)}
                      className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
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
                      className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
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
                      className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="inline-flex items-center gap-2 rounded bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
                >
                  <Icon name="sparkles" size={15} />
                  {isGenerating ? 'Generando propuesta...' : 'Generar propuesta semanal →'}
                </button>
              </div>
            </form>
          </div>

          {generationError && (
            <div className="mt-6 border border-[#e4c9a8] bg-[#fbf5eb] p-4">
              <p className="text-xs font-semibold text-[#86591e]">
                No se pudo generar la propuesta.
              </p>
              <p className="mt-1 text-xs text-[#86591e]">{generationError}</p>
              <p className="mt-2 text-[11px] text-[#86591e]">
                No se generaron actividades de muestra. Revisa la configuración del webhook de n8n.
              </p>
            </div>
          )}

          {proposal && (
            <div className="mt-8 border border-[#176b5d]/30 bg-[#fbfcf9] p-6 shadow-xs animate-in fade-in duration-200">
              <div className="flex flex-col justify-between gap-3 border-b border-[#dce2da] pb-4 sm:flex-row sm:items-center">
                <div>
                  <span className="rounded bg-[#edf3ee] px-2.5 py-1 text-[10px] font-semibold uppercase text-[#176b5d]">
                    Propuesta generada · requiere confirmación
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-[#1d2c25]">
                    Plan semanal: {proposal.topic}
                  </h2>
                  <p className="mt-1 text-[11px] text-[#718078]">
                    {proposal.items.length} actividades propuestas ({proposal.fuente}) para el rango{' '}
                    {startDate} → {endDate}.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProposal(null)}
                    className="rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#6d7c74]"
                  >
                    Descartar
                  </button>
                  <button
                    type="button"
                    onClick={handleAcceptProposal}
                    disabled={isGenerating}
                    className="rounded bg-[#176b5d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
                  >
                    {isGenerating ? 'Guardando…' : 'Confirmar e incorporar actividades'}
                  </button>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {proposal.items.map(item => (
                  <label
                    key={item.id}
                    className={`flex cursor-pointer items-start gap-3 border p-3.5 transition-colors ${
                      item.selected
                        ? 'border-[#176b5d] bg-[#f8fbf8]'
                        : 'border-[#dce2da] bg-white opacity-60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() => toggleItemSelection(item.id)}
                      className="mt-0.5 accent-[#176b5d]"
                    />
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-[#293831]">
                          {item.hora_inicio} – {item.hora_fin}
                        </span>
                        <Badge type={item.tipo as Activity['type']}>{item.tipo}</Badge>
                        <span className="text-[#89948e]">{item.fecha}</span>
                      </div>
                      <h4 className="mt-1 text-xs font-semibold text-[#1d2c25]">{item.titulo}</h4>
                      <p className="mt-0.5 text-xs text-[#5b6a62]">{item.descripcion}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {view === 'replanificacion' && (
        <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-6">
          <h2 className="text-base font-semibold text-[#1d2c25]">
            1. Selecciona el parcial y el día no laborable
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#46564d]">
                Parcial
                <select
                  value={parcialId}
                  onChange={e => {
                    setParcialId(e.target.value === '' ? '' : Number(e.target.value));
                    setPropuestaReplan(null);
                  }}
                  className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                >
                  <option value="">Selecciona un parcial…</option>
                  {parciales.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} · {p.fecha_inicio} a {p.fecha_fin}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={async () => {
                  const data = await replanningService.getParciales();
                  setParciales(data);
                }}
                className="mt-2 text-[11px] font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
              >
                Recargar parciales
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#46564d]">
                Día no laborable
                <input
                  type="date"
                  value={fechaNoLaborable}
                  onChange={e => {
                    setFechaNoLaborable(e.target.value);
                    setPropuestaReplan(null);
                  }}
                  className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                />
              </label>
            </div>
          </div>
          <label className="mt-4 block text-xs font-semibold text-[#46564d]">
            Justificación del atraso (obligatoria para eventualidades fuera del calendario de
            feriados)
            <textarea
              value={justificacion}
              onChange={e => setJustificacion(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Explica la eventualidad y su efecto en la planificación"
              className="mt-2 w-full rounded border bg-white p-2"
            />
          </label>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={handleGenerateReplan}
              disabled={!parcialId || !fechaNoLaborable || isGeneratingReplan}
              className="inline-flex items-center gap-2 rounded bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
            >
              <Icon name="sparkles" size={15} />
              {isGeneratingReplan
                ? 'Generando propuesta…'
                : 'Generar propuesta de replanificación →'}
            </button>
          </div>

          {replanError && (
            <div className="mt-6 border border-[#e4c9a8] bg-[#fbf5eb] p-4">
              <p className="text-xs font-semibold text-[#86591e]">
                No se pudo generar la propuesta.
              </p>
              <p className="mt-1 text-xs text-[#86591e]">{replanError}</p>
            </div>
          )}

          {propuestaReplan && (
            <div className="mt-8 border border-[#176b5d]/30 bg-[#fbfcf9] p-6">
              <div className="flex flex-col justify-between gap-3 border-b border-[#dce2da] pb-4 sm:flex-row sm:items-center">
                <div>
                  <span className="rounded bg-[#eaf1eb] px-2.5 py-1 text-[10px] font-semibold uppercase text-[#176b5d]">
                    Vista previa · aplicado: {String(propuestaReplan.aplicado)}
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-[#1d2c25]">
                    Propuesta de replanificación
                  </h2>
                </div>
                <span className="self-start rounded border border-[#dce2da] bg-[#f0f3ee] px-3 py-1.5 text-xs font-semibold text-[#46564d] sm:self-auto">
                  {propuestaReplan.decision}
                </span>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 border border-[#e5e9e2] bg-[#f8faf6] p-4 text-xs sm:grid-cols-2">
                <div>
                  <p className="text-[10px] text-[#718078]">Fecha original (día no laborable)</p>
                  <p className="mt-0.5 font-semibold text-[#293831]">
                    {formatFecha(propuestaReplan.fecha_original)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#718078]">Siguiente paso</p>
                  <p className="mt-0.5 font-semibold text-[#293831]">
                    {propuestaReplan.siguiente_paso}
                  </p>
                </div>
              </div>

              {propuestaReplan.propuestas.length > 0 && (
                <div className="mt-5 overflow-x-auto border border-[#dce2da] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#dce2da] bg-[#f0f3ee] text-[10px] font-semibold uppercase text-[#697970]">
                      <tr>
                        <th className="p-3">Actividad</th>
                        <th className="p-3">Nueva fecha propuesta</th>
                        <th className="p-3">Semana</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e9e2]">
                      {propuestaReplan.propuestas.map(p => (
                        <tr key={p.id} className="hover:bg-[#fbfcf9]">
                          <td className="p-3 font-semibold text-[#1d2c25]">{p.titulo}</td>
                          <td className="p-3 font-semibold text-[#176b5d]">
                            {formatFecha(p.fecha_propuesta)}
                          </td>
                          <td className="p-3 text-[#718078]">Semana {p.semana_id}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="mt-5 border-t border-[#e5e9e2] pt-4 text-[11px] text-[#718078]">
                La propuesta no cambia el calendario hasta que confirmes el guardado.
              </p>
              {propuestaReplan.decision === 'confirmacion_requerida' &&
                propuestaReplan.propuestas.length > 0 && (
                  <button
                    type="button"
                    disabled={applying}
                    onClick={handleApplyReplan}
                    className="mt-4 rounded bg-[#176b5d] px-4 py-2 text-sm text-white disabled:opacity-50"
                  >
                    {applying ? 'Guardando…' : 'Guardar replanificación'}
                  </button>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

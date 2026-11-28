import { scopedData } from '@/auth/demo';
import { apiError } from '@/services/api/client';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Badge } from '@/components/common/Badge';
import { ActivityDetailModal } from '@/components/activities/ActivityDetailModal';
import { ActivityFormModal } from '@/components/activities/ActivityFormModal';
import { Activity, ActivityType, ActivityStatus } from '@/types/activity';
import { PartialConfig } from '@/types/planning';
import { activitiesService } from '@/services/api/activities.service';
import { localDate, planningService } from '@/services/api/planning.service';

import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const PlanningPage: React.FC = () => {
  const { setNotice, openNewActivityModal, openImportModal, openDelayModal, refreshActivitiesKey } =
    useOutletContext<LayoutContextType>();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [partials, setPartials] = useState<PartialConfig[]>([]);
  const [selectedPartialId, setSelectedPartialId] = useState('');
  const [topicProgress, setTopicProgress] = useState<{total:number;completed:number} | null>(null);
  useEffect(() => {
    if (!selectedPartialId) { return; }
    let active = true;
    setTopicProgress(null);
    planningService.getTemaResumen(selectedPartialId).then(r => { if(active) setTopicProgress({total:r.total, completed:r.completados}); }).catch(e => { if(active) setNotice(apiError(e),'warning'); });
    return () => { active = false; };
  }, [selectedPartialId, refreshActivitiesKey, setNotice]);

  // Month navigation (e.g. Noviembre 2026)
  const [monthOffset, setMonthOffset] = useState(0);

  // Filters
  const [subjectFilter, setSubjectFilter] = useState('Todas');
  const [typeFilter, setTypeFilter] = useState<ActivityType | 'Todas'>('Todas');

  // Selected date & detail modals
  const [selectedDate, setSelectedDate] = useState(localDate());
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  useEffect(() => {
    activitiesService.getAll().then(setActivities).catch(e => setNotice(apiError(e), 'warning'));
    planningService.getPartials().then(data => {
      setPartials(data);
      setSelectedPartialId(prev => data.some(p=>p.id===prev)?prev:(data.find(p=>p.isCurrent)?.id??data[0]?.id??''));
    }).catch(e=>setNotice(apiError(e), 'warning'));
  }, [refreshActivitiesKey, setNotice]);

  // Initial selection jump: show the current partial's month (or the partial's start month
  // when it is not current). Runs only once, so refreshes never reset month navigation.
  const didInitialPartialJump = useRef(false);
  useEffect(() => {
    if (didInitialPartialJump.current) return;
    const p = partials.find(x => x.id === selectedPartialId);
    if (!p) return;
    didInitialPartialJump.current = true;
    const now = new Date();
    const todayStr = localDate(now);
    const isCurrentPartial = p.isCurrent ?? (p.startDate <= todayStr && todayStr <= p.endDate);
    if (isCurrentPartial) {
      setMonthOffset(0);
    } else {
      const start = new Date(p.startDate + 'T12:00:00');
      setMonthOffset((start.getFullYear() - now.getFullYear()) * 12 + start.getMonth() - now.getMonth());
    }
  }, [selectedPartialId, partials]);

  const today = new Date();
  const month = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const currentMonthName = month.toLocaleDateString('es-EC',{month:'long',year:'numeric'});
  const daysInMonth = new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const monthPrefix = localDate(month).slice(0,7);
  const [partialError, setPartialError] = useState('');
  const [creating, setCreating] = useState(false);
  async function createPartial(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form=e.currentTarget; const fields=new FormData(form);
    setCreating(true); setPartialError('');
    try {
      const p=await planningService.createPartial(String(fields.get('name')),String(fields.get('start')),String(fields.get('end')));
      setPartials(await planningService.getPartials()); setSelectedPartialId(String(p.id)); form.reset();
      const target = new Date(p.fecha_inicio+'T12:00:00');
      setMonthOffset((target.getFullYear()-today.getFullYear())*12+target.getMonth()-today.getMonth());
      setSelectedDate(p.fecha_inicio);
    } catch(e) {setPartialError(apiError(e));} finally{setCreating(false);}
  }

  const selectedPartial = partials.find(p=>p.id===selectedPartialId);

  // Inclusive date band of the selected partial (ISO "YYYY-MM-DD" string comparison),
  // so every date between start and end can be tinted in the monthly grid.
  const partialBandStart = selectedPartial?.startDate ?? '';
  const partialBandEnd = selectedPartial?.endDate ?? '';
  const isDateInSelectedPartial = (dateStr: string) =>
    partialBandStart !== '' && partialBandEnd !== '' &&
    dateStr >= partialBandStart && dateStr <= partialBandEnd;
  const valid = activities.filter(a=>a.partialId===selectedPartialId&&a.status!=='Cancelada');
  const done=valid.filter(a=>a.status==='Completada').length;
  const overdue=valid.filter(a=>a.status==='Atrasada').length;

  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Filtered activities
  const filteredActivities = activities.filter(a => {
    if(selectedPartialId && a.partialId!==selectedPartialId) return false;
    if (subjectFilter !== 'Todas' && a.subjectName !== subjectFilter) return false;
    if (typeFilter !== 'Todas' && a.type !== typeFilter) return false;
    return true;
  });

  const getActivitiesForDay = (dayNum: number) => {
    const dayStr = dayNum < 10 ? `0${dayNum}` : `${dayNum}`;
    const dateStr = `${monthPrefix}-${dayStr}`;
    return filteredActivities.filter(a => a.date === dateStr);
  };

  const selectedDayActivities = useMemo(() => {
    return filteredActivities.filter(a => a.date === selectedDate);
  }, [filteredActivities, selectedDate]);

  const handleDaySelect = (dayNum: number) => {
    const dayStr = dayNum < 10 ? `0${dayNum}` : `${dayNum}`;
    const dateStr = `${monthPrefix}-${dayStr}`;
    setSelectedDate(dateStr);
  };

  const handleStatusChange = async (id: string, newStatus: ActivityStatus) => {
    const updated = await activitiesService.updateStatus(id, newStatus).catch(e => {setNotice(apiError(e), 'warning'); return null;});
    if (!updated) return;
    setActivities(prev => prev.map(a => (a.id === id ? updated : a)));
    if (selectedActivity && selectedActivity.id === id) {
      setSelectedActivity(updated);
    }
    setNotice(`Estado de la actividad actualizado a "${newStatus}".`);
  };

  const handleDeleteActivity = async (id: string) => {
    if (!await activitiesService.delete(id).catch(e => {setNotice(apiError(e), 'warning'); return false;})) return;
    setActivities(prev => prev.filter(a => a.id !== id));
    setNotice('La actividad fue eliminada.');
  };

  const handleSaveEdit = async (data: Omit<Activity, 'id'>) => {
    if (!editingActivity) return;
    const updated = await activitiesService.update(editingActivity.id, data);
    setActivities(prev => prev.map(a => (a.id === editingActivity.id ? updated : a)));
    setEditingActivity(null);
    setNotice('Actividad actualizada correctamente.');
  };

  return (
    <div>
      {/* Header section */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
              Planificación académica
            </p>
            <span className="rounded bg-[#edf3ee] px-2 py-0.5 text-[9px] font-bold text-[#176b5d]">
              Vista general mensual
            </span>
          </div>
          <h1 className="mt-1 text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Planificaciones
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Consulta tu calendario mensual, avance del parcial y distribución curricular de actividades.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/profesor/planificaciones/agenda"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[#cbd4cc] bg-white px-3.5 text-xs font-semibold text-[#176b5d] hover:bg-[#edf2ec] transition-colors"
          >
            Ver agenda detallada →
          </Link>

          <button
            onClick={openImportModal}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[#cbd4cc] bg-white px-3.5 text-xs font-semibold text-[#40534a] hover:bg-[#f6f8f4] transition-colors"
          >
            <Icon name="upload" size={15} /> Importar planificación
          </button>

          <button
            onClick={() => openNewActivityModal(selectedDate)}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#176b5d] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#12594d] transition-colors"
          >
            <Icon name="plus" size={15} /> Añadir actividad
          </button>
        </div>
      </div>

      {/* Month Navigation + Filters */}
      <div className="mt-6 flex flex-col justify-between gap-4 border-b border-[#dce2da] pb-5 lg:flex-row lg:items-center">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Subject Filter */}
          <select
            value={subjectFilter}
            onChange={e => setSubjectFilter(e.target.value)}
            className="rounded border border-[#d7ded6] bg-white px-3 py-1.5 text-xs text-[#293831] outline-none"
          >
            <option value="Todas">Todas las materias</option>
            {[...new Set(activities.map(a => a.subjectName))].map(name => <option key={name} value={name}>{name}</option>)}
          </select>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value as ActivityType | 'Todas')}
            className="rounded border border-[#d7ded6] bg-white px-3 py-1.5 text-xs text-[#293831] outline-none"
          >
            <option value="Todas">Todos los tipos</option>
            <option value="Clase">Clase</option>
            <option value="Deber">Deber</option>
            <option value="Lección">Lección</option>
            <option value="Prueba">Prueba</option>
            <option value="Examen">Examen</option>
            <option value="Tutoría">Tutoría</option>
          </select>
        </div>
      </div>

      <label className="mt-4 block text-xs">Parcial del calendario
        <select className="ml-2 border bg-white p-2" value={selectedPartialId} onChange={e=>{
          const p=partials.find(x=>x.id===e.target.value);
          if(!p)return;
          setSelectedPartialId(p.id);
          const target=new Date(p.startDate+'T12:00:00');
          setMonthOffset((target.getFullYear()-today.getFullYear())*12+target.getMonth()-today.getMonth());
          setSelectedDate(p.startDate);
        }}><option value="">Sin parciales</option>{partials.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
      </label>
      <form onSubmit={createPartial} className="mt-4 flex flex-wrap items-end gap-2 border bg-white p-3 text-xs">
        <label>Nombre del parcial <input name="name" required maxLength={200} className="block border p-2" /></label>
        <label>Inicio <input name="start" type="date" required className="block border p-2" /></label>
        <label>Fin <input name="end" type="date" required className="block border p-2" /></label>
        <button disabled={creating} className="rounded bg-[#176b5d] p-2 text-white">Crear parcial</button>
        {partialError && <span role="alert">{partialError}</span>}
      </form>
      <details className="mt-4 rounded border bg-white p-3 text-sm"><summary>Tutorial para profesores</summary><ol className="ml-5 mt-2 list-decimal"><li>Selecciona el parcial y una fecha del calendario.</li><li>Añade una actividad o importa el archivo con el formato requerido.</li><li>Revisa la propuesta del asistente antes de confirmar la incorporación.</li><li>Registra evidencias desde la vista detallada o desde Evidencias de seguimiento.</li></ol></details>
      <div className="mt-2 flex gap-4 text-sm"><Link className="underline" to="/profesor/evidencias">Evidencias</Link></div>
      <details className="mt-2 text-sm"><summary>Mis asignaciones institucionales (demostración)</summary><ul>{scopedData().assignments.map(a=>{const d=scopedData();return <li key={a.id}>{d.subjects.find(s=>s.id===a.subjectId)?.name} · {d.classes.find(c=>c.id===a.classId)?.name}</li>;})}</ul></details>
      {/* Main Grid: Monthly Calendar + Day Agenda Detail */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_.9fr]">
        {/* Calendar Area */}
        <div className="border border-[#dce2da] bg-[#fbfcf9]">
          {/* Month navigation (upper left) */}
          <div className="flex items-center gap-3 border-b border-[#dce2da] bg-[#fbfcf9] px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-[#1d2c25]">
                {currentMonthName}
              </h2>
              <span className="rounded-sm bg-[#e5ebe4] px-2 py-1 text-[10px] font-semibold uppercase text-[#65766c]">
                {selectedPartial?.name || 'Sin parcial seleccionado'}
              </span>
            </div>

            <div className="ml-auto flex items-center overflow-hidden rounded border border-[#d7ded6] bg-white text-xs">
              <button
                onClick={() => setMonthOffset(prev => prev - 1)}
                className="px-2.5 py-1 text-[#718078] hover:bg-[#f0f3ee] hover:text-[#1d2c25]"
                title="Mes anterior"
              >
                ←
              </button>
              <button
                onClick={() => setMonthOffset(0)}
                className="border-x border-[#d7ded6] px-2.5 py-1 font-medium text-[#718078] hover:bg-[#f0f3ee]"
              >
                Actual
              </button>
              <button
                onClick={() => setMonthOffset(prev => prev + 1)}
                className="px-2.5 py-1 text-[#718078] hover:bg-[#f0f3ee] hover:text-[#1d2c25]"
                title="Mes siguiente"
              >
                →
              </button>
            </div>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 border-b border-[#dce2da] bg-[#f0f3ee] text-center text-[11px] font-semibold uppercase text-[#7c8981]">
            <div className="py-2.5">Dom</div>
            <div className="py-2.5">Lun</div>
            <div className="py-2.5">Mar</div>
            <div className="py-2.5">Mié</div>
            <div className="py-2.5">Jue</div>
            <div className="py-2.5">Vie</div>
            <div className="py-2.5">Sáb</div>
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7">
            {Array.from({length:month.getDay()},(_,i)=><div key={`pad-${i}`} aria-hidden/>)}
            {monthDays.map(dayNum => {
              const dayActs = getActivitiesForDay(dayNum);
              const date = `${monthPrefix}-${String(dayNum).padStart(2,'0')}`;
              const isToday = date === localDate(today);
              const isSelected = selectedDate === date;
              const inPartialBand = isDateInSelectedPartial(date);

              return (
                <div
                  key={dayNum}
                  onClick={() => handleDaySelect(dayNum)}
                  className={`min-h-[82px] cursor-pointer border-r border-b border-[#e5e9e2] p-1.5 transition-colors hover:bg-[#f0f4ef] ${inPartialBand
                      ? 'bg-[#dfeee6]'
                      : isSelected
                        ? 'bg-[#eef5ef]'
                        : isToday
                          ? 'bg-[#f7faf6]'
                          : ''
                    } ${isSelected ? 'ring-1 ring-[#176b5d] ring-inset' : ''}`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${isToday
                          ? 'bg-[#176b5d] text-white'
                          : isSelected
                            ? 'bg-[#293831] text-white'
                            : 'text-[#293831]'
                        }`}
                    >
                      {dayNum}
                    </span>
                    {dayActs.length > 0 && (
                      <span className="text-[9px] font-bold text-[#176b5d]">
                        {dayActs.length}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 space-y-1">
                    {activities.filter(a => a.fechaOriginal === date && a.date !== date).map(a => <div key={`original-${a.id}`} className="truncate bg-[#fdf5f3] px-1 text-[9px] text-[#b95039]" title={`Original: ${a.title}. Nueva fecha: ${a.date}`}>{a.title} → {a.date}</div>)}
                    {dayActs.slice(0, 2).map(a => (
                      <div
                        key={a.id}
                        className={`truncate rounded px-1 py-0.5 text-[9px] font-medium ${a.type === 'Examen' || a.type === 'Prueba' || a.type === 'Lección'
                            ? 'bg-[#f5eee5] text-[#8c5b2a]'
                            : a.type === 'Deber'
                              ? 'bg-[#edf2f5] text-[#345369]'
                              : 'bg-[#eaf1eb] text-[#245946]'
                          }`}
                        title={`${a.title} (${a.type} - ${a.startTime})`}
                      >
                        {a.title}
                      </div>
                    ))}
                    {dayActs.length > 2 && (
                      <p className="text-[9px] text-[#718078]">+{dayActs.length - 2} más</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div
            role="list"
            aria-label="Leyenda del calendario"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#dce2da] bg-[#f7f8f5] px-4 py-3 text-[10px] text-[#7b8880]"
          >
            <span role="listitem" className="font-semibold uppercase tracking-wider text-[#526159]">
              Tipo de actividad:
            </span>
            <span role="listitem" className="flex items-center gap-1.5">
              <i className="h-2 w-2 bg-[#43816d]" aria-hidden="true" /> Clase
            </span>
            <span role="listitem" className="flex items-center gap-1.5">
              <i className="h-2 w-2 bg-[#718ba0]" aria-hidden="true" /> Deber
            </span>
            <span role="listitem" className="flex items-center gap-1.5">
              <i className="h-2 w-2 bg-[#a36d3e]" aria-hidden="true" /> Evaluación / Examen / Lección
            </span>
            <span role="listitem" className="flex items-center gap-1.5">
              <i className="h-2 w-2 border border-[#176b5d] bg-[#dfeee6]" aria-hidden="true" /> Parcial
              seleccionado{selectedPartial ? ` (${selectedPartial.name})` : ''}
            </span>

            <div className="ml-auto" aria-hidden="true">
            </div>
          </div>
        </div>

        {/* Selected Day Agenda Detail Side-Panel */}
        <aside className="flex flex-col justify-between border border-[#dce2da] bg-[#fbfcf9] p-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#dce2da] pb-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#87938b]">
                  Día seleccionado
                </p>
                <h3 className="mt-0.5 text-base font-semibold text-[#1d2c25]">
                  {Number(selectedDate.slice(-2))} de {currentMonthName.split(' ')[0]}
                </h3>
              </div>
              <button
                onClick={() => openNewActivityModal(selectedDate)}
                className="text-xs font-semibold text-[#176b5d] hover:underline"
              >
                + Añadir
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {selectedDayActivities.length ? (
                selectedDayActivities.map(a => (
                  <div
                    key={a.id}
                    onClick={() => setSelectedActivity(a)}
                    className="cursor-pointer border border-[#e5e9e2] bg-[#f9faf7] p-3 transition-colors hover:border-[#176b5d]"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <Badge type={a.type}>{a.type}</Badge>
                      <span className="font-semibold text-[#718078]">
                        {a.startTime} – {a.endTime}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-xs font-semibold text-[#1d2c25]">{a.title}</h4>
                    <p className="mt-0.5 text-[11px] text-[#6a7972]">
                      {a.subjectName} · {a.courseName} {a.parallel} · {a.classroom}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-[10px]">
                      <span className="text-[#89948e]">{a.status}</span>
                      <span className="font-semibold text-[#176b5d]">Ver detalle →</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-10 text-center">
                  <p className="text-xs text-[#89948e]">
                    No hay actividades registradas para este día.
                  </p>
                  <button
                    onClick={() => openNewActivityModal(selectedDate)}
                    className="mt-3 text-xs font-semibold text-[#176b5d] underline"
                  >
                    Programar una actividad aquí
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-[#e5e9e2] pt-4">
            <Link
              to="/profesor/planificaciones/agenda"
              className="flex w-full items-center justify-center gap-2 rounded bg-[#edf3ee] py-2 text-xs font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
            >
              Abrir vista semanal de la agenda →
            </Link>
          </div>
        </aside>
      </div>

      {/* Compliance / Sílabo Summary Box */}
      <section className="mt-7 border border-[#dce2da] bg-[#fbfcf9] p-5">
        <div className="flex items-end justify-between border-b border-[#dce2da] pb-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#87938b]">
              Seguimiento: {selectedPartial?.name || 'sin parcial'}
            </p>
            <h2 className="mt-1 text-base font-semibold text-[#1d2c25]">
              Avance de actividades
            </h2>
          </div>
          <Link
            to="/profesor/planificaciones/agenda"
            className="text-[11px] font-semibold text-[#176b5d] hover:underline"
          >
            Ver agenda semanal completa →
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
          <div>
            <p className="text-[25px] font-semibold tracking-tight text-[#1d2c25]">{valid.length}</p>
            <p className="mt-1 text-[11px] text-[#7e8a82]">Actividades planificadas</p>
          </div>
          <div>
            <p className="text-[25px] font-semibold tracking-tight text-[#39745f]">{done}</p>
            <p className="mt-1 text-[11px] text-[#7e8a82]">Desarrolladas</p>
          </div>
          <div>
            <p className="text-[25px] font-semibold tracking-tight text-[#a16d37]">{valid.length-done-overdue}</p>
            <p className="mt-1 text-[11px] text-[#7e8a82]">Pendientes</p>
          </div>
          <div>
            <p className="text-[25px] font-semibold tracking-tight text-[#b95039]">{overdue}</p>
            <p className="mt-1 text-[11px] text-[#7e8a82]">Atrasos identificados</p>
          </div>
        </div>

        <div className="mt-4 h-[5px] w-full bg-[#e3e8e1]">
          <div className="h-full bg-[#43816d]" style={{width: topicProgress?.total ? `${Math.round((100 * topicProgress.completed) / topicProgress.total)}%` : 0}} />
        </div>
        <p className="mt-2 text-right text-[10px] text-[#7e8a82]">
          {topicProgress ? `${topicProgress.completed}/${topicProgress.total} temas completados` : 'Temas no disponibles'}
        </p>
      </section>

      {/* Modals for Activity Detail & Editing */}
      <ActivityDetailModal
        isOpen={!!selectedActivity}
        onClose={() => setSelectedActivity(null)}
        activity={selectedActivity}
        onEdit={act => {
          setSelectedActivity(null);
          setEditingActivity(act);
        }}
        onDelete={handleDeleteActivity}
        onStatusChange={handleStatusChange}
        onJustifyDelay={act => openDelayModal(act)}
      />

      <ActivityFormModal
        isOpen={!!editingActivity}
        onClose={() => setEditingActivity(null)}
        initialData={editingActivity}
        onSave={handleSaveEdit}
      />
    </div>
  );
};

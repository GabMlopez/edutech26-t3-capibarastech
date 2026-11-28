import { localDate, planningService } from '@/services/api/planning.service';
import { apiError } from '@/services/api/client';
import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { ActivityDetailModal } from '@/components/activities/ActivityDetailModal';
import { ActivityFormModal } from '@/components/activities/ActivityFormModal';
import { ActivityTable } from '@/components/activities/ActivityTable';
import { Activity, ActivityStatus } from '@/types/activity';
import { activitiesService } from '@/services/api/activities.service';

import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const PlanningAgendaPage: React.FC = () => {
  const {
    setNotice,
    openNewActivityModal,
    openImportModal,
    openDelayModal,
    openEvidenceRegister,
    refreshActivitiesKey,
  } = useOutletContext<LayoutContextType>();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('Todas');
  const [weekOffset, setWeekOffset] = useState(0); // 0 = Esta semana, 1 = Siguiente, -1 = Anterior
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [topicProgress, setTopicProgress] = useState<{ total: number; completed: number } | null>(
    null
  );
  useEffect(() => {
    let active = true;
    planningService
      .getPartials()
      .then(async p => {
        const partial = p.find(x => x.startDate <= localDate() && localDate() <= x.endDate);
        if (!partial) return;
        const r = await planningService.getTemaResumen(partial.id);
        if (active) setTopicProgress({ total: r.total, completed: r.completados });
      })
      .catch(e => {
        if (active) setNotice(apiError(e), 'warning');
      });
    return () => {
      active = false;
    };
  }, [refreshActivitiesKey, setNotice]);

  useEffect(() => {
    activitiesService
      .getAll()
      .then(setActivities)
      .catch(e => setNotice(apiError(e), 'warning'));
  }, [refreshActivitiesKey, setNotice]);

  const start = new Date();
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + weekOffset * 7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start);
    day.setDate(day.getDate() + i);
    return {
      d: day.getDate(),
      n: day.toLocaleDateString('es-EC', { weekday: 'short' }),
      fullDate: localDate(day),
    };
  });

  const visibleActivities = useMemo(() => {
    return activities.filter(x => subjectFilter === 'Todas' || x.subjectName === subjectFilter);
  }, [activities, subjectFilter]);

  const handleStatusChange = async (id: string, newStatus: ActivityStatus) => {
    const updated = await activitiesService.updateStatus(id, newStatus).catch(e => {
      setNotice(apiError(e), 'warning');
      return null;
    });
    if (!updated) return;
    setActivities(prev => prev.map(a => (a.id === id ? updated : a)));
    if (selectedActivity && selectedActivity.id === id) {
      setSelectedActivity(updated);
    }
    setNotice(`Estado de la actividad actualizado a "${newStatus}".`);
  };

  const handleDeleteActivity = async (id: string) => {
    if (
      !(await activitiesService.delete(id).catch(e => {
        setNotice(apiError(e), 'warning');
        return false;
      }))
    )
      return;
    setActivities(prev => prev.filter(a => a.id !== id));
    setNotice('Actividad eliminada de la agenda.');
  };

  const handleSaveEdit = async (data: Omit<Activity, 'id'>) => {
    if (!editingActivity) return;
    const updated = await activitiesService.update(editingActivity.id, data);
    setActivities(prev => prev.map(a => (a.id === editingActivity.id ? updated : a)));
    setEditingActivity(null);
    setNotice('Actividad actualizada correctamente.');
  };

  const plannedCount = visibleActivities.filter(a => a.status !== 'Cancelada').length;
  const completedCount = visibleActivities.filter(a => a.status === 'Completada').length;
  const overdueCount = visibleActivities.filter(a => a.status === 'Atrasada').length;

  return (
    <div>
      {/* Return link to Monthly Planning */}
      <div className="mb-4">
        <Link
          to="/profesor/planificaciones"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
        >
          <Icon name="chevron-left" size={14} /> Volver a la vista mensual de planificaciones
        </Link>
      </div>

      {/* Top Header Section */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
              Planificaciones / Vista semanal detallada
            </p>
          </div>
          <h1 className="mt-1 text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Agenda detallada de actividades
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Consulta y organiza tus clases, deberes, lecciones y exámenes por bloque horario.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/profesor/planificaciones"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[#cbd4cc] bg-white px-3.5 text-xs font-semibold text-[#176b5d] hover:bg-[#edf2ec] transition-colors"
          >
            <Icon name="calendar" size={15} /> Vista mensual
          </Link>
          <button
            onClick={openImportModal}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[#cbd4cc] bg-white px-3.5 text-xs font-semibold text-[#40534a] hover:bg-[#f6f8f4] transition-colors"
          >
            <Icon name="upload" size={15} /> Importar planificación
          </button>
          <button
            onClick={() => openNewActivityModal()}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#176b5d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] transition-colors"
          >
            <Icon name="plus" size={15} /> Añadir actividad
          </button>
        </div>
      </div>

      {/* Week Selector and Filters */}
      <div className="mt-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-[17px] font-semibold tracking-[-.3px] text-[#1d2c25]">
              {days[0].fullDate} — {days[6].fullDate}
            </h2>
            <span className="rounded-sm bg-[#e5ebe4] px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#65766c]">
              Semana académica
            </span>
          </div>
          <p className="mt-1 text-xs text-[#89938d]">
            Del {days[0].fullDate} al {days[6].fullDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-[11px] text-[#77837c]">
            <Icon name="filter" size={14} />
            <span className="sr-only">Filtrar asignatura</span>
            <select
              value={subjectFilter}
              onChange={e => setSubjectFilter(e.target.value)}
              className="rounded-md border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#3b4b43] outline-none focus:border-[#176b5d]"
            >
              <option value="Todas">Todas las asignaturas</option>
              {[...new Set(activities.map(a => a.subjectName))].map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          <div className="flex overflow-hidden rounded-md border border-[#d7ded6] bg-white">
            <button
              onClick={() => setWeekOffset(-1)}
              className={`px-3 py-2 text-[11px] ${
                weekOffset === -1 ? 'bg-[#eaf1eb] font-semibold text-[#176b5d]' : 'text-[#718078]'
              }`}
            >
              ← Anterior
            </button>
            <button
              onClick={() => setWeekOffset(0)}
              className={`border-l border-[#d7ded6] px-3 py-2 text-[11px] ${
                weekOffset === 0 ? 'bg-[#eaf1eb] font-semibold text-[#176b5d]' : 'text-[#718078]'
              }`}
            >
              Esta semana
            </button>
            <button
              onClick={() => setWeekOffset(1)}
              className={`border-l border-[#d7ded6] px-3 py-2 text-[11px] ${
                weekOffset === 1 ? 'bg-[#eaf1eb] font-semibold text-[#176b5d]' : 'text-[#718078]'
              }`}
            >
              Siguiente →
            </button>
          </div>
        </div>
      </div>

      {/* Weekly Grid */}
      <section className="mt-5 overflow-hidden border border-[#dce2da] bg-[#fbfcf9]">
        <div className="grid grid-cols-7 border-b border-[#dce2da] bg-[#f0f3ee]">
          {days.map(d => (
            <div
              key={d.d}
              className={`border-r border-[#dce2da] px-2 py-3 text-center last:border-r-0 ${
                d.fullDate === localDate() ? 'bg-[#e5eee7]' : ''
              }`}
            >
              <p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#7c8981]">
                {d.n}
              </p>
              <p
                className={`mt-1 text-lg font-semibold ${
                  d.fullDate === localDate() ? 'text-[#176b5d]' : 'text-[#293831]'
                }`}
              >
                {d.d}
              </p>
            </div>
          ))}
        </div>

        <div className="grid min-h-[360px] grid-cols-7">
          {days.map(d => {
            const dayItems = visibleActivities.filter(x => x.date === d.fullDate);
            const displaced = visibleActivities.filter(
              x => x.fechaOriginal === d.fullDate && x.date !== d.fullDate
            );

            return (
              <div
                key={d.d}
                className={`min-w-0 border-r border-[#e5e9e2] p-2 last:border-r-0 md:p-3 ${
                  d.fullDate === localDate() ? 'bg-[#f7faf6]' : ''
                }`}
              >
                {displaced.map(a => (
                  <div
                    key={`original-${a.id}`}
                    className="mb-2 border-l-[3px] border-[#b95039] bg-[#fdf5f3] p-2 text-[10px] text-[#8c3523]"
                  >
                    <strong>{a.title}</strong>
                    <br />
                    Fecha original · reprogramada para {a.date}
                  </div>
                ))}
                {dayItems.length ? (
                  dayItems.map(a => {
                    const isEvaluation =
                      a.type === 'Evaluación' ||
                      a.type === 'Prueba' ||
                      a.type === 'Examen' ||
                      a.type === 'Lección';
                    const isHomework = a.type === 'Deber';
                    // Evento diferido: rojo hasta la confirmación de la replanificación.
                    const isRed = a.status === 'Atrasada';

                    return (
                      <article
                        key={a.id}
                        onClick={() => setSelectedActivity(a)}
                        className={`mb-2.5 cursor-pointer border-l-[3px] p-2.5 transition-shadow hover:shadow-sm md:p-3 ${
                          isRed
                            ? 'border-[#b95039] bg-[#fdf5f3]'
                            : isEvaluation
                              ? 'border-[#a36d3e] bg-[#f5eee5]'
                              : isHomework
                                ? 'border-[#718ba0] bg-[#edf2f5]'
                                : 'border-[#43816d] bg-[#eaf1eb]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[9px] font-semibold text-[#718078] md:text-[10px]">
                            {a.startTime} – {a.endTime}
                          </p>
                          {a.hasEvidence && (
                            <span className="text-[#176b5d]" title="Con evidencia registrada">
                              <Icon name="evidence" size={12} />
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 break-words text-[11px] font-semibold leading-[1.35] text-[#293831] md:text-xs">
                          {a.title}
                        </p>
                        {a.description && (
                          <p className="mt-1 line-clamp-2 text-[9px] text-[#697770]">
                            {a.description}
                          </p>
                        )}
                        <p className="mt-1.5 text-[9px] text-[#718078] md:text-[10px]">
                          {a.subjectName} · {a.courseName} {a.parallel}
                        </p>
                        <p className="text-[9px] text-[#86948e]">{a.classroom}</p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
                          <span className="text-[8px] font-semibold uppercase tracking-wide text-[#64746b] md:text-[9px]">
                            {a.type}
                          </span>
                          <div className="flex items-center gap-1">
                            {a.status === 'En curso' && (
                              <span
                                className="h-2 w-2 rounded-full bg-[#c18a43]"
                                title="En curso"
                              />
                            )}
                            {a.status === 'Completada' && (
                              <span
                                className="h-2 w-2 rounded-full bg-[#39745f]"
                                title="Completada"
                              />
                            )}
                            {a.status === 'Atrasada' && (
                              <span
                                className="h-2 w-2 rounded-full bg-[#b95039]"
                                title="Atrasada"
                              />
                            )}
                          </div>
                        </div>
                        <div className="mt-2 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              openEvidenceRegister(a);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-[#cbd4cc] bg-white px-2 py-1 text-[10px] font-semibold text-[#176b5d] hover:bg-[#edf2ec]"
                          >
                            <Icon name="evidence" size={12} /> Evidencia
                          </button>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <button
                    onClick={() => openNewActivityModal(d.fullDate)}
                    className="flex min-h-[70px] w-full items-center justify-center rounded-sm text-[#c0c9c1] hover:bg-[#f0f4ef] hover:text-[#176b5d]"
                    aria-label={`Añadir actividad el día ${d.d}`}
                  >
                    <span className="text-xl">+</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#dce2da] bg-[#f7f8f5] px-4 py-3 text-[10px] text-[#7b8880]">
          <span className="font-semibold uppercase tracking-wider text-[#526159]">
            Tipo de actividad
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2 w-2 bg-[#43816d]" /> Clase
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2 w-2 bg-[#718ba0]" /> Deber
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2 w-2 bg-[#a36d3e]" /> Evaluación / Examen / Lección
          </span>
          <span className="ml-auto flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#b95039]" /> Diferida / sin confirmar
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#c18a43]" /> En curso
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#39745f]" /> Completada
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-[#b95039]" /> Atrasada
            </span>
          </span>
        </div>
      </section>

      {/* Bottom summary section */}
      <div className="mt-7 grid gap-7 lg:grid-cols-[1.4fr_.8fr]">
        <section className="border border-[#dce2da] bg-[#fbfcf9] p-5">
          <div className="flex items-end justify-between border-b border-[#dce2da] pb-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#87938b]">
                Seguimiento
              </p>
              <h2 className="mt-1 text-base font-semibold text-[#1d2c25]">
                Estado de planificación
              </h2>
            </div>
            <Link
              to="/profesor/planificaciones"
              className="text-[11px] font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
            >
              Ver calendario mensual →
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#1d2c25]">
                {plannedCount}
              </p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Actividades planificadas</p>
            </div>
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#39745f]">
                {completedCount}
              </p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Desarrolladas</p>
            </div>
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#a16d37]">
                {plannedCount - completedCount - overdueCount}
              </p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Pendientes</p>
            </div>
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#b95039]">
                {overdueCount}
              </p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Por confirmar / atrasos</p>
            </div>
          </div>

          <div className="mt-4 h-[5px] w-full bg-[#e3e8e1]">
            <div
              className="h-full bg-[#43816d]"
              style={{
                width: topicProgress?.total
                  ? `${Math.round((100 * topicProgress.completed) / topicProgress.total)}%`
                  : 0,
              }}
            />
          </div>
          <p className="mt-2 text-right text-[10px] text-[#7e8a82]">
            {topicProgress
              ? `${topicProgress.completed}/${topicProgress.total} temas completados`
              : 'Temas no disponibles'}
          </p>
        </section>

        <aside className="border border-[#dce2da] bg-[#fbfcf9] p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#87938b]">
            Próximo hito
          </p>
          <div className="mt-3 flex gap-3">
            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center bg-[#f0eee7] text-[#8c6a3c]">
              <span className="text-[9px] font-semibold">
                {visibleActivities
                  .filter(a => a.date >= localDate())
                  .sort((a, b) => a.date.localeCompare(b.date))[0]
                  ?.date.slice(5, 7) ?? '—'}
              </span>
              <span className="text-lg font-semibold leading-5">
                {visibleActivities
                  .filter(a => a.date >= localDate())
                  .sort((a, b) => a.date.localeCompare(b.date))[0]
                  ?.date.slice(8) ?? '—'}
              </span>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1d2c25]">
                {visibleActivities
                  .filter(a => a.date >= localDate())
                  .sort((a, b) => a.date.localeCompare(b.date))[0]?.title ?? 'Sin próximos hitos'}
              </p>
              <p className="mt-0.5 text-[11px] text-[#7e8a82]">
                {visibleActivities
                  .filter(a => a.date >= localDate())
                  .sort((a, b) => a.date.localeCompare(b.date))[0]?.tema ?? ''}
              </p>
            </div>
          </div>
          <Link
            to="/profesor/asistente"
            className="mt-5 inline-block text-[11px] font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
          >
            Ajustar planificación con asistencia IA →
          </Link>
        </aside>
      </div>

      {/* Activities list + filters (bottom of detailed view) */}
      <section className="mt-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#1d2c25]">Actividades registradas</h2>
          <Link
            to="/profesor/planificaciones"
            className="text-[11px] font-semibold text-[#176b5d] hover:bg-[#e2ede4]"
          >
            Volver al calendario mensual →
          </Link>
        </div>
        <ActivityTable
          activities={activities}
          onView={setSelectedActivity}
          onEdit={act => {
            setSelectedActivity(null);
            setEditingActivity(act);
          }}
          onDelete={handleDeleteActivity}
          onStatusChange={handleStatusChange}
          onJustifyDelay={act => openDelayModal(act)}
          onRegisterEvidence={act => openEvidenceRegister(act)}
        />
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
        onRegisterEvidence={act => openEvidenceRegister(act)}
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

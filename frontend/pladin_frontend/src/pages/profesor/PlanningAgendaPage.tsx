import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { ActivityDetailModal } from '@/components/activities/ActivityDetailModal';
import { ActivityFormModal } from '@/components/activities/ActivityFormModal';
import { Activity, ActivityStatus } from '@/types/activity';
import { activitiesService } from '@/services/api/activities.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const PlanningAgendaPage: React.FC = () => {
  const { setNotice, openNewActivityModal, openImportModal, openDelayModal, refreshActivitiesKey } =
    useOutletContext<LayoutContextType>();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('Todas');
  const [weekOffset, setWeekOffset] = useState(0); // 0 = Esta semana, 1 = Siguiente, -1 = Anterior
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  useEffect(() => {
    activitiesService.getAll().then(setActivities);
  }, [refreshActivitiesKey]);

  // Week days definition matching prototype
  const weekdaysCurrent = [
    { d: 26, n: 'Jue', fullDate: '2026-11-26' },
    { d: 27, n: 'Vie', fullDate: '2026-11-27' },
    { d: 28, n: 'Sáb', fullDate: '2026-11-28' },
    { d: 29, n: 'Dom', fullDate: '2026-11-29' },
    { d: 30, n: 'Lun', fullDate: '2026-11-30' },
  ];

  const weekdaysNext = [
    { d: 1, n: 'Mar', fullDate: '2026-12-01' },
    { d: 2, n: 'Mié', fullDate: '2026-12-02' },
    { d: 3, n: 'Jue', fullDate: '2026-12-03' },
    { d: 4, n: 'Vie', fullDate: '2026-12-04' },
    { d: 5, n: 'Sáb', fullDate: '2026-12-05' },
  ];

  const weekdaysPrev = [
    { d: 21, n: 'Sáb', fullDate: '2026-11-21' },
    { d: 22, n: 'Dom', fullDate: '2026-11-22' },
    { d: 23, n: 'Lun', fullDate: '2026-11-23' },
    { d: 24, n: 'Mar', fullDate: '2026-11-24' },
    { d: 25, n: 'Mié', fullDate: '2026-11-25' },
  ];

  const days = weekOffset === 0 ? weekdaysCurrent : weekOffset === 1 ? weekdaysNext : weekdaysPrev;

  const visibleActivities = useMemo(() => {
    return activities.filter(
      x => subjectFilter === 'Todas' || x.subjectName === subjectFilter
    );
  }, [activities, subjectFilter]);

  const handleStatusChange = async (id: string, newStatus: ActivityStatus) => {
    const updated = await activitiesService.updateStatus(id, newStatus);
    setActivities(prev => prev.map(a => (a.id === id ? updated : a)));
    if (selectedActivity && selectedActivity.id === id) {
      setSelectedActivity(updated);
    }
    setNotice(`Estado de la actividad actualizado a "${newStatus}".`);
  };

  const handleDeleteActivity = async (id: string) => {
    await activitiesService.delete(id);
    setActivities(prev => prev.filter(a => a.id !== id));
    setNotice('La actividad fue eliminada de la agenda.');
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
      {/* Return link to Monthly Planning */}
      <div className="mb-4">
        <Link
          to="/profesor/planificaciones"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#176b5d] hover:underline"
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
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#176b5d] px-4 text-xs font-semibold text-white shadow-xs hover:bg-[#12594d] transition-colors"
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
              Noviembre — Diciembre 2026
            </h2>
            <span className="rounded-sm bg-[#e5ebe4] px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-[#65766c]">
              Parcial 2 en curso
            </span>
          </div>
          <p className="mt-1 text-xs text-[#89938d]">
            {weekOffset === 0
              ? 'Del 26 de noviembre al 30 de noviembre'
              : weekOffset === 1
                ? 'Del 1 de diciembre al 5 de diciembre'
                : 'Del 21 de noviembre al 25 de noviembre'}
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
              <option value="Física">Física</option>
              <option value="Matemáticas">Matemáticas</option>
              <option value="Informática">Informática</option>
            </select>
          </label>

          <div className="flex overflow-hidden rounded-md border border-[#d7ded6] bg-white">
            <button
              onClick={() => setWeekOffset(-1)}
              className={`px-3 py-2 text-[11px] ${weekOffset === -1 ? 'bg-[#eaf1eb] font-semibold text-[#176b5d]' : 'text-[#718078]'
                }`}
            >
              ← Anterior
            </button>
            <button
              onClick={() => setWeekOffset(0)}
              className={`border-l border-[#d7ded6] px-3 py-2 text-[11px] ${weekOffset === 0 ? 'bg-[#eaf1eb] font-semibold text-[#176b5d]' : 'text-[#718078]'
                }`}
            >
              Esta semana
            </button>
            <button
              onClick={() => setWeekOffset(1)}
              className={`border-l border-[#d7ded6] px-3 py-2 text-[11px] ${weekOffset === 1 ? 'bg-[#eaf1eb] font-semibold text-[#176b5d]' : 'text-[#718078]'
                }`}
            >
              Siguiente →
            </button>
          </div>
        </div>
      </div>

      {/* Weekly Grid */}
      <section className="mt-5 overflow-hidden border border-[#dce2da] bg-[#fbfcf9]">
        <div className="grid grid-cols-5 border-b border-[#dce2da] bg-[#f0f3ee]">
          {days.map(d => (
            <div
              key={d.d}
              className={`border-r border-[#dce2da] px-2 py-3 text-center last:border-r-0 ${d.d === 27 && weekOffset === 0 ? 'bg-[#e5eee7]' : ''
                }`}
            >
              <p className="text-[10px] font-semibold uppercase tracking-[.12em] text-[#7c8981]">
                {d.n}
              </p>
              <p
                className={`mt-1 text-lg font-semibold ${d.d === 27 && weekOffset === 0 ? 'text-[#176b5d]' : 'text-[#293831]'
                  }`}
              >
                {d.d}
              </p>
            </div>
          ))}
        </div>

        <div className="grid min-h-[360px] grid-cols-5">
          {days.map(d => {
            const dayItems = visibleActivities.filter(x => x.date === d.fullDate);

            return (
              <div
                key={d.d}
                className={`min-w-0 border-r border-[#e5e9e2] p-2 last:border-r-0 md:p-3 ${d.d === 27 && weekOffset === 0 ? 'bg-[#f7faf6]' : ''
                  }`}
              >
                {dayItems.length ? (
                  dayItems.map(a => {
                    const isEvaluation =
                      a.type === 'Evaluación' || a.type === 'Prueba' || a.type === 'Examen' || a.type === 'Lección';
                    const isHomework = a.type === 'Deber';

                    return (
                      <article
                        key={a.id}
                        onClick={() => setSelectedActivity(a)}
                        className={`mb-2.5 cursor-pointer border-l-[3px] p-2.5 transition-shadow hover:shadow-sm md:p-3 ${isEvaluation
                            ? 'border-[#a36d3e] bg-[#f5eee5]'
                            : isHomework
                              ? 'border-[#718ba0] bg-[#edf2f5]'
                              : 'border-[#43816d] bg-[#eaf1eb]'
                          }`}
                      >
                        <p className="text-[9px] font-semibold text-[#718078] md:text-[10px]">
                          {a.startTime} – {a.endTime}
                        </p>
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

      {/* Bottom Summary Section */}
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
              className="text-[11px] font-semibold text-[#176b5d] hover:underline"
            >
              Ver calendario mensual →
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#1d2c25]">24</p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Actividades planificadas</p>
            </div>
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#39745f]">16</p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Desarrolladas</p>
            </div>
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#a16d37]">6</p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Pendientes</p>
            </div>
            <div>
              <p className="text-[25px] font-semibold tracking-tight text-[#b95039]">2</p>
              <p className="mt-1 text-[11px] text-[#7e8a82]">Por registrar / atrasos</p>
            </div>
          </div>

          <div className="mt-4 h-[5px] w-full bg-[#e3e8e1]">
            <div className="h-full w-2/3 bg-[#43816d]" />
          </div>
          <p className="mt-2 text-right text-[10px] text-[#7e8a82]">
            67% de avance del Parcial 2
          </p>
        </section>

        <aside className="border border-[#dce2da] bg-[#fbfcf9] p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#87938b]">
            Próximo hito
          </p>
          <div className="mt-3 flex gap-3">
            <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center bg-[#f0eee7] text-[#8c6a3c]">
              <span className="text-[9px] font-semibold">DIC</span>
              <span className="text-lg font-semibold leading-5">02</span>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1d2c25]">Evaluación del parcial</p>
              <p className="mt-0.5 text-[11px] text-[#7e8a82]">Física · 2.º BGU A</p>
              <p className="mt-0.5 text-[10px] text-[#a16d37]">Miércoles · 10:00 – Aula 14</p>
            </div>
          </div>
          <Link
            to="/profesor/asistente"
            className="mt-5 inline-block text-[11px] font-semibold text-[#176b5d] hover:underline"
          >
            Ajustar planificación con asistencia IA →
          </Link>
        </aside>
      </div>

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

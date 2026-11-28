import { Guide } from '@/components/ai/Guide';
import { apiError } from '@/services/api/client';
import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Badge } from '@/components/common/Badge';
import { ActivityDetailModal } from '@/components/activities/ActivityDetailModal';
import { ActivityFormModal } from '@/components/activities/ActivityFormModal';
import { Activity, ActivityType, ActivityStatus } from '@/types/activity';
import { activitiesService } from '@/services/api/activities.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const ActivitiesPage: React.FC = () => {
  const { setNotice, openNewActivityModal, openDelayModal, refreshActivitiesKey } =
    useOutletContext<LayoutContextType>();

  const [activities, setActivities] = useState<Activity[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('Todas');
  const [selectedCourse, setSelectedCourse] = useState('Todos');
  const [selectedType, setSelectedType] = useState<ActivityType | 'Todas'>('Todas');
  const [selectedStatus, setSelectedStatus] = useState<ActivityStatus | 'Todas'>('Todas');

  const [viewDetailActivity, setViewDetailActivity] = useState<Activity | null>(null);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);

  useEffect(() => {
    activitiesService.getAll().then(setActivities).catch(e => setNotice(apiError(e), 'warning'));
  }, [refreshActivitiesKey, setNotice]);

  const filteredActivities = useMemo(() => {
    return activities.filter(a => {
      if (selectedSubject !== 'Todas' && a.subjectName !== selectedSubject) return false;
      if (
        selectedCourse !== 'Todos' &&
        `${a.courseName} · ${a.parallel}` !== selectedCourse &&
        a.courseName !== selectedCourse
      ) {
        return false;
      }
      if (selectedType !== 'Todas' && a.type !== selectedType) return false;
      if (selectedStatus !== 'Todas' && a.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          a.topicName?.toLowerCase().includes(q) ||
          a.classroom.toLowerCase().includes(q) ||
          a.description?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activities, selectedSubject, selectedCourse, selectedType, selectedStatus, searchQuery]);

  const handleStatusChange = async (id: string, newStatus: ActivityStatus) => {
    const updated = await activitiesService.updateStatus(id, newStatus).catch(e => {setNotice(apiError(e), 'warning'); return null;});
    if (!updated) return;
    setActivities(prev => prev.map(a => (a.id === id ? updated : a)));
    if (viewDetailActivity && viewDetailActivity.id === id) {
      setViewDetailActivity(updated);
    }
    setNotice(`Estado de la actividad actualizado a "${newStatus}".`);
  };

  const handleDelete = async (id: string) => {
    if (!await activitiesService.delete(id).catch(e => {setNotice(apiError(e), 'warning'); return false;})) return;
    setActivities(prev => prev.filter(a => a.id !== id));
    setNotice('Actividad eliminada.');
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
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Planificación y seguimiento
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Gestión de actividades
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Consulta, programa, edita o cancela clases, deberes, lecciones y exámenes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => openNewActivityModal()}
            className="inline-flex items-center gap-2 rounded-md bg-[#176b5d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d]"
          >
            <Icon name="plus" size={15} /> Añadir actividad
          </button>
        </div>
      </div>

      <Guide activities={activities}/>
      {/* Filter Bar */}
      <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
          {/* Search box */}
          <div className="relative sm:col-span-2 md:col-span-1">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-[#89948e]">
              <Icon name="search" size={14} />
            </span>
            <input
              type="text"
              placeholder="Buscar actividad o tema..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full border border-[#d7ded6] bg-white py-2 pr-3 pl-8 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            />
          </div>

          {/* Subject Filter */}
          <select
            value={selectedSubject}
            onChange={e => setSelectedSubject(e.target.value)}
            className="border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
          >
            <option value="Todas">Todas las materias</option>
            <option value="Física">Física</option>
            <option value="Matemáticas">Matemáticas</option>
            <option value="Informática">Informática</option>
          </select>

          {/* Course Filter */}
          <select
            value={selectedCourse}
            onChange={e => setSelectedCourse(e.target.value)}
            className="border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
          >
            <option value="Todos">Todos los cursos</option>
            <option value="2.º BGU · A">2.º BGU · A</option>
            <option value="2.º BGU · B">2.º BGU · B</option>
            <option value="1.º BGU · A">1.º BGU · A</option>
            <option value="3.º BGU · A">3.º BGU · A</option>
          </select>

          {/* Type Filter */}
          <select
            value={selectedType}
            onChange={e => setSelectedType(e.target.value as ActivityType | 'Todas')}
            className="border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
          >
            <option value="Todas">Todos los tipos</option>
            <option value="Clase">Clase</option>
            <option value="Deber">Deber</option>
            <option value="Lección">Lección</option>
            <option value="Prueba">Prueba</option>
            <option value="Examen">Examen</option>
            <option value="Tutoría">Tutoría</option>
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value as ActivityStatus | 'Todas')}
            className="border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
          >
            <option value="Todas">Todos los estados</option>
            <option value="Programada">Programada</option>
            <option value="Reprogramada">Reprogramada</option>
            <option value="Completada">Completada</option>
            <option value="Atrasada">Atrasada</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </div>
      </div>

      {/* Results Counter */}
      <div className="mt-4 flex items-center justify-between text-xs text-[#718078]">
        <span>Mostrando {filteredActivities.length} actividades encontradas</span>
      </div>

      {/* Table / List */}
      <div className="mt-3 overflow-x-auto border border-[#dce2da] bg-[#fbfcf9]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#dce2da] bg-[#f0f3ee] text-[10px] font-semibold uppercase text-[#697970]">
            <tr>
              <th className="p-3">Tipo</th>
              <th className="p-3">Título / Contenido</th>
              <th className="p-3">Materia & Curso</th>
              <th className="p-3">Fecha & Horario</th>
              <th className="p-3">Aula</th>
              <th className="p-3">Estado</th>
              <th className="p-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5e9e2]">
            {filteredActivities.length ? (
              filteredActivities.map(act => (
                <tr
                  key={act.id}
                  className="transition-colors hover:bg-[#f6f8f4]"
                >
                  <td className="p-3 whitespace-nowrap">
                    <Badge type={act.type}>{act.type}</Badge>
                  </td>
                  <td className="p-3 max-w-xs">
                    <p className="font-semibold text-[#1d2c25]">{act.title}</p>
                    {act.topicName && (
                      <p className="text-[10px] text-[#718078]">{act.topicName}</p>
                    )}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <p className="font-medium text-[#293831]">{act.subjectName}</p>
                    <p className="text-[10px] text-[#718078]">
                      {act.courseName} · {act.parallel}
                    </p>
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    <p className="font-medium text-[#293831]">{act.date}</p>
                    <p className="text-[10px] text-[#718078]">
                      {act.startTime} – {act.endTime}
                    </p>
                  </td>
                  <td className="p-3 text-[#46564d] whitespace-nowrap">{act.classroom}</td>
                  <td className="p-3 whitespace-nowrap">
                    <Badge status={act.status}>{act.status}</Badge>
                  </td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setViewDetailActivity(act)}
                        className="rounded border border-[#cbd4cc] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#293831] hover:bg-[#edf2ec]"
                      >
                        Detalle
                      </button>
                      <button
                        onClick={() => setEditingActivity(act)}
                        className="rounded border border-[#cbd4cc] bg-white p-1 text-[#54645c] hover:bg-[#edf2ec]"
                        aria-label="Editar actividad"
                      >
                        <Icon name="edit" size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="py-12 text-center text-xs text-[#89948e]">
                  No se encontraron actividades con los filtros seleccionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      <ActivityDetailModal
        isOpen={!!viewDetailActivity}
        onClose={() => setViewDetailActivity(null)}
        activity={viewDetailActivity}
        onEdit={act => {
          setViewDetailActivity(null);
          setEditingActivity(act);
        }}
        onDelete={handleDelete}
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

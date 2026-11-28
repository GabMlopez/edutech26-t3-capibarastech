import React, { useMemo, useState } from 'react';
import { Icon } from '@/components/common/Icon';
import { Badge } from '@/components/common/Badge';
import { Activity, ActivityStatus, ActivityType } from '@/types/activity';

interface ActivityTableProps {
  activities: Activity[];
  onView: (activity: Activity) => void;
  onEdit: (activity: Activity) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: ActivityStatus) => void;
  onJustifyDelay?: (activity: Activity) => void;
  onRegisterEvidence?: (activity: Activity) => void;
}

/** Tabla de actividades reutilizada en la vista detallada (parte inferior). */
export const ActivityTable: React.FC<ActivityTableProps> = ({
  activities,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
  onJustifyDelay,
  onRegisterEvidence,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('Todas');
  const [selectedCourse, setSelectedCourse] = useState('Todos');
  const [selectedType, setSelectedType] = useState<ActivityType | 'Todas'>('Todas');
  const [selectedStatus, setSelectedStatus] = useState<ActivityStatus | 'Todas'>('Todas');

  const filteredActivities = useMemo(() => {
    return activities.filter(a => {
      if (selectedSubject !== 'Todas' && a.subjectName !== selectedSubject) return false;
      if (
        selectedCourse !== 'Todos' &&
        `${a.courseName} · ${a.parallel}` !== selectedCourse &&
        a.courseName !== selectedCourse
      )
        return false;
      if (selectedType !== 'Todas' && a.type !== selectedType) return false;
      if (selectedStatus !== 'Todas' && a.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          a.title.toLowerCase().includes(q) ||
          a.tema?.toLowerCase().includes(q) ||
          a.topicName?.toLowerCase().includes(q) ||
          a.classroom.toLowerCase().includes(q) ||
          a.description?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activities, selectedSubject, selectedCourse, selectedType, selectedStatus, searchQuery]);

  return (
    <>
      {/* Filter Bar */}
      <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-5">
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

          <select
            value={selectedSubject}
            onChange={e => setSelectedSubject(e.target.value)}
            className="border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
          >
            <option value="Todas">Todas las materias</option>
            {[...new Set(activities.map(a => a.subjectName))].map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={selectedCourse}
            onChange={e => setSelectedCourse(e.target.value)}
            className="border border-[#d7ded6] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
          >
            <option value="Todos">Todos los cursos</option>
            {[...new Set(activities.map(a => a.courseName))].map(name => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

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

      <div className="mt-4 flex items-center justify-between text-xs text-[#718078]">
        <span>Mostrando {filteredActivities.length} actividades encontradas</span>
      </div>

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
                <tr key={act.id} className="transition-colors hover:bg-[#f6f8f4]">
                  <td className="p-3 whitespace-nowrap">
                    <Badge type={act.type}>{act.type}</Badge>
                  </td>
                  <td className="p-3 max-w-xs">
                    <p className="font-semibold text-[#1d2c25]">{act.title}</p>
                    {act.tema && <p className="text-[10px] text-[#718078]">{act.tema}</p>}
                    {act.topicName && <p className="text-[10px] text-[#718078]">{act.topicName}</p>}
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
                        onClick={() => onView(act)}
                        className="rounded border border-[#cbd4cc] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#293831] hover:bg-[#edf2ec]"
                      >
                        Detalle
                      </button>
                      <button
                        onClick={() => onEdit(act)}
                        className="rounded border border-[#cbd4cc] bg-white p-1 text-[#54645c] hover:bg-[#edf2ec]"
                        aria-label="Editar actividad"
                      >
                        <Icon name="edit" size={13} />
                      </button>
                      {onRegisterEvidence && (
                        <button
                          onClick={() => onRegisterEvidence(act)}
                          className="text-[#176b5d] rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                        >
                          Evidencia
                        </button>
                      )}
                      {onJustifyDelay && (
                        <button
                          onClick={() => onJustifyDelay(act)}
                          className="text-[#a16d37] rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                        >
                          Atraso
                        </button>
                      )}
                      <button
                        onClick={() => {
                          if (window.confirm('¿Eliminar esta actividad de manera permanente?'))
                            onDelete(act.id);
                        }}
                        className="text-red-700 rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                      >
                        Eliminar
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
    </>
  );
};

export default ActivityTable;

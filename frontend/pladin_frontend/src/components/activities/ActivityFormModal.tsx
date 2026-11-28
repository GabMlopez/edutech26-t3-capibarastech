import React, { useState, useEffect } from 'react';
import { Modal } from '@/components/common/Modal';
import { Activity, ActivityType, ActivityStatus } from '@/types/activity';
import { mockSubjects } from '@/mocks/subjects';
import { mockCourses } from '@/mocks/courses';

interface ActivityFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (activity: Omit<Activity, 'id'>) => void;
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
  const [type, setType] = useState<ActivityType>('Clase');
  const [date, setDate] = useState(defaultDate || '2026-11-30');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('08:00');
  const [classroom, setClassroom] = useState('Aula 14');
  const [subjectName, setSubjectName] = useState('Física');
  const [courseSelection, setCourseSelection] = useState('2.º BGU · A');
  const [topicName, setTopicName] = useState('Cinemática: MRU y MRUV');
  const [status, setStatus] = useState<ActivityStatus>('Programada');

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title);
      setDescription(initialData.description || '');
      setType(initialData.type);
      setDate(initialData.date);
      setStartTime(initialData.startTime);
      setEndTime(initialData.endTime);
      setClassroom(initialData.classroom);
      setSubjectName(initialData.subjectName);
      setCourseSelection(`${initialData.courseName} · ${initialData.parallel}`);
      setTopicName(initialData.topicName || '');
      setStatus(initialData.status);
    } else {
      setTitle('');
      setDescription('');
      setType('Clase');
      setDate(defaultDate || '2026-11-30');
      setStartTime('07:00');
      setEndTime('08:00');
      setClassroom('Aula 14');
      setSubjectName('Física');
      setCourseSelection('2.º BGU · A');
      setTopicName('Cinemática: MRU y MRUV');
      setStatus('Programada');
    }
  }, [initialData, defaultDate, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const [courseName, parallel] = courseSelection.split(' · ');
    const selectedSubject = mockSubjects.find(s => s.name === subjectName) || mockSubjects[0];
    const selectedCourse = mockCourses.find(c => c.courseName === courseName && c.parallel === parallel) || mockCourses[0];

    onSave({
      title: title.trim(),
      description: description.trim(),
      type,
      date,
      startTime,
      endTime,
      classroom,
      subjectId: selectedSubject.id,
      subjectName,
      courseId: selectedCourse.id,
      courseName,
      parallel,
      topicName: topicName.trim(),
      status,
      weekNumber: 48,
      partialId: 'parcial-2',
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Editar actividad académica' : 'Nueva actividad académica'}
      category="Gestión de actividades"
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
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
            Descripción o contenido a desarrollar
            <textarea
              rows={2}
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Detalle conceptual, ejercicios o instrucciones..."
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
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
                <option value="En curso">En curso</option>
                <option value="Completada">Completada</option>
                <option value="Atrasada">Atrasada</option>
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
                required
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
                required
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
              Asignatura
              <select
                value={subjectName}
                onChange={e => setSubjectName(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                {mockSubjects.map(s => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Curso / Paralelo
              <select
                value={courseSelection}
                onChange={e => setCourseSelection(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                <option value="2.º BGU · A">2.º BGU · A</option>
                <option value="2.º BGU · B">2.º BGU · B</option>
                <option value="1.º BGU · A">1.º BGU · A</option>
                <option value="3.º BGU · A">3.º BGU · A</option>
              </select>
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
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Tema relacionado
              <input
                type="text"
                value={topicName}
                onChange={e => setTopicName(e.target.value)}
                placeholder="Ej. Cinemática: MRU y MRUV"
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-xs font-medium text-[#718078] hover:text-[#202b28]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40"
          >
            {initialData ? 'Guardar cambios' : 'Registrar actividad'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

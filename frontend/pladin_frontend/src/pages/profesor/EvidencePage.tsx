import { LocalEvidence } from '@/components/ai/Guide';
import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Modal } from '@/components/common/Modal';
import { ClassEvidence } from '@/types/evidence';
import { Activity } from '@/types/activity';
import { evidenceService } from '@/services/api/evidence.service';
import { activitiesService } from '@/services/api/activities.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const EvidencePage: React.FC = () => {
  const { setNotice } = useOutletContext<LayoutContextType>();
  const [evidences, setEvidences] = useState<ClassEvidence[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  // Form states
  const [selectedActivityId, setSelectedActivityId] = useState('');
  const [executionDate, setExecutionDate] = useState('2026-11-27');
  const [observations, setObservations] = useState('');
  const [status, setStatus] = useState<ClassEvidence['status']>('Registrada');
  const [mockFileName, setMockFileName] = useState('');

  useEffect(() => {
    evidenceService.getAll().then(setEvidences);
    activitiesService.getAll().then(setActivities);
  }, []);

  const handleOpenRegister = (activityId?: string) => {
    if (activityId) {
      setSelectedActivityId(activityId);
    } else if (activities.length > 0) {
      setSelectedActivityId(activities[0].id);
    }
    setExecutionDate('2026-11-27');
    setObservations('');
    setStatus('Registrada');
    setMockFileName('');
    setIsRegisterModalOpen(true);
  };

  const handleSaveEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    const act = activities.find(a => a.id === selectedActivityId);
    if (!act) return;

    const newEvidence = await evidenceService.create({
      activityId: act.id,
      activityTitle: act.title,
      subjectName: act.subjectName,
      courseName: act.courseName,
      parallel: act.parallel,
      date: executionDate,
      type: act.type,
      status,
      observations: observations.trim() || 'Actividad ejecutada según lo planificado.',
      fileAttachmentName: mockFileName || undefined,
      fileAttachmentSize: mockFileName ? '1.4 MB' : undefined,
    });

    // Also mark activity as hasEvidence
    await activitiesService.update(act.id, { hasEvidence: true, status: 'Completada' });

    setEvidences(prev => [newEvidence, ...prev]);
    setIsRegisterModalOpen(false);
    setNotice(`Evidencia de "${act.title}" registrada exitosamente.`, 'success');
  };

  return (
    <div><LocalEvidence/>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Cumplimiento pedagógico
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Evidencias de clase
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Registra el desarrollo efectivo de actividades, observaciones metodológicas y respaldos de cumplimiento.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleOpenRegister()}
            className="inline-flex items-center gap-2 rounded-md bg-[#176b5d] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d]"
          >
            <Icon name="plus" size={15} /> Registrar nueva evidencia
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border border-[#dce2da] bg-[#fbfcf9] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Evidencias registradas
          </p>
          <p className="mt-2 text-2xl font-bold text-[#176b5d]">{evidences.length}</p>
          <p className="mt-1 text-[11px] text-[#718078]">Actividades verificadas con soporte</p>
        </div>
        <div className="border border-[#dce2da] bg-[#fbfcf9] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Actividades sin evidencia
          </p>
          <p className="mt-2 text-2xl font-bold text-[#b95039]">
            {activities.filter(a => !a.hasEvidence && a.status === 'Completada').length || 2}
          </p>
          <p className="mt-1 text-[11px] text-[#718078]">Clases impartidas pendientes de registro</p>
        </div>
        <div className="border border-[#dce2da] bg-[#fbfcf9] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Con observaciones
          </p>
          <p className="mt-2 text-2xl font-bold text-[#c18a43]">
            {evidences.filter(e => e.status === 'Con observaciones').length}
          </p>
          <p className="mt-1 text-[11px] text-[#718078]">Ajustes de jornada o eventualidades</p>
        </div>
      </div>

      {/* Evidences List */}
      <div className="mt-8 space-y-4">
        <h2 className="text-base font-semibold text-[#1d2c25]">
          Historial de evidencias registradas
        </h2>

        <div className="divide-y divide-[#e5e9e2] border border-[#dce2da] bg-[#fbfcf9]">
          {evidences.map(evi => (
            <div key={evi.id} className="p-4 transition-colors hover:bg-[#f8faf6]">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#edf3ee] px-2 py-0.5 text-[10px] font-semibold text-[#176b5d]">
                      {evi.type}
                    </span>
                    <span className="text-xs font-semibold text-[#718078]">
                      {evi.subjectName} · {evi.courseName} {evi.parallel}
                    </span>
                    <span className="text-xs text-[#89948e]">· {evi.date}</span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-[#1d2c25]">
                    {evi.activityTitle}
                  </h3>
                </div>

                <span
                  className={`inline-flex rounded px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                    evi.status === 'Registrada'
                      ? 'border border-[#39745f] bg-[#e7f2ed] text-[#245946]'
                      : 'border border-[#c18a43] bg-[#fcf6ee] text-[#86591e]'
                  }`}
                >
                  {evi.status}
                </span>
              </div>

              {/* Observations */}
              <p className="mt-2 text-xs leading-relaxed text-[#41534b]">
                {evi.observations}
              </p>

              {/* Attachment if present */}
              {evi.fileAttachmentName && (
                <div className="mt-3 flex items-center gap-2 text-xs text-[#52635a]">
                  <Icon name="file-text" size={14} />
                  <span className="font-medium underline">{evi.fileAttachmentName}</span>
                  <span className="text-[10px] text-[#89948e]">({evi.fileAttachmentSize})</span>
                </div>
              )}

              <p className="mt-2 text-[10px] text-[#89948e]">
                Registrado el {evi.registeredAt} por Jorge López
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Register Evidence Modal */}
      <Modal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        title="Registrar evidencia de clase"
        category="Evidencias académicas"
        maxWidth="md"
      >
        <form onSubmit={handleSaveEvidence} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Seleccionar actividad ejecutada *
              <select
                value={selectedActivityId}
                onChange={e => setSelectedActivityId(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                {activities.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.title} ({a.subjectName} · {a.courseName} {a.parallel} - {a.date})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#46564d]">
                Fecha de ejecución
                <input
                  type="date"
                  required
                  value={executionDate}
                  onChange={e => setExecutionDate(e.target.value)}
                  className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
                />
              </label>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#46564d]">
                Estado de la evidencia
                <select
                  value={status}
                  onChange={e => setStatus(e.target.value as ClassEvidence['status'])}
                  className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
                >
                  <option value="Registrada">Registrada conforme</option>
                  <option value="Con observaciones">Con observaciones pedagógicas</option>
                  <option value="Pendiente">Pendiente de regularización</option>
                </select>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Observaciones pedagógicas del desarrollo
              <textarea
                rows={3}
                required
                value={observations}
                onChange={e => setObservations(e.target.value)}
                placeholder="Indica qué contenidos se cubrieron, participación del grupo o incidentes ocurridos..."
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Adjuntar respaldo o material (opcional)
              <input
                type="text"
                placeholder="Ej. acta_calificaciones.pdf o foto_pizarra.jpg"
                value={mockFileName}
                onChange={e => setMockFileName(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
            <button
              type="button"
              onClick={() => setIsRegisterModalOpen(false)}
              className="px-4 py-2 text-xs font-medium text-[#718078]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d]"
            >
              Guardar evidencia
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

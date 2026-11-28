import React from 'react';
import { Modal } from '@/components/common/Modal';
import { Badge } from '@/components/common/Badge';
import { Icon } from '@/components/common/Icon';
import { Activity, ActivityStatus } from '@/types/activity';

interface ActivityDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  activity: Activity | null;
  onEdit: (activity: Activity) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: ActivityStatus) => void;
  onJustifyDelay?: (activity: Activity) => void;
  onRegisterEvidence?: (activity: Activity) => void;
  onAddInclusion?: (activity: Activity) => void;
}

export const ActivityDetailModal: React.FC<ActivityDetailModalProps> = ({
  isOpen,
  onClose,
  activity,
  onEdit,
  onDelete,
  onStatusChange,
  onJustifyDelay,
  onRegisterEvidence,
  onAddInclusion,
}) => {
  if (!activity) return null;

  // Una actividad diferida se mantiene como red hasta la confirmación de replanificación.
  const isRed = activity.status === 'Atrasada' || !!activity.fechaOriginal;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={activity.title}
      category={`${activity.subjectName} · ${activity.courseName} ${activity.parallel}`}
      maxWidth="lg"
    >
      <div className="space-y-4">
        {/* Badges bar */}
        <div className="flex flex-wrap items-center gap-2">
          <Badge type={activity.type}>{activity.type}</Badge>
          <Badge status={activity.status}>{activity.status}</Badge>
          <span className="text-xs text-[#718078]">
            {activity.classroom}
          </span>
          {activity.hasEvidence && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#176b5d]">
              <Icon name="check" size={13} /> Evidencia registrada
            </span>
          )}
        </div>

        {/* Descripción */}
        <div className="border border-[#e5e9e2] bg-[#f9faf7] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Contenido o descripción
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#293831]">
            {activity.description || 'Sin descripción detallada registrada para esta actividad.'}
          </p>
          {activity.tema && (
            <p className="mt-2 text-[11px] text-[#63726a]">
              <span className="font-semibold text-[#3b4b43]">Tema:</span> {activity.tema}
            </p>
          )}
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
          <div className="border border-[#e5e9e2] p-2.5">
            <p className="text-[10px] text-[#7a8780]">Fecha</p>
            <p className="mt-0.5 font-semibold text-[#293831]">{activity.date}</p>
          </div>
          <div className="border border-[#e5e9e2] p-2.5">
            <p className="text-[10px] text-[#7a8780]">Horario</p>
            <p className="mt-0.5 font-semibold text-[#293831]">
              {activity.startTime} – {activity.endTime}
            </p>
          </div>
          <div className="border border-[#e5e9e2] p-2.5">
            <p className="text-[10px] text-[#7a8780]">Aula</p>
            <p className="mt-0.5 font-semibold text-[#293831]">{activity.classroom}</p>
          </div>
          <div className="border border-[#e5e9e2] p-2.5">
            <p className="text-[10px] text-[#7a8780]">Semana</p>
            <p className="mt-0.5 font-semibold text-[#293831]">Semana {activity.weekNumber}</p>
          </div>
        </div>

        {/* Topic relation */}
        {activity.topicName && (
          <div className="text-xs text-[#63726a]">
            <span className="font-semibold text-[#3b4b43]">Tema de planificación:</span>{' '}
            {activity.topicName}
          </div>
        )}

        {/* Red original event info when delayed */}
        {activity.fechaOriginal && (
          <div className="border-l-2 border-[#b95039] bg-[#fdf5f3] p-3 text-xs text-[#8c3523]">
            <p className="font-semibold">Atraso: la actividad original estaba programada para el {activity.fechaOriginal}.</p>
            <p className="mt-0.5 text-[11px]">{activity.status === 'Reprogramada' ? 'Nueva fecha confirmada por el profesor.' : 'Pendiente de validación docente antes de reprogramar.'}</p>
          </div>
        )}

        {/* Delay notice if any */}
        {activity.delayReason && (
          <div className="border-l-2 border-[#b95039] bg-[#fdf5f3] p-3 text-xs text-[#8c3523]">
            <p className="font-semibold">Atraso justificado: {activity.delayReason}</p>
            <p className="mt-0.5 text-[11px]">{activity.delayJustification ?? activity.justificacionAtraso}</p>
          </div>
        )}

        {/* Status switcher */}
        <div className="border-t border-[#e5e9e2] pt-4">
          <p className="text-[11px] font-semibold text-[#46564d]">Cambiar estado de ejecución:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {(['Programada', 'Completada', 'Cancelada'] as ActivityStatus[]).map(
              st => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusChange(activity.id, st)}
                  className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    activity.status === st
                      ? 'border-[#176b5d] bg-[#176b5d] text-white'
                      : 'border-[#cbd4cc] bg-white text-[#4a5a51] hover:bg-[#f0f4ef]'
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e9e2] pt-4">
          <div className="flex flex-wrap gap-2">
            {onRegisterEvidence && (
              <button
                type="button"
                onClick={() => { onClose(); onRegisterEvidence(activity); }}
                className="inline-flex items-center gap-1.5 rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#33463e] hover:bg-[#f6f8f4]"
              >
                <Icon name="evidence" size={14} /> Registrar evidencia
              </button>
            )}
            {onJustifyDelay && (
              <button
                type="button"
                onClick={() => { onClose(); onJustifyDelay(activity); }}
                className="inline-flex items-center gap-1.5 rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#82561e] hover:bg-[#fcf7ef]"
              >
                <Icon name="warning" size={14} /> Justificar atraso
              </button>
            )}
            {onAddInclusion && (
              <button
                type="button"
                onClick={() => { onClose(); onAddInclusion(activity); }}
                className="inline-flex items-center gap-1.5 rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#33463e] hover:bg-[#f6f8f4]"
              >
                <Icon name="inclusion" size={14} /> Ajuste inclusión
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { onClose(); onEdit(activity); }}
              className="inline-flex items-center gap-1 rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#293831] hover:bg-[#f5f8f4]"
            >
              <Icon name="edit" size={14} /> Editar
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('¿Deseas eliminar esta actividad planificada?')) {
                  onDelete(activity.id);
                  onClose();
                }
              }}
              className="inline-flex items-center gap-1 rounded border border-[#e5d4d4] bg-[#fdf8f8] px-3 py-1.5 text-xs font-semibold text-[#9c3939] hover:bg-[#faefef]"
            >
              <Icon name="trash" size={14} /> Eliminar
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default ActivityDetailModal;

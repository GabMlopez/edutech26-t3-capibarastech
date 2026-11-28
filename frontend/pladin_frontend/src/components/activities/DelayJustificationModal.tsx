import React, { useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { Activity } from '@/types/activity';

interface DelayJustificationModalProps {
  isOpen: boolean;
  onClose: () => void | Promise<void>;
  activity: Activity | null;
  onSave: (activityId: string, reason: string, justification: string) => void | Promise<void>;
}

export const DelayJustificationModal: React.FC<DelayJustificationModalProps> = ({
  isOpen,
  onClose,
  activity,
  onSave,
}) => {
  const [reason, setReason] = useState<string>('Pérdida de jornada');
  const [justification, setJustification] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  if (!activity) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!justification.trim()) return;
    setSaving(true);
    setError('');
    try {
      await onSave(activity.id, reason, justification.trim());
      setJustification('');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se guardó la justificación.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Justificación de atraso académico"
      category="Control de cumplimiento"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
        <div className="border border-[#e5e9e2] bg-[#f9faf7] p-3 text-xs">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Actividad afectada
          </p>
          <p className="mt-1 font-semibold text-[#1d2c25]">{activity.title}</p>
          <p className="mt-0.5 text-[#6b7a73]">
            {activity.subjectName} · {activity.courseName} {activity.parallel} · Fecha:{' '}
            {activity.date}
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Motivo del atraso *
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            >
              <option value="Feriado">Feriado institucional o nacional</option>
              <option value="Pérdida de jornada">Pérdida de jornada (suspensión/evento)</option>
              <option value="Alteración de jornada">
                Alteración de horario / jornada reducida
              </option>
              <option value="Atraso en contenidos">
                Atraso pedagógico por refuerzo de contenidos
              </option>
              <option value="Otro">Otro motivo pedagógico o administrativo</option>
            </select>
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Descripción o justificación detallada *
            <textarea
              rows={3}
              required
              value={justification}
              onChange={e => setJustification(e.target.value)}
              placeholder="Explica la causa y el impacto en la cobertura del sílabo..."
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            />
          </label>
        </div>

        <p className="text-[11px] text-[#718078]">
          Esta justificación quedará registrada en el informe de cumplimiento del parcial y podrá
          ser tomada en cuenta por el asistente de replanificación.
        </p>

        <div className="mt-6 flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#718078] hover:text-[#202b28]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving || !justification.trim()}
            className="bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40"
          >
            Guardar justificación
          </button>
        </div>
      </form>
    </Modal>
  );
};

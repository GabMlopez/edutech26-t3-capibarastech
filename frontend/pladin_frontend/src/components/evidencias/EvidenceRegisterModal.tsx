import React, { useEffect, useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { SpeechDictation } from '@/components/common/SpeechDictation';
import { Icon } from '@/components/common/Icon';
import { Activity } from '@/types/activity';
import { ClassEvidence } from '@/types/evidence';
import { activitiesService } from '@/services/api/activities.service';
import { evidenciaService } from '@/services/api/evidence.service';
import { apiError } from '@/services/api/client';


interface EvidenceRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Actividad preseleccionada (p.ej. desde la vista detallada o una tarjeta). */
  activity?: Activity | null;
  pendingActivities?: Activity[];
  /** Notificación de éxito opcional (p.ej. refresco de la lista). */
  onSaved?: (evidence: ClassEvidence) => void;
}

/**
 * Registro de evidencia vinculada a una actividad existente.
 * - Sube un archivo real (imagen/pdf/doc/docx) al endpoint multipart del backend.
 * - Permite una descripción opcional dictada por voz con fallback manual.
 */
export const EvidenceRegisterModal: React.FC<EvidenceRegisterModalProps> = ({
  isOpen,
  onClose,
  activity,
  pendingActivities,
  onSaved,
}) => {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedActivityId, setSelectedActivityId] = useState('');
  const [observations, setObservations] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);


  useEffect(() => {
    if (!isOpen || pendingActivities) return;
    let active = true;
    activitiesService.getAll().then(data => { if (active) setActivities(data); }).catch(e => { if (active) setError(apiError(e)); });
    return () => { active = false; };
  }, [isOpen, pendingActivities]);

  useEffect(() => {
    if (isOpen) { setSelectedActivityId(activity?.id ?? ''); setFile(null); setObservations(''); setError(''); }
  }, [isOpen, activity]);

  if (!isOpen) return null;

  const options = pendingActivities ?? activities;
  const selectedActivity = options.find(a => a.id === selectedActivityId) ?? (activity?.id === selectedActivityId ? activity : null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const act = selectedActivity;
    if (!act || !file || saving) return;
    setSaving(true);
    setError('');
    try {
      const evidence = await evidenciaService.create(act.id, file, observations);
      onSaved?.(evidence);
      onClose();
    } catch (err) {
      setError(apiError(err));
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Registrar evidencia de seguimiento"
      category="Evidencias al sílabo"
      maxWidth="md"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Actividad a documentar *
            <select
              required
              value={selectedActivityId}
              onChange={e => setSelectedActivityId(e.target.value)}
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            >
              <option value="">Selecciona una actividad</option>
              {options.map(a => (
                <option key={a.id} value={a.id}>{a.title} ({a.subjectName} · {a.date})</option>
              ))}
              {activity && !options.some(a => a.id === activity.id) ? <option value={activity.id}>{activity.title}</option> : null}
            </select>
          </label>
        </div>



        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Evidencia / respaldo (imagen, PDF, Word o documento) *
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              required
              onChange={e => setFile(e.target.files?.[0] ?? null)}
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            />
          </label>
          <p className="mt-1 text-[11px] text-[#718078]">Imágenes (PNG/JPEG/WebP), PDF, Word (.docx) o documentos. Máximo 5 MiB.</p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#46564d]">
            Descripción de la evidencia (opcional, dicta o escribe)
          </label>
          <SpeechDictation
            value={observations}
            onValueChange={setObservations}
            placeholder="Describe lo que se demuestra con el respaldo..."
            maxLength={2000}
            id="evidencia-descripcion"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#718078] hover:text-[#202b28]">
            Cancelar
          </button>
          <button type="submit" disabled={!selectedActivity || !file || saving} className="bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40">
            Guardar evidencia
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default EvidenceRegisterModal;

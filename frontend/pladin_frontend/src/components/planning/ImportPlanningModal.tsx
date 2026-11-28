import { scopedData } from '@/auth/demo';
import { planningService, type ApiTema } from '@/services/api/planning.service';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { Icon } from '@/components/common/Icon';
import { api, apiError } from '@/services/api/client';

interface ImportPlanningModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (summary: string) => void;
  previewOnly?: boolean;
}

interface PreviewError {
  row: number;
  field: string;
  message: string;
}

interface PreviewActivity {
  titulo: string;
  descripcion: string;
  tipo: string;
  fecha: string;
  hora_inicio: string | null;
  hora_fin: string | null;
  aula: string;
}

interface PreviewResponse {
  activities: PreviewActivity[];
  errors: PreviewError[];
  format: string;
}

interface Parcial {
  id: number;
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
}

interface Semana {
  id: number;
  fecha_inicio: string;
  fecha_fin: string;
  numero?: number;
}

interface ImportResponse {
  creadas: number;
  ids: number[];
}

const HEADERS = [
  'titulo',
  'descripcion',
  'tipo',
  'fecha',
  'hora_inicio',
  'hora_fin',
  'aula',
] as const;

const TIPOS = 'leccion · clase · tarea · tutoria · prueba · examen';

const isEmptyRow = (row: PreviewActivity) =>
  !row.titulo && !row.descripcion && !row.fecha && !row.aula;

export const ImportPlanningModal: React.FC<ImportPlanningModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  previewOnly = false,
}) => {
  const scope = scopedData();
  const [subject, setSubject] = useState(''),
    [course, setCourse] = useState(''),
    [topic, setTopic] = useState('');
  const [topics, setTopics] = useState<ApiTema[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [step, setStep] = useState<'upload' | 'preview'>('upload');
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [parciales, setParciales] = useState<Parcial[]>([]);
  const [parcialId, setParcialId] = useState<number | null>(null);
  const [semanas, setSemanas] = useState<Semana[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [parcialesError, setParcialesError] = useState<string | null>(null);
  const [semanasError, setSemanasError] = useState<string | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isSemanasLoading, setIsSemanasLoading] = useState(false);
  const semanasRequest = useRef(0);

  useEffect(() => {
    setTopics([]);
    setTopic('');
    if (parcialId && subject)
      void planningService
        .getTemas(String(parcialId), scope.subjects.find(s => s.id === subject)?.name)
        .then(setTopics)
        .catch(e => setError(apiError(e)));
  }, [parcialId, subject]);
  const rows = preview?.activities ?? [];
  const previewErrors = preview?.errors ?? [];

  // Map every activity date to a week of the selected partial; any date outside
  // every week refuses the import.
  const outOfRange = useMemo(() => {
    if (!preview || parcialId === null || isSemanasLoading || semanasError) return [];
    return preview.activities.filter(
      a => !isEmptyRow(a) && !semanas.some(s => s.fecha_inicio <= a.fecha && a.fecha <= s.fecha_fin)
    );
  }, [preview, parcialId, semanas, isSemanasLoading, semanasError]);

  const semanaOf = (fecha: string): Semana | undefined =>
    semanas.find(s => s.fecha_inicio <= fecha && fecha <= s.fecha_fin);

  const hasBlockingErrors = previewErrors.length > 0 || rows.length === 0;
  const canConfirm =
    !!subject &&
    !!course &&
    topics.some(t => t.nombre === topic) &&
    !previewOnly &&
    !!preview &&
    !hasBlockingErrors &&
    parcialId !== null &&
    !isSemanasLoading &&
    !semanasError &&
    !parcialesError &&
    outOfRange.length === 0 &&
    !isImporting;

  const resetAll = () => {
    ++semanasRequest.current;
    setStep('upload');
    setSelectedFile(null);
    setPreview(null);
    setParciales([]);
    setParcialId(null);
    setSemanas([]);
    setError(null);
    setParcialesError(null);
    setSemanasError(null);
    setIsPreviewLoading(false);
    setIsImporting(false);
    setIsSemanasLoading(false);
  };

  const handleClose = () => {
    if (isPreviewLoading || isImporting) return;
    resetAll();
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setError(null);
    }
  };

  const handlePreview = async () => {
    if (!selectedFile) return;
    setIsPreviewLoading(true);
    setError(null);
    setParcialesError(null);
    try {
      const form = new FormData();
      form.append('file', selectedFile);
      const [previewResult, parcialesResult] = await Promise.allSettled([
        api<PreviewResponse>('/integraciones/n8n/importar', {
          method: 'POST',
          body: form,
        }),
        previewOnly ? Promise.resolve([] as Parcial[]) : api<Parcial[]>('/api/v1/parciales'),
      ]);
      if (previewResult.status === 'rejected') throw previewResult.reason;
      const data = previewResult.value;
      if (!data || !Array.isArray(data.activities) || !Array.isArray(data.errors)) {
        throw new Error('La API devolvió una vista previa inválida.');
      }
      setPreview(data);
      if (parcialesResult.status === 'fulfilled' && Array.isArray(parcialesResult.value)) {
        setParciales(parcialesResult.value);
      } else {
        setParcialesError(
          parcialesResult.status === 'rejected'
            ? apiError(parcialesResult.reason)
            : 'La API devolvió una lista de parciales inválida.'
        );
      }
      setStep('preview');
    } catch (e) {
      setError(apiError(e));
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleParcialChange = async (value: string) => {
    const id = Number(value);
    const requestId = ++semanasRequest.current;
    setSemanas([]);
    setSemanasError(null);
    if (!Number.isInteger(id) || id <= 0) {
      setParcialId(null);
      setIsSemanasLoading(false);
      return;
    }
    setParcialId(id);
    setIsSemanasLoading(true);
    try {
      const data = await api<Semana[]>(`/api/v1/parciales/${id}/semanas`);
      if (semanasRequest.current !== requestId) return;
      if (!Array.isArray(data)) throw new Error('La API devolvió semanas inválidas.');
      setSemanas(data);
    } catch (e) {
      if (semanasRequest.current !== requestId) return;
      setSemanasError(apiError(e));
    } finally {
      if (semanasRequest.current === requestId) setIsSemanasLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || parcialId === null || !canConfirm) return;
    setIsImporting(true);
    setError(null);
    try {
      const actividades = preview.activities
        .filter(a => !isEmptyRow(a))
        .map(a => {
          const semana = semanaOf(a.fecha);
          if (!semana) {
            throw new Error(`La fecha ${a.fecha} está fuera de las semanas del parcial.`);
          }
          return {
            ...a,
            aula: '',
            semana_id: semana.id,
            asignatura: scope.subjects.find(s => s.id === subject)?.name,
            curso_id: course,
            tema: topic,
          };
        });
      if (actividades.length === 0) {
        throw new Error('No hay actividades válidas para importar.');
      }
      const result = await api<ImportResponse>('/api/v1/actividades/importar', {
        method: 'POST',
        body: JSON.stringify({ actividades, confirmar: true }),
      });
      if (!result || typeof result.creadas !== 'number' || !Array.isArray(result.ids)) {
        throw new Error('La API no confirmó la importación.');
      }
      onSuccess(
        `${result.creadas} ${result.creadas === 1 ? 'actividad importada' : 'actividades importadas'} exitosamente desde ${selectedFile?.name || 'archivo'}.`
      );
      resetAll();
      onClose();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setIsImporting(false);
    }
  };

  const formatLabel = preview?.format ? preview.format.toUpperCase() : '';

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Importar planificación académica"
      category="Carga de documentos"
      maxWidth="lg"
    >
      {error && (
        <div className="mb-4 border border-[#e6c3a8] bg-[#fdf6ef] p-3 text-xs text-[#8a4b1f]">
          <span className="font-semibold">No se pudo completar la operación:</span> {error}
        </div>
      )}

      {step === 'upload' ? (
        <div className="space-y-4">
          <p className="text-xs text-[#62736b]">
            Carga tu planificación curricular desde un documento Word (<strong>.docx</strong>) o una
            hoja de cálculo Excel (<strong>.xlsx</strong>). El servidor interpretará el archivo y te
            mostrará una vista previa antes de guardar.
          </p>

          {/* Expected format callout */}
          <div className="border border-[#dce2da] bg-[#f7f9f6] p-3 text-xs">
            <p className="font-semibold text-[#293831]">Estructura de columnas esperada:</p>
            <p className="mt-1 font-mono text-[11px] text-[#52635a]">{HEADERS.join(' | ')}</p>
            <p className="mt-2 text-[11px] text-[#718078]">
              tipo: {TIPOS} · fecha: AAAA-MM-DD · horas: HH:MM (sin zona horaria)
            </p>
          </div>

          {/* File selector box */}
          <div className="border-2 border-dashed border-[#ccd6ce] bg-white p-6 text-center hover:border-[#176b5d]">
            <input
              type="file"
              id="plan-file"
              accept=".docx,.xlsx"
              onChange={handleFileChange}
              disabled={isPreviewLoading}
              className="hidden"
            />
            <label htmlFor="plan-file" className="cursor-pointer">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#eaf1eb] text-[#176b5d]">
                <Icon name="upload" size={20} />
              </div>
              <p className="mt-2 text-xs font-semibold text-[#293831]">
                {selectedFile ? selectedFile.name : 'Haz clic para seleccionar tu archivo aquí'}
              </p>
              <p className="mt-1 text-[11px] text-[#86948d]">
                Formatos soportados: Microsoft Excel (.xlsx), Microsoft Word (.docx)
              </p>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={isPreviewLoading}
              className="px-4 py-2 text-xs font-medium text-[#718078] hover:text-[#202b28] disabled:opacity-40"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!selectedFile || isPreviewLoading}
              onClick={handlePreview}
              className="inline-flex items-center gap-2 bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40"
            >
              {isPreviewLoading ? 'Procesando archivo...' : 'Ver vista previa →'}
            </button>
          </div>
        </div>
      ) : (
        /* Preview Step */
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#e5e9e2] pb-2">
            <div>
              <p className="text-xs font-semibold text-[#293831]">
                Vista previa de datos interpretados
              </p>
              <p className="text-[11px] text-[#718078]">
                Archivo: {selectedFile?.name}
                {formatLabel ? ` · formato ${formatLabel}` : ''} · {rows.length}{' '}
                {rows.length === 1 ? 'actividad' : 'actividades'} detectadas
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('upload')}
              disabled={isImporting}
              className="text-xs text-[#176b5d] hover:bg-[#e2ede4] disabled:opacity-40"
            >
              ← Cambiar archivo
            </button>
          </div>

          {/* Server-reported errors: block saving while any exist */}
          {previewErrors.length > 0 && (
            <div className="max-h-32 overflow-y-auto border border-[#e2b9a8] bg-[#fdf5f2] p-3 text-[11px] text-[#8f3d22]">
              <p className="mb-1 font-semibold">
                Se detectaron {previewErrors.length}{' '}
                {previewErrors.length === 1 ? 'error' : 'errores'} · no se puede guardar hasta
                corregirlos:
              </p>
              <ul className="space-y-0.5">
                {previewErrors.map((err, i) => (
                  <li key={i}>
                    Fila {err.row} · <strong>{err.field}</strong>: {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {rows.length === 0 && previewErrors.length === 0 && (
            <div className="border border-[#e6c3a8] bg-[#fdf6ef] p-3 text-[11px] text-[#8a4b1f]">
              El archivo no contiene filas de actividades válidas. Añade al menos una fila con datos
              antes de importar.
            </div>
          )}

          <div className="max-h-60 overflow-auto border border-[#dce2da] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#dce2da] bg-[#f0f3ee] text-[10px] font-semibold uppercase text-[#697970]">
                <tr>
                  <th className="p-2.5">#</th>
                  <th className="p-2.5">titulo</th>
                  <th className="p-2.5">descripcion</th>
                  <th className="p-2.5">tipo</th>
                  <th className="p-2.5">fecha</th>
                  <th className="p-2.5">hora_inicio</th>
                  <th className="p-2.5">hora_fin</th>
                  <th className="p-2.5">aula</th>
                  <th className="p-2.5">semana</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e9e2]">
                {rows.map((r, i) => {
                  const semana =
                    parcialId !== null && !isSemanasLoading ? semanaOf(r.fecha) : undefined;
                  const fueraDeRango =
                    parcialId !== null &&
                    !isSemanasLoading &&
                    !semanasError &&
                    !isEmptyRow(r) &&
                    !semana;
                  return (
                    <tr key={i} className="hover:bg-[#fbfcf9]">
                      <td className="p-2.5 text-[#718078]">{i + 1}</td>
                      <td className="p-2.5 font-medium text-[#293831]">{r.titulo || '—'}</td>
                      <td className="p-2.5 text-[#41534b]">{r.descripcion || '—'}</td>
                      <td className="p-2.5 text-[#718078]">{r.tipo || '—'}</td>
                      <td className="p-2.5 font-mono text-[11px] text-[#41534b]">
                        {r.fecha || '—'}
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-[#41534b]">
                        {r.hora_inicio || '—'}
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-[#41534b]">
                        {r.hora_fin || '—'}
                      </td>
                      <td className="p-2.5 text-[#718078]">{r.aula || '—'}</td>
                      <td
                        className={`p-2.5 ${fueraDeRango ? 'font-semibold text-[#b3401a]' : 'text-[#176b5d]'}`}
                      >
                        {isEmptyRow(r)
                          ? '—'
                          : isSemanasLoading
                            ? '…'
                            : fueraDeRango
                              ? 'fuera de rango'
                              : semana
                                ? semana.numero
                                  ? `Semana ${semana.numero}`
                                  : `${semana.fecha_inicio} → ${semana.fecha_fin}`
                                : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <label>
              Asignatura
              <select
                required
                value={subject}
                onChange={e => {
                  setSubject(e.target.value);
                  setCourse('');
                }}
                className="block w-full rounded border p-2"
              >
                <option value="">Selecciona</option>
                {scope.subjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Curso
              <select
                required
                value={course}
                onChange={e => setCourse(e.target.value)}
                className="block w-full rounded border p-2"
              >
                <option value="">Selecciona</option>
                {scope.classes
                  .filter(c =>
                    scope.assignments.some(a => a.classId === c.id && a.subjectId === subject)
                  )
                  .map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Tema del supervisor
              <select
                required
                value={topic}
                onChange={e => setTopic(e.target.value)}
                className="block w-full rounded border p-2"
              >
                <option value="">Selecciona parcial y tema</option>
                {topics.map(t => (
                  <option key={t.id} value={t.nombre}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-xs">
            La importación se vincula al tema seleccionado. El horario y aula se toman del curso en
            cada fecha.
          </p>
          {/* Partial + week mapping */}
          <div className="space-y-2">
            <label
              htmlFor="parcial-select"
              className="block text-[11px] font-semibold uppercase tracking-wide text-[#697970]"
            >
              Parcial de destino
            </label>
            <select
              id="parcial-select"
              value={parcialId ?? ''}
              onChange={e => handleParcialChange(e.target.value)}
              disabled={isImporting || parciales.length === 0}
              className="w-full border border-[#ccd6ce] bg-white px-3 py-2 text-xs text-[#293831] focus:border-[#176b5d] focus:outline-none disabled:opacity-50"
            >
              <option value="">
                {parcialesError
                  ? 'No se pudieron cargar los parciales'
                  : parciales.length === 0
                    ? 'Cargando parciales…'
                    : 'Selecciona un parcial…'}
              </option>
              {parciales.map(p => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.fecha_inicio} → {p.fecha_fin})
                </option>
              ))}
            </select>

            {parcialesError && (
              <div className="flex items-center justify-between gap-2 border border-[#e6c3a8] bg-[#fdf6ef] p-2 text-[11px] text-[#8a4b1f]">
                <span>{parcialesError}</span>
                <button
                  type="button"
                  onClick={async () => {
                    setParcialesError(null);
                    try {
                      const data = await api<Parcial[]>('/api/v1/parciales');
                      if (!Array.isArray(data)) {
                        throw new Error('La API devolvió una lista de parciales inválida.');
                      }
                      setParciales(data);
                    } catch (e) {
                      setParcialesError(apiError(e));
                    }
                  }}
                  className="shrink-0 font-semibold rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                >
                  Reintentar
                </button>
              </div>
            )}

            {semanasError && (
              <div className="border border-[#e6c3a8] bg-[#fdf6ef] p-2 text-[11px] text-[#8a4b1f]">
                {semanasError}
              </div>
            )}

            {isSemanasLoading && (
              <p className="text-[11px] text-[#718078]">Cargando semanas del parcial…</p>
            )}

            {parcialId !== null && !isSemanasLoading && !semanasError && (
              <p className="text-[11px] text-[#718078]">
                {semanas.length} {semanas.length === 1 ? 'semana' : 'semanas'} disponibles · cada
                actividad se asignará a la semana que contenga su fecha.
              </p>
            )}

            {outOfRange.length > 0 && (
              <div className="border border-[#e2b9a8] bg-[#fdf5f2] p-2 text-[11px] text-[#8f3d22]">
                <strong>{outOfRange.length}</strong>{' '}
                {outOfRange.length === 1
                  ? 'actividad tiene una fecha'
                  : 'actividades tienen fechas'}{' '}
                fuera de las semanas del parcial seleccionado:{' '}
                {outOfRange.map(a => a.fecha).join(', ')}. Corrige el archivo o elige otro parcial
                para continuar.
              </div>
            )}
          </div>

          <p className="text-[11px] text-[#718078]">
            Al confirmar, las actividades se incorporarán al parcial seleccionado, cada una en la
            semana que corresponda a su fecha.
          </p>

          <div className="flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
            <button
              type="button"
              onClick={() => setStep('upload')}
              disabled={isImporting}
              className="px-4 py-2 text-xs font-medium text-[#718078] hover:text-[#202b28] disabled:opacity-40"
            >
              Volver
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirmImport}
              className="bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40"
            >
              {isImporting
                ? 'Guardando...'
                : hasBlockingErrors
                  ? 'Corrige los errores para importar'
                  : previewOnly
                    ? 'Solo vista previa'
                    : 'Confirmar e incorporar a la planificación'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

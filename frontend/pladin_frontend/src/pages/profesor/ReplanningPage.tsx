import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/common/Icon';
import { apiError } from '@/services/api/client';
import {
  replanningService,
  type DecisionReplanificacion,
  type Parcial,
  type PropuestaRespuesta,
} from '@/services/api/replanning.service';

const decisionLabel: Record<DecisionReplanificacion, string> = {
  confirmacion_requerida: 'Confirmación requerida',
  ajuste_manual: 'Ajuste manual',
  sin_cambios: 'Sin cambios',
};

/** Formatea YYYY-MM-DD sin desfase horario (la API devuelve fechas locales). */
const formatFecha = (iso: string): string => {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString('es-EC', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const ReplanningPage: React.FC = () => {
  const [parciales, setParciales] = useState<Parcial[]>([]);
  const [isLoadingParciales, setIsLoadingParciales] = useState(true);
  const [parcialesError, setParcialesError] = useState<string | null>(null);

  const [parcialId, setParcialId] = useState<number | ''>('');
  const [fechaNoLaborable, setFechaNoLaborable] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [propuesta, setPropuesta] = useState<PropuestaRespuesta | null>(null);

  const parcial = useMemo(
    () => parciales.find(p => p.id === parcialId) ?? null,
    [parciales, parcialId]
  );

  const loadParciales = async () => {
    setIsLoadingParciales(true);
    setParcialesError(null);
    try {
      const data = await replanningService.getParciales();
      setParciales(data);
    } catch (err) {
      setParcialesError(apiError(err));
    } finally {
      setIsLoadingParciales(false);
    }
  };

  useEffect(() => {
    loadParciales();
  }, []);

  const handleParcialChange = (value: string) => {
    setParcialId(value === '' ? '' : Number(value));
    setFechaNoLaborable('');
    setPropuesta(null);
    setSaved('');
    setError(null);
  };

  const handleGenerate = async () => {
    if (!parcial || !fechaNoLaborable) return;
    setIsGenerating(true);
    setSaved('');
    setError(null);
    setPropuesta(null);
    try {
      const res = await replanningService.getPropuesta(parcial.id, fechaNoLaborable);
      setPropuesta(res);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setIsGenerating(false);
    }
  };

  const [saving,setSaving] = useState(false);
  const [saved,setSaved] = useState('');
  async function apply() {
    if (!parcial || !propuesta || saving || !window.confirm('¿Guardar estas nuevas fechas en el calendario?')) return;
    setSaving(true); setError(null);
    try {
      const result=await replanningService.apply(parcial.id,propuesta);
      setSaved(`${result.actualizadas} actividades reprogramadas y guardadas.`);
      setPropuesta(null);
    } catch (err) {setError(apiError(err));} finally {setSaving(false);}
  }

  const canGenerate =
    !!parcial &&
    !!fechaNoLaborable &&
    fechaNoLaborable >= parcial.fecha_inicio &&
    fechaNoLaborable <= parcial.fecha_fin;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Ajuste curricular asistido
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Replanificación del cronograma
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Consulta cómo se reorganizarían tus actividades ante un día no laborable. La propuesta
            es solo una vista previa: nada se aplica desde esta pantalla.
          </p>
        </div>
      </div>

      {/* Selector: parcial + fecha */}
      <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-6">
        <h2 className="text-base font-semibold text-[#1d2c25]">
          1. Selecciona el parcial y el día no laborable
        </h2>

        {isLoadingParciales ? (
          <p className="mt-4 flex items-center gap-2 text-xs text-[#718078]">
            <Icon name="refresh" size={14} /> Cargando parciales…
          </p>
        ) : parcialesError ? (
          <div className="mt-4 border border-[#e4c9a8] bg-[#fbf5eb] p-4">
            <p className="text-xs font-semibold text-[#86591e]">{parcialesError}</p>
            <button
              onClick={loadParciales}
              className="mt-3 rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#293831] hover:bg-[#edf2ec]"
            >
              Reintentar
            </button>
          </div>
        ) : parciales.length === 0 ? (
          <p className="mt-4 text-xs text-[#718078]">
            No hay parciales registrados. Crea un parcial en Planificación antes de generar una
            propuesta.
          </p>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#46564d]">
                  Parcial
                  <select
                    value={parcialId === '' ? '' : String(parcialId)}
                    onChange={e => handleParcialChange(e.target.value)}
                    className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
                  >
                    <option value="">Selecciona un parcial…</option>
                    {parciales.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} · {p.fecha_inicio} a {p.fecha_fin}
                      </option>
                    ))}
                  </select>
                </label>
                {parcial && (
                  <p className="mt-1.5 text-[11px] text-[#718078]">
                    Rango del parcial: {formatFecha(parcial.fecha_inicio)} –{' '}
                    {formatFecha(parcial.fecha_fin)}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#46564d]">
                  Día no laborable
                  <input
                    type="date"
                    value={fechaNoLaborable}
                    disabled={!parcial}
                    min={parcial?.fecha_inicio}
                    max={parcial?.fecha_fin}
                    onChange={e => {
                      setFechaNoLaborable(e.target.value);
                      setPropuesta(null);
                      setError(null);
                    }}
                    className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d] disabled:bg-[#f0f3ee] disabled:text-[#89948e]"
                  />
                </label>
                {!parcial && (
                  <p className="mt-1.5 text-[11px] text-[#718078]">
                    Elige primero un parcial para acotar el calendario.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={handleGenerate}
                disabled={!canGenerate || isGenerating}
                className="inline-flex items-center gap-2 rounded bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
              >
                <Icon name="sparkles" size={15} />
                {isGenerating ? 'Generando propuesta…' : 'Generar propuesta de replanificación →'}
              </button>
            </div>
          </>
        )}
      </div>

      {saved && <p role="status" className="mt-6 rounded border border-[#176b5d] p-4 text-[#176b5d]">{saved}</p>}
      {/* Error de la propuesta */}
      {error && (
        <div className="mt-6 border border-[#e4c9a8] bg-[#fbf5eb] p-4">
          <p className="text-xs font-semibold text-[#86591e]">No se pudo generar la propuesta.</p>
          <p className="mt-1 text-xs text-[#86591e]">{error}</p>
        </div>
      )}

      {/* Propuesta (vista previa) */}
      {propuesta && (
        <div className="mt-8 border border-[#176b5d]/30 bg-[#fbfcf9] p-6 shadow-xs animate-in fade-in duration-200">
          <div className="flex flex-col justify-between gap-3 border-b border-[#dce2da] pb-4 sm:flex-row sm:items-center">
            <div>
              <span className="rounded bg-[#eaf1eb] px-2.5 py-1 text-[10px] font-semibold uppercase text-[#176b5d]">
                Vista previa · aplicado: {String(propuesta.aplicado)}
              </span>
              <h2 className="mt-1 text-lg font-semibold text-[#1d2c25]">
                Propuesta de replanificación
              </h2>
            </div>
            <span className="self-start rounded border border-[#dce2da] bg-[#f0f3ee] px-3 py-1.5 text-xs font-semibold text-[#46564d] sm:self-auto">
              {decisionLabel[propuesta.decision] ?? propuesta.decision}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 border border-[#e5e9e2] bg-[#f8faf6] p-4 text-xs sm:grid-cols-2">
            <div>
              <p className="text-[10px] text-[#718078]">Fecha original (día no laborable)</p>
              <p className="mt-0.5 font-semibold text-[#293831]">
                {formatFecha(propuesta.fecha_original)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#718078]">Siguiente paso</p>
              <p className="mt-0.5 font-semibold text-[#293831]">{propuesta.siguiente_paso}</p>
            </div>
          </div>

          {propuesta.propuestas.length > 0 ? (
            <div className="mt-5 overflow-x-auto border border-[#dce2da] bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#dce2da] bg-[#f0f3ee] text-[10px] font-semibold uppercase text-[#697970]">
                  <tr>
                    <th className="p-3">Actividad</th>
                    <th className="p-3">Nueva fecha propuesta</th>
                    <th className="p-3">Semana</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e9e2]">
                  {propuesta.propuestas.map(p => (
                    <tr key={p.id} className="hover:bg-[#fbfcf9]">
                      <td className="p-3 font-semibold text-[#1d2c25]">{p.titulo}</td>
                      <td className="p-3 font-semibold text-[#176b5d]">
                        {formatFecha(p.fecha_propuesta)}
                      </td>
                      <td className="p-3 text-[#718078]">Semana {p.semana_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-5 border border-[#e5e9e2] bg-white p-4 text-xs text-[#718078]">
              No hay actividades que reubicar para este día no laborable.
            </p>
          )}

          {propuesta.sin_cupo.length > 0 && (
            <div className="mt-5 border border-[#e4c9a8] bg-[#fbf5eb] p-4">
              <p className="text-xs font-semibold text-[#86591e]">
                Actividades sin cupo ({propuesta.sin_cupo.length})
              </p>
              <p className="mt-1 text-xs text-[#86591e]">IDs: {propuesta.sin_cupo.join(', ')}</p>
              <p className="mt-1 text-[11px] text-[#86591e]">
                Revisa estas actividades o reduce el alcance antes de confirmar.
              </p>
            </div>
          )}

          <p className="mt-5 border-t border-[#e5e9e2] pt-4 text-[11px] text-[#718078]">
            La propuesta no cambia el calendario hasta que confirmes el guardado.
          </p>
          {propuesta.decision === 'confirmacion_requerida' && propuesta.propuestas.length > 0 && (
            <button type="button" disabled={saving} onClick={apply} className="mt-4 rounded bg-[#176b5d] px-4 py-2 text-sm text-white">
              {saving ? 'Guardando…' : 'Guardar replanificación'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

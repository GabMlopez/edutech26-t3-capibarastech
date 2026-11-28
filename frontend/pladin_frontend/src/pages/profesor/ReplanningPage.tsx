import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Badge } from '@/components/common/Badge';
import { replanningService, ReplanningProposal, ReplanningIncidence } from '@/services/api/replanning.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const ReplanningPage: React.FC = () => {
  const { setNotice } = useOutletContext<LayoutContextType>();

  const [incidenceType, setIncidenceType] = useState<ReplanningIncidence['type']>('perdida_jornada');
  const [affectedDate, setAffectedDate] = useState('2026-11-25');
  const [affectedActivity, setAffectedActivity] = useState('Práctica de laboratorio: Riel de aire');
  const [course, setCourse] = useState('2.º BGU · A');
  const [notes, setNotes] = useState('Suspensión institucional por reunión docente zonal.');
  const [strategy, setStrategy] = useState<'automatica' | 'manual'>('automatica');

  const [isLoadingProposal, setIsLoadingProposal] = useState(false);
  const [proposal, setProposal] = useState<ReplanningProposal | null>(null);

  const handleGenerateProposal = async () => {
    setIsLoadingProposal(true);
    try {
      const res = await replanningService.generateProposal(
        {
          type: incidenceType,
          affectedDate,
          affectedActivityTitle: affectedActivity,
          courseName: '2.º BGU',
          parallel: 'A',
          notes,
        },
        strategy
      );
      setProposal(res);
      setNotice('Propuesta de reorganización generada. Revisa los cambios antes de aplicar.');
    } finally {
      setIsLoadingProposal(false);
    }
  };

  const handleAcceptProposal = async () => {
    if (!proposal) return;
    await replanningService.applyProposal(proposal.id);
    setNotice('El nuevo cronograma ha sido aplicado con éxito a tu planificación.', 'success');
    setProposal(null);
  };

  const handleCancelProposal = () => {
    setProposal(null);
    setNotice('Propuesta descartada. La planificación se mantiene intacta.');
  };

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
            Reorganiza fechas, temas y evaluaciones ante imprevistos, feriados o retrasos pedagógicos.
          </p>
        </div>
      </div>

      {/* Workflow Indicator */}
      <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#829087]">
          Flujo de replanificación
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="rounded bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]">
            1. Situación actual
          </span>
          <span className="text-[#89948e]">→</span>
          <span className="rounded bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]">
            2. Cambio detectado
          </span>
          <span className="text-[#89948e]">→</span>
          <span
            className={`rounded px-3 py-1.5 ${
              proposal ? 'bg-[#edf3ee] text-[#176b5d]' : 'bg-[#f0f3ee] text-[#7d8b84]'
            }`}
          >
            3. Propuesta comparativa
          </span>
          <span className="text-[#89948e]">→</span>
          <span
            className={`rounded px-3 py-1.5 ${
              proposal ? 'bg-[#176b5d] text-white' : 'bg-[#f0f3ee] text-[#7d8b84]'
            }`}
          >
            4. Revisión y Aprobación
          </span>
        </div>
      </div>

      {/* Incidence Input Form */}
      <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-6">
        <h2 className="text-base font-semibold text-[#1d2c25]">
          1. Registrar incidencia o alteración del calendario
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Tipo de alteración
              <select
                value={incidenceType}
                onChange={e => setIncidenceType(e.target.value as ReplanningIncidence['type'])}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                <option value="perdida_jornada">Pérdida de una jornada (suspensión/evento)</option>
                <option value="atraso_tema">Atraso pedagógico en un tema</option>
                <option value="feriado">Feriado o día no laborable sobrevenido</option>
                <option value="alteracion_jornada">Alteración horaria / simulacro</option>
                <option value="otro">Otro imprevisto institucional</option>
              </select>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Fecha afectada
              <input
                type="date"
                value={affectedDate}
                onChange={e => setAffectedDate(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Actividad / Tema directamente afectado
              <input
                type="text"
                value={affectedActivity}
                onChange={e => setAffectedActivity(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#46564d]">
              Curso y paralelo
              <select
                value={course}
                onChange={e => setCourse(e.target.value)}
                className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
              >
                <option value="2.º BGU · A">2.º BGU · A (Física)</option>
                <option value="2.º BGU · B">2.º BGU · B (Física)</option>
                <option value="1.º BGU · A">1.º BGU · A (Matemáticas)</option>
                <option value="3.º BGU · A">3.º BGU · A (Informática)</option>
              </select>
            </label>
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-xs font-semibold text-[#46564d]">
            Detalle u observaciones de la causa
            <input
              type="text"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
            />
          </label>
        </div>

        {/* Strategy choice */}
        <div className="mt-5 border-t border-[#e5e9e2] pt-4">
          <p className="text-xs font-semibold text-[#46564d]">Modalidad de reorganización:</p>
          <div className="mt-2 flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs text-[#293831] cursor-pointer">
              <input
                type="radio"
                name="strategy"
                checked={strategy === 'automatica'}
                onChange={() => setStrategy('automatica')}
                className="accent-[#176b5d]"
              />
              <span className="font-semibold">Reorganización automática asistida</span>
              <span className="text-[11px] text-[#718078]">
                (El sistema calcula la propuesta óptima desplazando fechas de menor impacto)
              </span>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#293831] cursor-pointer">
              <input
                type="radio"
                name="strategy"
                checked={strategy === 'manual'}
                onChange={() => setStrategy('manual')}
                className="accent-[#176b5d]"
              />
              <span className="font-semibold">Reorganización manual</span>
              <span className="text-[11px] text-[#718078]">
                (Tú decides qué actividades específicas mover una a una)
              </span>
            </label>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            onClick={handleGenerateProposal}
            disabled={isLoadingProposal}
            className="inline-flex items-center gap-2 rounded bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
          >
            <Icon name="refresh" size={15} />
            {isLoadingProposal ? 'Generando propuesta...' : 'Simular propuesta de reorganización →'}
          </button>
        </div>
      </div>

      {/* Proposal Review Section (Before/After comparison) */}
      {proposal && (
        <div className="mt-8 border border-[#176b5d]/30 bg-[#fbfcf9] p-6 shadow-xs animate-in fade-in duration-200">
          <div className="flex flex-col justify-between gap-3 border-b border-[#dce2da] pb-4 sm:flex-row sm:items-center">
            <div>
              <span className="rounded bg-[#eaf1eb] px-2.5 py-1 text-[10px] font-semibold uppercase text-[#176b5d]">
                Propuesta simulada · Pendiente de tu aprobación
              </span>
              <h2 className="mt-1 text-lg font-semibold text-[#1d2c25]">
                Comparativa: Situación actual vs. Nueva propuesta
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCancelProposal}
                className="rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#6d7c74] hover:bg-[#edf2ec]"
              >
                Descartar
              </button>
              <button
                onClick={handleAcceptProposal}
                className="rounded bg-[#176b5d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#12594d]"
              >
                Aceptar y aplicar al cronograma
              </button>
            </div>
          </div>

          {/* Impact Stats */}
          <div className="mt-4 grid grid-cols-2 gap-4 border border-[#e5e9e2] bg-[#f8faf6] p-4 sm:grid-cols-4 text-xs">
            <div>
              <p className="text-[10px] text-[#718078]">Actividades reubicadas</p>
              <p className="mt-0.5 text-lg font-bold text-[#176b5d]">
                {proposal.impactSummary.delayedActivitiesCount}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#718078]">Horas recuperadas</p>
              <p className="mt-0.5 text-lg font-bold text-[#293831]">
                {proposal.impactSummary.recoveredHoursCount} hrs
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#718078]">Nueva fecha de cierre</p>
              <p className="mt-0.5 text-lg font-bold text-[#293831]">
                {proposal.impactSummary.newEndDate}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#718078]">Cobertura del sílabo</p>
              <p className="mt-0.5 text-lg font-bold text-[#39745f]">100% preservada</p>
            </div>
          </div>

          {/* Proposed Changes Table */}
          <div className="mt-5 overflow-x-auto border border-[#dce2da] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#dce2da] bg-[#f0f3ee] text-[10px] font-semibold uppercase text-[#697970]">
                <tr>
                  <th className="p-3">Actividad</th>
                  <th className="p-3">Tipo</th>
                  <th className="p-3">Fecha anterior</th>
                  <th className="p-3">Nueva fecha propuesta</th>
                  <th className="p-3">Acción</th>
                  <th className="p-3">Criterio pedagógico</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e9e2]">
                {proposal.items.map(item => (
                  <tr key={item.id} className="hover:bg-[#fbfcf9]">
                    <td className="p-3 font-semibold text-[#1d2c25]">{item.title}</td>
                    <td className="p-3">
                      <Badge type={item.type}>{item.type}</Badge>
                    </td>
                    <td className="p-3 text-[#718078]">
                      {item.originalDate} ({item.originalTime})
                    </td>
                    <td className="p-3 font-semibold text-[#176b5d]">
                      {item.proposedDate} ({item.proposedTime})
                    </td>
                    <td className="p-3">
                      <span className="rounded bg-[#f5eee5] px-2 py-0.5 text-[10px] font-semibold text-[#8c5b2a]">
                        {item.changeType}
                      </span>
                    </td>
                    <td className="p-3 text-[#52635a]">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex justify-end gap-3 border-t border-[#e5e9e2] pt-4">
            <button
              onClick={handleCancelProposal}
              className="px-4 py-2 text-xs font-semibold text-[#718078] hover:text-[#202b28]"
            >
              Cancelar
            </button>
            <button
              onClick={handleAcceptProposal}
              className="rounded bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d]"
            >
              Confirmar y aplicar cambios a mi agenda
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Activity } from '@/types/activity';
import { ClassEvidence } from '@/types/evidence';
import { activitiesService } from '@/services/api/activities.service';
import { evidenceService } from '@/services/api/evidence.service';
import { planningService } from '@/services/api/planning.service';
import type { PartialConfig } from '@/types/planning';
import { EvidenceRegisterModal } from '@/components/evidencias/EvidenceRegisterModal';
import { reportService, type ReporteParcial } from '@/services/api/report.service';
import { apiError } from '@/services/api/client';

import { LayoutContextType } from '@/layouts/ProfessorLayout';

type DocFilter = 'todos' | 'documentados' | 'no_documentados';

export const EvidencePage: React.FC = () => {
  const { setNotice } = useOutletContext<LayoutContextType>();
  const [evidences, setEvidences] = useState<ClassEvidence[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [partials, setPartials] = useState<PartialConfig[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('Todas');
  const [partialId, setPartialId] = useState('');
  const [docFilter, setDocFilter] = useState<DocFilter>('todos');
  const [reportLoading, setReportLoading] = useState(false);
  const [reportResult, setReportResult] = useState('');
  const [reportData, setReportData] = useState<ReporteParcial | null>(null);
  const [topicSummary, setTopicSummary] = useState<{ total: number; completados: number } | null>(
    null
  );
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [selectedEvidenceActivity, setSelectedEvidenceActivity] = useState<Activity | null>(null);

  const subjectOptions = [...new Set(activities.map(a => a.subjectName))];

  useEffect(() => {
    activitiesService
      .getAll()
      .then(setActivities)
      .catch(e => setNotice(apiError(e), 'warning'));
    evidenceService
      .getAll()
      .then(setEvidences)
      .catch(e => setNotice(apiError(e), 'warning'));
    planningService
      .getPartials()
      .then(data => {
        setPartials(data);
        setPartialId(prev =>
          data.some(p => p.id === prev)
            ? prev
            : (data.find(p => p.isCurrent)?.id ?? data[0]?.id ?? '')
        );
      })
      .catch(e => setNotice(apiError(e), 'warning'));
  }, [setNotice]);
  useEffect(() => {
    if (!partialId) return;
    let active = true;
    setTopicSummary(null);
    setReportData(null);
    setReportResult('');
    planningService
      .getTemaResumen(partialId)
      .then(r => {
        if (active) setTopicSummary(r);
      })
      .catch(e => {
        if (active) setNotice(apiError(e), 'warning');
      });
    return () => {
      active = false;
    };
  }, [partialId, setNotice]);

  const trackedActivities = useMemo(
    () =>
      activities.filter(
        a =>
          (!partialId || a.partialId === partialId) &&
          (subjectFilter === 'Todas' || a.subjectName === subjectFilter)
      ),
    [activities, subjectFilter, partialId]
  );

  const documentedActivityIds = useMemo(
    () => new Set(evidences.map(e => e.actividadId).filter(id => id)),
    [evidences]
  );

  const documentedCount = useMemo(
    () => trackedActivities.filter(a => documentedActivityIds.has(a.id)).length,
    [trackedActivities, documentedActivityIds]
  );
  const undocumentedCount = trackedActivities.filter(a => !documentedActivityIds.has(a.id)).length;
  const pendingActivities = useMemo(
    () => trackedActivities.filter(a => !documentedActivityIds.has(a.id)),
    [trackedActivities, documentedActivityIds]
  );

  const visibleEvidences = useMemo(() => {
    const ids = new Set(trackedActivities.map(a => a.id));
    return docFilter === 'no_documentados' ? [] : evidences.filter(e => ids.has(e.actividadId));
  }, [evidences, docFilter, trackedActivities]);

  const selectedPartial = partials.find(p => p.id === partialId);

  const handleGenerateReport = async () => {
    if (!selectedPartial) {
      setReportResult('Selecciona un parcial antes de generar el reporte.');
      return;
    }
    setReportLoading(true);
    setReportResult('');
    setReportData(null);
    try {
      const res = await reportService.generar(Number(selectedPartial.id));
      setReportData(res);
      setReportResult(
        `Reporte parcial «${selectedPartial.name}»: ${res.total_actividades} actividades; ${res.documentadas} documentadas, ${res.no_documentadas} sin documentar; ${res.total_ajustes_inclusion} con ajuste de inclusión. Temas completados: ${topicSummary ? `${topicSummary.completados}/${topicSummary.total}` : 'no disponibles'}.`
      );
      setNotice('Reporte generado desde el backend.', 'success');
    } catch (e) {
      setReportResult(apiError(e));
    } finally {
      setReportLoading(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Seguimiento del sílabo
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Evidencias de seguimiento
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Documenta las actividades ejecutadas y compara el avance del sílabo con las evidencias
            reales.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleGenerateReport}
            disabled={reportLoading || !selectedPartial}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-[#cbd4cc] bg-white px-3.5 text-xs font-semibold text-[#176b5d] hover:bg-[#edf2ec] transition-colors disabled:opacity-50"
          >
            <Icon name="upload" size={15} />{' '}
            {reportLoading ? 'Generando reporte…' : 'Generar reporte parcial'}
          </button>
          <button
            onClick={() => {
              setSelectedEvidenceActivity(null);
              setIsRegisterOpen(true);
            }}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[#176b5d] px-4 text-xs font-semibold text-white hover:bg-[#12594d] transition-colors"
          >
            <Icon name="plus" size={15} /> Registrar evidencia
          </button>
        </div>
      </div>

      {reportResult && (
        <p
          role="status"
          className="mt-4 rounded border border-[#176b5d]/30 bg-[#fbfcf9] p-3 text-xs text-[#315d4d]"
        >
          {reportResult}
        </p>
      )}
      {reportData && (
        <section
          className="mt-4 border border-[#dce2da] bg-white p-4"
          aria-label="Comparación de temas y evidencias del parcial"
        >
          <h2 className="text-sm font-semibold text-[#1d2c25]">
            Seguimiento por tema y adaptación DIAC
          </h2>
          <p className="mt-1 text-xs text-[#718078]">
            El filtro de documentación también se aplica al detalle de cada tema.
          </p>
          <div className="mt-3 space-y-3">
            {reportData.temas.map(tema => {
              const visible = tema.actividades.filter(
                a =>
                  docFilter === 'todos' ||
                  (docFilter === 'documentados' ? a.tiene_evidencia : !a.tiene_evidencia)
              );
              return (
                <div key={tema.id ?? 'sin-tema'} className="border border-[#e5e9e2] p-3 text-xs">
                  <p className="font-semibold text-[#293831]">
                    {tema.nombre}: {tema.documentadas} documentadas / {tema.no_documentadas}{' '}
                    pendientes · {tema.ajustes_inclusion} ajustes de inclusión
                  </p>
                  {visible.map(a => (
                    <p key={a.id} className="mt-2 text-[#46564d]">
                      {a.titulo} · {a.tiene_evidencia ? 'Documentada' : 'Sin evidencia'}
                      {a.ajuste_inclusion
                        ? ` · DIAC: ${a.detalle_inclusion || 'Ajuste activado'}`
                        : ''}
                    </p>
                  ))}
                  {!visible.length && (
                    <p className="mt-2 text-[#89948e]">Sin actividades para este filtro.</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Subject filter + partial selector */}
      <div className="mt-6 flex flex-col gap-3 border border-[#dce2da] bg-[#fbfcf9] p-4 sm:flex-row sm:items-end">
        <label className="block text-xs font-semibold text-[#46564d]">
          Asignatura (según datos disponibles)
          <select
            value={subjectFilter}
            onChange={e => setSubjectFilter(e.target.value)}
            className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d] sm:w-64"
          >
            <option value="Todas">Todas las materias</option>
            {subjectOptions.map(s => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-[#46564d]">
          Parcial en seguimiento
          <select
            value={partialId}
            onChange={e => setPartialId(e.target.value)}
            className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d] sm:w-80"
          >
            {partials.map(p => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p role="status" className="mt-4 text-xs text-[#46564d]">
        Temas del parcial completados:{' '}
        {topicSummary ? `${topicSummary.completados}/${topicSummary.total}` : 'No disponibles'}
      </p>
      {/* Documented / undocumented counts */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="border border-[#dce2da] bg-[#fbfcf9] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Actividades documentadas
          </p>
          <p className="mt-2 text-2xl font-bold text-[#176b5d]">{documentedCount}</p>
          <p className="mt-1 text-[11px] text-[#718078]">Con evidencia registrada</p>
        </div>
        <div className="border border-[#dce2da] bg-[#fbfcf9] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Actividades sin documentar
          </p>
          <p className="mt-2 text-2xl font-bold text-[#b95039]">{undocumentedCount}</p>
          <p className="mt-1 text-[11px] text-[#718078]">Pendientes de evidencia</p>
        </div>
        <div className="border border-[#dce2da] bg-[#fbfcf9] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8780]">
            Total en seguimiento
          </p>
          <p className="mt-2 text-2xl font-bold text-[#1d2c25]">{trackedActivities.length}</p>
          <p className="mt-1 text-[11px] text-[#718078]">Filtrado por parcial y asignatura</p>
        </div>
      </div>

      {/* Evidence list with documented / undocumented filter */}
      <div className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#dce2da] pb-3 text-xs">
          {(['todos', 'documentados', 'no_documentados'] as DocFilter[]).map(f => (
            <button
              key={f}
              onClick={() => setDocFilter(f)}
              className={`rounded px-3 py-1.5 font-semibold transition-colors ${
                docFilter === f
                  ? 'bg-[#176b5d] text-white'
                  : 'text-[#6d7c74] hover:bg-[#edf3ee] hover:text-[#176b5d]'
              }`}
            >
              {f === 'todos' ? 'Todas' : f === 'documentados' ? 'Documentadas' : 'No documentadas'}
            </button>
          ))}
        </div>

        {docFilter !== 'documentados' && (
          <div className="divide-y divide-[#e5e9e2] border border-[#dce2da] bg-[#fbfcf9]">
            {pendingActivities.map(a => (
              <div key={a.id} className="flex items-center justify-between gap-3 p-4 text-xs">
                <span>
                  <strong>{a.title}</strong> · {a.date} · {a.tema || 'Sin tema'}
                </span>
                <button
                  type="button"
                  className="shrink-0 font-semibold text-[#176b5d] rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                  onClick={() => {
                    setSelectedEvidenceActivity(a);
                    setIsRegisterOpen(true);
                  }}
                >
                  Cargar evidencia
                </button>
              </div>
            ))}
            {!pendingActivities.length && (
              <p className="p-4 text-xs">No hay actividades sin evidencia en este filtro.</p>
            )}
          </div>
        )}
        {docFilter !== 'no_documentados' && (
          <div className="divide-y divide-[#e5e9e2] border border-[#dce2da] bg-[#fbfcf9]">
            {visibleEvidences.length ? (
              visibleEvidences.map(evi => (
                <div key={evi.id} className="p-4 transition-colors hover:bg-[#f8faf6]">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-[#edf3ee] px-2 py-0.5 text-[10px] font-semibold text-[#176b5d]">
                          {evi.actividadType ?? 'Actividad'}
                        </span>
                        <span className="text-xs font-semibold text-[#718078]">
                          {evi.subjectName ?? 'Sin asignatura'}
                        </span>
                        <span className="text-xs text-[#89948e]">· {evi.date ?? ''}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[#1d2c25]">
                        {evi.actividadTitulo ?? 'Actividad'}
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

                  {evi.descripcion && (
                    <p className="mt-2 text-xs leading-relaxed text-[#41534b]">{evi.descripcion}</p>
                  )}

                  {evi.nombreArchivo && (
                    <div className="mt-3 flex items-center gap-2 text-xs text-[#52635a]">
                      <Icon name="file-text" size={14} />
                      <button
                        type="button"
                        className="font-medium rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                        onClick={async () => {
                          try {
                            const blob = await evidenceService.download(evi.id);
                            const url = URL.createObjectURL(blob);
                            const link = document.createElement('a');
                            link.href = url;
                            link.download = evi.nombreArchivo;
                            link.click();
                            setTimeout(() => URL.revokeObjectURL(url), 60000);
                          } catch (e) {
                            setNotice(apiError(e), 'warning');
                          }
                        }}
                      >
                        {evi.nombreArchivo}
                      </button>
                      <span className="text-[10px] text-[#89948e]">
                        {evi.tamano ? `${(evi.tamano / 1024).toFixed(0)} KB` : ''}
                      </span>
                    </div>
                  )}

                  <p className="mt-2 text-[10px] text-[#89948e]">
                    Registrado el {evi.registradoEn}
                  </p>
                </div>
              ))
            ) : (
              <div className="p-12 text-center text-xs text-[#89948e]">
                No hay evidencias registradas para el filtro seleccionado.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Evidence register modal (real backend upload + dictated description) */}
      <EvidenceRegisterModal
        isOpen={isRegisterOpen}
        onClose={() => setIsRegisterOpen(false)}
        activity={selectedEvidenceActivity}
        pendingActivities={pendingActivities}
        onSaved={() => {
          setIsRegisterOpen(false);
          setReportData(null);
          setReportResult('');
          activitiesService
            .getAll()
            .then(setActivities)
            .catch(() => undefined);
          evidenceService
            .getAll()
            .then(setEvidences)
            .catch(() => undefined);
          setNotice('Evidencia registrada correctamente.', 'success');
        }}
      />
    </div>
  );
};

export default EvidencePage;

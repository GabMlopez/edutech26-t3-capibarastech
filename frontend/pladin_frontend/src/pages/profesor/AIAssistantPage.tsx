import React, { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Icon } from '@/components/common/Icon';
import { Badge } from '@/components/common/Badge';
import { aiAssistantService, AIPlanProposalResult } from '@/services/api/ai-assistant.service';
import { LayoutContextType } from '@/layouts/ProfessorLayout';

export const AIAssistantPage: React.FC = () => {
  const { setNotice } = useOutletContext<LayoutContextType>();

  const [activeTab, setActiveTab] = useState<'topic' | 'document'>('topic');

  // Topic mode inputs
  const [promptTopic, setPromptTopic] = useState('MRUV (Movimiento Rectilíneo Uniformemente Variado)');
  const [course, setCourse] = useState('2.º BGU');
  const [subject, setSubject] = useState('Física');
  const [hoursAvailable, setHoursAvailable] = useState(4);
  const [pedagogicalFocus, setPedagogicalFocus] = useState('Resolución de problemas contextualizados');

  // Document mode input
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Proposal State
  const [isGenerating, setIsGenerating] = useState(false);
  const [proposalResult, setProposalResult] = useState<AIPlanProposalResult | null>(null);

  const handleGenerateFromTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptTopic.trim()) return;
    setIsGenerating(true);
    try {
      const res = await aiAssistantService.generateFromTopic({
        topic: promptTopic.trim(),
        course,
        subject,
        hoursAvailable,
        pedagogicalFocus,
      });
      setProposalResult(res);
      setNotice('Propuesta semanal generada por el asistente. Puedes revisar y modificar cada ítem.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateFromDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    setIsGenerating(true);
    try {
      const res = await aiAssistantService.generateFromMaterial(selectedFile, course, subject);
      setProposalResult(res);
      setNotice(`Propuesta curricular estructurada a partir de "${selectedFile.name}".`);
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleItemSelection = (itemId: string) => {
    if (!proposalResult) return;
    setProposalResult({
      ...proposalResult,
      items: proposalResult.items.map(item =>
        item.id === itemId ? { ...item, selected: !item.selected } : item
      ),
    });
  };

  const handleAcceptProposal = () => {
    if (!proposalResult) return;
    const selectedCount = proposalResult.items.filter(i => i.selected).length;
    setNotice(
      `Se han incorporado ${selectedCount} actividades propuestas a la planificación de ${subject}.`,
      'success'
    );
    setProposalResult(null);
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col justify-between gap-5 border-b border-[#dce2da] pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[.15em] text-[#718078]">
            Herramientas pedagógicas
          </p>
          <h1 className="text-[27px] font-semibold tracking-[-1px] text-[#1d2c25] md:text-[32px]">
            Asistente de planificación
          </h1>
          <p className="mt-2 text-[13px] text-[#77837c]">
            Genera esquemas semanales estructurados de clases, deberes y evaluaciones a partir de un tema o de tu material.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex border-b border-[#dce2da]">
        <button
          onClick={() => {
            setActiveTab('topic');
            setProposalResult(null);
          }}
          className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'topic'
              ? 'border-[#176b5d] text-[#176b5d]'
              : 'border-transparent text-[#718078] hover:text-[#202b28]'
          }`}
        >
          Generación desde tema
        </button>
        <button
          onClick={() => {
            setActiveTab('document');
            setProposalResult(null);
          }}
          className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
            activeTab === 'document'
              ? 'border-[#176b5d] text-[#176b5d]'
              : 'border-transparent text-[#718078] hover:text-[#202b28]'
          }`}
        >
          Generación desde material de apoyo
        </button>
      </div>

      {/* Form Section */}
      <div className="mt-6 border border-[#dce2da] bg-[#fbfcf9] p-6">
        {activeTab === 'topic' ? (
          <form onSubmit={handleGenerateFromTopic} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#46564d]">
                Tema curricular o instrucción pedagógica *
                <input
                  type="text"
                  required
                  value={promptTopic}
                  onChange={e => setPromptTopic(e.target.value)}
                  placeholder="Ej. Genera una semana para enseñar MRUV a 2.º BGU"
                  className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2.5 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
                />
              </label>
              <p className="mt-1 text-[11px] text-[#89948e]">
                Describe el objetivo temático que deseas cubrir en las sesiones de la semana.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-[#46564d]">
                  Curso
                  <select
                    value={course}
                    onChange={e => setCourse(e.target.value)}
                    className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                  >
                    <option value="2.º BGU">2.º BGU</option>
                    <option value="1.º BGU">1.º BGU</option>
                    <option value="3.º BGU">3.º BGU</option>
                  </select>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#46564d]">
                  Asignatura
                  <select
                    value={subject}
                    onChange={e => setSubject(e.target.value)}
                    className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                  >
                    <option value="Física">Física</option>
                    <option value="Matemáticas">Matemáticas</option>
                    <option value="Informática">Informática</option>
                  </select>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#46564d]">
                  Horas disponibles
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={hoursAvailable}
                    onChange={e => setHoursAvailable(Number(e.target.value))}
                    className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                  >
                  </input>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#46564d]">
                  Enfoque metodológico
                  <select
                    value={pedagogicalFocus}
                    onChange={e => setPedagogicalFocus(e.target.value)}
                    className="mt-1.5 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none"
                  >
                    <option value="Resolución de problemas contextualizados">
                      Resolución de problemas
                    </option>
                    <option value="Indagación y laboratorio activo">
                      Indagación y laboratorio
                    </option>
                    <option value="Clase invertida y discusión guiada">Clase invertida</option>
                    <option value="Refuerzo y nivelación formativa">Refuerzo y nivelación</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center gap-2 rounded bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
              >
                <Icon name="sparkles" size={15} />
                {isGenerating ? 'Generando propuesta...' : 'Generar propuesta pedagógica'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleGenerateFromDocument} className="space-y-4">
            <p className="text-xs text-[#62736b]">
              Carga una guía docente, libro de texto o documento curricular (PDF, Word o TXT). El asistente extraerá los temas y formulará la secuencia semanal.
            </p>

            <div className="border-2 border-dashed border-[#ccd6ce] bg-white p-6 text-center hover:border-[#176b5d]">
              <input
                type="file"
                id="doc-upload"
                accept=".pdf,.docx,.doc,.txt"
                onChange={e => {
                  if (e.target.files && e.target.files[0]) {
                    setSelectedFile(e.target.files[0]);
                  }
                }}
                className="hidden"
              />
              <label htmlFor="doc-upload" className="cursor-pointer">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#eaf1eb] text-[#176b5d]">
                  <Icon name="upload" size={20} />
                </div>
                <p className="mt-2 text-xs font-semibold text-[#293831]">
                  {selectedFile ? selectedFile.name : 'Haz clic para seleccionar el documento de apoyo'}
                </p>
                <p className="mt-1 text-[11px] text-[#86948d]">Formatos: PDF, Word (.docx) o Texto</p>
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={!selectedFile || isGenerating}
                className="inline-flex items-center gap-2 rounded bg-[#176b5d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
              >
                <Icon name="sparkles" size={15} />
                {isGenerating ? 'Procesando documento...' : 'Extraer y formular propuesta'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Generated Proposal Result */}
      {proposalResult && (
        <div className="mt-8 border border-[#176b5d]/30 bg-[#fbfcf9] p-6 shadow-xs animate-in fade-in duration-150">
          <div className="flex flex-col justify-between gap-3 border-b border-[#dce2da] pb-4 sm:flex-row sm:items-start">
            <div>
              <span className="rounded bg-[#edf3ee] px-2.5 py-1 text-[10px] font-semibold uppercase text-[#176b5d]">
                Propuesta generada para revisión docente
              </span>
              <h2 className="mt-2 text-lg font-semibold text-[#1d2c25]">
                Plan semanal: {proposalResult.topic}
              </h2>
              <p className="mt-1 text-xs text-[#586961]">
                <strong>Objetivo pedagógico:</strong> {proposalResult.pedagogicalObjective}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setProposalResult(null)}
                className="rounded border border-[#cbd4cc] bg-white px-3 py-1.5 text-xs font-semibold text-[#6d7c74]"
              >
                Descartar
              </button>
              <button
                onClick={handleAcceptProposal}
                className="rounded bg-[#176b5d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#12594d]"
              >
                Aceptar propuesta en mi planificación
              </button>
            </div>
          </div>

          {/* Recommended materials */}
          <div className="mt-4 border border-[#e5e9e2] bg-[#f8faf6] p-3 text-xs">
            <p className="font-semibold text-[#293831]">Materiales recomendados para el aula:</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5 text-[#55655d]">
              {proposalResult.recommendedMaterials.map((mat, i) => (
                <li key={i}>{mat}</li>
              ))}
            </ul>
          </div>

          {/* Proposal Items List */}
          <div className="mt-5 space-y-3">
            <p className="text-xs font-semibold text-[#3b4b43]">
              Actividades propuestas (marca las que deseas incorporar):
            </p>

            {proposalResult.items.map(item => (
              <div
                key={item.id}
                onClick={() => toggleItemSelection(item.id)}
                className={`flex cursor-pointer items-start gap-3 border p-3.5 transition-colors ${
                  item.selected
                    ? 'border-[#176b5d] bg-[#f8fbf8]'
                    : 'border-[#dce2da] bg-white opacity-60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={item.selected}
                  onChange={() => {}}
                  className="mt-1 accent-[#176b5d]"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#293831]">{item.dayLabel}</span>
                    <Badge type={item.type}>{item.type}</Badge>
                    <span className="text-[#89948e]">{item.durationMinutes} min</span>
                  </div>
                  <h4 className="mt-1 text-xs font-semibold text-[#1d2c25]">{item.title}</h4>
                  <p className="mt-0.5 text-xs text-[#5b6a62]">{item.description}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
            <button
              onClick={() => setProposalResult(null)}
              className="px-4 py-2 text-xs font-semibold text-[#718078]"
            >
              Cancelar
            </button>
            <button
              onClick={handleAcceptProposal}
              className="rounded bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d]"
            >
              Incorporar actividades seleccionadas
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

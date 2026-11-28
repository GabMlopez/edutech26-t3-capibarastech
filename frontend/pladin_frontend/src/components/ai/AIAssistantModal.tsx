import React, { useState } from 'react';
import { Icon } from '@/components/common/Icon';
import { Badge } from '@/components/common/Badge';
import { aiAssistantService, AIPlanProposalResult } from '@/services/api/ai-assistant.service';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessNotice: (msg: string) => void;
}

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  isOpen,
  onClose,
  onSuccessNotice,
}) => {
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

  if (!isOpen) return null;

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
      onSuccessNotice('Propuesta semanal generada por el asistente. Puedes revisar y modificar cada ítem.');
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
      onSuccessNotice(`Propuesta curricular estructurada a partir de "${selectedFile.name}".`);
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
    onSuccessNotice(
      `Se han incorporado ${selectedCount} actividades propuestas a la planificación de ${subject}.`
    );
    setProposalResult(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17231e]/40 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col border border-[#dce2da] bg-[#fbfcf9] p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e1e6df] pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#176b5d] text-white">
              <Icon name="sparkles" size={17} />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[.15em] text-[#829087]">
                Asistente pedagógico
              </p>
              <h2 className="text-base font-semibold tracking-[-0.2px] text-[#1d2c25]">
                Asistente de planificación
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded text-[#718078] hover:bg-[#edf2ec] hover:text-[#202b28]"
            aria-label="Cerrar asistente"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto pr-1 pt-4">
          {/* Tabs */}
          <div className="flex border-b border-[#dce2da]">
            <button
              onClick={() => {
                setActiveTab('topic');
                setProposalResult(null);
              }}
              className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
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
              className={`border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
                activeTab === 'document'
                  ? 'border-[#176b5d] text-[#176b5d]'
                  : 'border-transparent text-[#718078] hover:text-[#202b28]'
              }`}
            >
              Generación desde material
            </button>
          </div>

          {/* Form */}
          <div className="mt-4">
            {activeTab === 'topic' ? (
              <form onSubmit={handleGenerateFromTopic} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#46564d]">
                    Tema curricular o instrucción pedagógica *
                    <input
                      type="text"
                      required
                      value={promptTopic}
                      onChange={e => setPromptTopic(e.target.value)}
                      placeholder="Ej. Genera una semana para enseñar MRUV a 2.º BGU"
                      className="mt-1 w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#46564d]">
                      Curso
                      <select
                        value={course}
                        onChange={e => setCourse(e.target.value)}
                        className="mt-1 w-full border border-[#d4ddd4] bg-white px-2.5 py-1.5 text-xs text-[#293831] outline-none"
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
                        className="mt-1 w-full border border-[#d4ddd4] bg-white px-2.5 py-1.5 text-xs text-[#293831] outline-none"
                      >
                        <option value="Física">Física</option>
                        <option value="Matemáticas">Matemáticas</option>
                        <option value="Informática">Informática</option>
                      </select>
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#46564d]">
                      Horas
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={hoursAvailable}
                        onChange={e => setHoursAvailable(Number(e.target.value))}
                        className="mt-1 w-full border border-[#d4ddd4] bg-white px-2.5 py-1.5 text-xs text-[#293831] outline-none"
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#46564d]">
                      Enfoque
                      <select
                        value={pedagogicalFocus}
                        onChange={e => setPedagogicalFocus(e.target.value)}
                        className="mt-1 w-full border border-[#d4ddd4] bg-white px-2.5 py-1.5 text-xs text-[#293831] outline-none"
                      >
                        <option value="Resolución de problemas contextualizados">Problemas</option>
                        <option value="Indagación y laboratorio activo">Indagación</option>
                        <option value="Refuerzo y nivelación formativa">Nivelación</option>
                      </select>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#176b5d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
                  >
                    <Icon name="sparkles" size={14} />
                    {isGenerating ? 'Generando...' : 'Generar propuesta'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleGenerateFromDocument} className="space-y-3">
                <div className="border-2 border-dashed border-[#ccd6ce] bg-white p-5 text-center hover:border-[#176b5d]">
                  <input
                    type="file"
                    id="doc-modal-upload"
                    accept=".pdf,.docx,.doc,.txt"
                    onChange={e => {
                      if (e.target.files && e.target.files[0]) {
                        setSelectedFile(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />
                  <label htmlFor="doc-modal-upload" className="cursor-pointer">
                    <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#eaf1eb] text-[#176b5d]">
                      <Icon name="upload" size={18} />
                    </div>
                    <p className="mt-2 text-xs font-semibold text-[#293831]">
                      {selectedFile ? selectedFile.name : 'Selecciona un documento curricular (PDF, Word)'}
                    </p>
                  </label>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={!selectedFile || isGenerating}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#176b5d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-50"
                  >
                    <Icon name="sparkles" size={14} />
                    {isGenerating ? 'Procesando...' : 'Extraer y formular propuesta'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Proposal Review */}
          {proposalResult && (
            <div className="mt-5 border border-[#176b5d]/30 bg-[#fbfcf9] p-4 text-xs">
              <div className="flex items-start justify-between border-b border-[#dce2da] pb-3">
                <div>
                  <span className="rounded bg-[#edf3ee] px-2 py-0.5 text-[9px] font-semibold uppercase text-[#176b5d]">
                    Propuesta generada
                  </span>
                  <h3 className="mt-1 text-sm font-semibold text-[#1d2c25]">
                    Plan semanal: {proposalResult.topic}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-[#607168]">
                    {proposalResult.pedagogicalObjective}
                  </p>
                </div>
              </div>

              {/* Items List */}
              <div className="mt-3 space-y-2">
                {proposalResult.items.map(item => (
                  <div
                    key={item.id}
                    onClick={() => toggleItemSelection(item.id)}
                    className={`flex cursor-pointer items-start gap-2.5 border p-2.5 transition-colors ${
                      item.selected
                        ? 'border-[#176b5d] bg-[#f8fbf8]'
                        : 'border-[#dce2da] bg-white opacity-60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() => {}}
                      className="mt-0.5 accent-[#176b5d]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#293831]">{item.dayLabel}</span>
                        <Badge type={item.type}>{item.type}</Badge>
                        <span className="text-[10px] text-[#89948e]">{item.durationMinutes} min</span>
                      </div>
                      <h4 className="mt-0.5 text-xs font-semibold text-[#1d2c25]">{item.title}</h4>
                      <p className="text-[11px] text-[#5b6a62]">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-[#e5e9e2] pt-3">
                <button
                  type="button"
                  onClick={() => setProposalResult(null)}
                  className="px-3 py-1.5 text-xs font-medium text-[#718078]"
                >
                  Descartar
                </button>
                <button
                  type="button"
                  onClick={handleAcceptProposal}
                  className="rounded-md bg-[#176b5d] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#12594d]"
                >
                  Aceptar propuesta
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

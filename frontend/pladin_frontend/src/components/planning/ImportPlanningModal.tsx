import React, { useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { Icon } from '@/components/common/Icon';

interface ImportPlanningModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (summary: string) => void;
}

export const ImportPlanningModal: React.FC<ImportPlanningModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState<'upload' | 'preview'>('upload');

  const mockParsedRows = [
    { semana: 'Semana 1', tema: 'Magnitudes escalares y vectoriales', actividades: 3, tipo: 'Clase / Taller' },
    { semana: 'Semana 2', tema: 'Movimiento rectilíneo uniforme (MRU)', actividades: 4, tipo: 'Clase / Deber' },
    { semana: 'Semana 3', tema: 'Movimiento rectilíneo uniformemente variado', actividades: 4, tipo: 'Clase / Prueba' },
    { semana: 'Semana 4', tema: 'Caída libre y lanzamiento vertical', actividades: 3, tipo: 'Clase / Laboratorio' },
  ];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleSimulatePreview = () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setStep('preview');
    }, 500);
  };

  const handleConfirmImport = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      onSuccess(`Planificación importada exitosamente desde ${selectedFile?.name || 'archivo'}. 4 semanas y 14 actividades añadidas.`);
      onClose();
      setStep('upload');
      setSelectedFile(null);
    }, 600);
  };

  const handleDownloadTemplate = (format: 'xlsx' | 'docx') => {
    // Generate simple mock text blob for download
    const content = format === 'xlsx'
      ? 'Semana,Tema,Tipo,Hora_Inicio,Hora_Fin,Aula,Descripcion\n1,MRU,Clase,07:00,08:00,Aula 14,Deduccion de formulas'
      : 'PLADIN - Plantilla de Planificacion Curricular\nSemana 1: Cinemática\nActividades: Clase, Deber, Evaluación';
    const blob = new Blob([content], { type: format === 'xlsx' ? 'text/csv' : 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `plantilla_planificacion_pladin.${format === 'xlsx' ? 'csv' : 'txt'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Importar planificación académica"
      category="Carga de documentos"
      maxWidth="lg"
    >
      {step === 'upload' ? (
        <div className="space-y-4">
          <p className="text-xs text-[#62736b]">
            Puedes cargar tu planificación curricular desde un documento Word (<strong>.docx</strong>) o una hoja de cálculo Excel (<strong>.xlsx</strong>).
          </p>

          {/* Expected format callout */}
          <div className="border border-[#dce2da] bg-[#f7f9f6] p-3 text-xs">
            <p className="font-semibold text-[#293831]">Estructura de columnas esperada:</p>
            <p className="mt-1 font-mono text-[11px] text-[#52635a]">
              [Semana] | [Tema/Contenido] | [Tipo: Clase/Deber/Evaluación] | [Fecha / Horario] | [Aula]
            </p>
            <div className="mt-3 flex items-center gap-3">
              <span className="text-[11px] text-[#718078]">Descargar plantilla modelo:</span>
              <button
                type="button"
                onClick={() => handleDownloadTemplate('xlsx')}
                className="inline-flex items-center gap-1 font-semibold text-[#176b5d] hover:underline text-[11px]"
              >
                <Icon name="download" size={13} /> Plantilla Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => handleDownloadTemplate('docx')}
                className="inline-flex items-center gap-1 font-semibold text-[#176b5d] hover:underline text-[11px]"
              >
                <Icon name="download" size={13} /> Plantilla Word (.docx)
              </button>
            </div>
          </div>

          {/* File selector box */}
          <div className="border-2 border-dashed border-[#ccd6ce] bg-white p-6 text-center hover:border-[#176b5d]">
            <input
              type="file"
              id="plan-file"
              accept=".docx,.xlsx,.xls,.doc,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <label htmlFor="plan-file" className="cursor-pointer">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#eaf1eb] text-[#176b5d]">
                <Icon name="upload" size={20} />
              </div>
              <p className="mt-2 text-xs font-semibold text-[#293831]">
                {selectedFile ? selectedFile.name : 'Haz clic para seleccionar o arrastra tu archivo aquí'}
              </p>
              <p className="mt-1 text-[11px] text-[#86948d]">
                Formatos soportados: Microsoft Excel (.xlsx), Microsoft Word (.docx)
              </p>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#718078] hover:text-[#202b28]"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!selectedFile || isProcessing}
              onClick={handleSimulatePreview}
              className="inline-flex items-center gap-2 bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40"
            >
              {isProcessing ? 'Procesando archivo...' : 'Ver vista previa →'}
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
                Archivo: {selectedFile?.name} · 4 semanas detectadas
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep('upload')}
              className="text-xs text-[#176b5d] hover:underline"
            >
              ← Cambiar archivo
            </button>
          </div>

          <div className="max-h-60 overflow-y-auto border border-[#dce2da] bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#dce2da] bg-[#f0f3ee] text-[10px] font-semibold uppercase text-[#697970]">
                <tr>
                  <th className="p-2.5">Semana</th>
                  <th className="p-2.5">Tema / Contenido</th>
                  <th className="p-2.5">Actividades</th>
                  <th className="p-2.5">Tipos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e9e2]">
                {mockParsedRows.map((r, i) => (
                  <tr key={i} className="hover:bg-[#fbfcf9]">
                    <td className="p-2.5 font-medium text-[#293831]">{r.semana}</td>
                    <td className="p-2.5 text-[#41534b]">{r.tema}</td>
                    <td className="p-2.5 font-semibold text-[#176b5d]">{r.actividades}</td>
                    <td className="p-2.5 text-[#718078]">{r.tipo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-[#718078]">
            Al confirmar, las semanas y actividades se incorporarán al parcial actual de tu asignatura seleccionada.
          </p>

          <div className="flex justify-end gap-2 border-t border-[#e5e9e2] pt-4">
            <button
              type="button"
              onClick={() => setStep('upload')}
              className="px-4 py-2 text-xs font-medium text-[#718078] hover:text-[#202b28]"
            >
              Volver
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConfirmImport}
              className="bg-[#176b5d] px-5 py-2 text-xs font-semibold text-white hover:bg-[#12594d] disabled:opacity-40"
            >
              {isProcessing ? 'Guardando...' : 'Confirmar e incorporar a la planificación'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

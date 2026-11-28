import React, { useRef, useState } from 'react';
import { Icon } from '@/components/common/Icon';

interface SpeechDictationProps {
  /** Texto actual (controlado). */
  value: string;
  onValueChange: (value: string) => void;
  /** Callback opcional para manejar el transcript (p.ej. acumular descripciones). */
  onTranscript?: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
  id?: string;
  className?: string;
}

interface Voice {
  lang: string;
  processLocally: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  abort: () => void;
}

const STATUS_LABEL = 'Dictado no disponible en este navegador; puedes escribir manualmente.';

/**
 * Dictado por voz con activación explícita (clic) y fallback manual.
 * El reconocimiento solo inicia al pulsar el botón; si el navegador o el permiso
 * no lo permiten, se muestra el fallback con escritura manual.
 */
export const SpeechDictation: React.FC<SpeechDictationProps> = ({
  value,
  onValueChange,
  onTranscript,
  disabled = false,
  placeholder = 'Dicta o escribe...',
  maxLength,
  id,
  className = '',
}) => {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('');
  const live = useRef<Voice | null>(null);

  const stop = () => {
    try { live.current?.abort(); } catch { /* noop */ }
    live.current = null;
    setListening(false);
  };

  const start = () => {
    if (listening) { stop(); return; }
    const w = window as unknown as {
      SpeechRecognition?: new () => Voice;
      webkitSpeechRecognition?: new () => Voice;
    };
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition) {
      setStatus(STATUS_LABEL);
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'es-EC';
    // SpeechRecognition implementations vary; some cannot install an offline language pack.
    recognition.onresult = (e) => {
      const transcript = Array.from(e.results, (r) => r[0]?.transcript ?? '').filter(Boolean).join(' ');
      if (transcript) {
        onTranscript?.(transcript);
        onValueChange((value ? `${value} ${transcript}` : transcript).slice(0, maxLength ?? 2000));
      }
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => {
      setStatus('No se pudo dictar. Revisa permisos y el paquete local de español; puedes escribir manualmente.');
      setListening(false);
    };
    try {
      recognition.start();
      live.current = recognition;
      setListening(true);
      setStatus('Escuchando…');
    } catch {
      setStatus('No se pudo iniciar el dictado. Puedes escribir manualmente.');
      setListening(false);
    }
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={start}
          disabled={disabled}
          className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#cbd4cc] bg-white px-2.5 py-2 text-xs font-semibold text-[#176b5d] hover:bg-[#edf2ec] disabled:opacity-50"
          aria-label={listening ? 'Detener dictado por voz' : 'Dictar por voz'}
        >
          <Icon name="clock" size={14} />
          {listening ? 'Detener' : 'Dictar'}
        </button>
        <textarea
          id={id}
          value={value}
          maxLength={maxLength ?? 2000}
          disabled={disabled}
          onChange={e => onValueChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="w-full border border-[#d4ddd4] bg-white px-3 py-2 text-xs text-[#293831] outline-none focus:border-[#176b5d] disabled:bg-[#f0f3ee]"
        />
      </div>
      {status && <p role="status" className="text-[11px] text-[#718078]">{status}</p>}
    </div>
  );
};

export default SpeechDictation;

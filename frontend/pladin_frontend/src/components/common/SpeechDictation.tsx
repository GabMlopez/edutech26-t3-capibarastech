import React, { useEffect, useRef, useState } from 'react';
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
  processLocally?: boolean;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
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
  const [language, setLanguage] = useState('es-EC');
  useEffect(
    () => () => {
      live.current?.abort();
    },
    []
  );

  const stop = () => {
    try {
      live.current?.abort();
    } catch {
      /* noop */
    }
    live.current = null;
    setListening(false);
  };

  const start = () => {
    if (listening) {
      stop();
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => Voice;
      webkitSpeechRecognition?: new () => Voice;
    };
    const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Recognition) {
      setStatus(STATUS_LABEL);
      return;
    }
    if (!window.isSecureContext) {
      setStatus('El micrófono requiere HTTPS o localhost. Puedes escribir la instrucción.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = language;
    recognition.continuous = false;
    recognition.interimResults = false;
    if ('processLocally' in recognition) recognition.processLocally = false;
    // SpeechRecognition implementations vary; some cannot install an offline language pack.
    recognition.onresult = e => {
      const transcript = Array.from(e.results, r => r[0]?.transcript ?? '')
        .filter(Boolean)
        .join(' ');
      if (transcript) {
        onTranscript?.(transcript);
        onValueChange((value ? `${value} ${transcript}` : transcript).slice(0, maxLength ?? 2000));
      }
    };
    recognition.onend = () => {
      setListening(false);
      live.current = null;
      setStatus(s =>
        s === 'Escuchando…' ? 'Dictado finalizado. Revisa el texto antes de continuar.' : s
      );
    };
    recognition.onerror = event => {
      const messages: Record<string, string> = {
        'not-allowed':
          'Permiso de micrófono denegado. Autorízalo en los permisos del sitio y vuelve a pulsar Dictar.',
        'service-not-allowed':
          'El navegador bloqueó el servicio de voz. Revisa sus permisos o usa otro navegador compatible.',
        'audio-capture': 'No se detectó un micrófono disponible. Revisa el dispositivo de entrada.',
        network:
          'El servicio de reconocimiento de voz no respondió. Revisa la conexión a Internet; puedes escribir la instrucción.',
        'no-speech': 'No se detectó voz. Acércate al micrófono y vuelve a intentarlo.',
        'language-not-supported':
          'Este servicio no admite la variante elegida. Selecciona Español (España) y vuelve a intentar.',
        aborted: 'Dictado detenido.',
      };
      setStatus(
        messages[event.error] ??
          `No se pudo dictar (${event.error || 'error desconocido'}). Puedes escribir manualmente.`
      );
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
      <label className="block text-xs">
        Idioma del dictado{' '}
        <select
          aria-label="Idioma del dictado"
          value={language}
          disabled={listening}
          onChange={e => setLanguage(e.target.value)}
          className="rounded border bg-white p-1"
        >
          <option value="es-EC">Español (Ecuador)</option>
          <option value="es-ES">Español (España)</option>
          <option value="es-MX">Español (México)</option>
        </select>
      </label>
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
      {status && (
        <p role="status" className="text-[11px] text-[#718078]">
          {status}
        </p>
      )}
    </div>
  );
};

export default SpeechDictation;

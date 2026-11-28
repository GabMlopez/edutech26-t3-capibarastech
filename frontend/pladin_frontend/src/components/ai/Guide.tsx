import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '@/services/api/client';
import { useSession } from '@/auth/session';
interface Voice {
  lang: string;
  processLocally: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  abort: () => void;
}
interface ChatReply {
  intencion: string;
  respuesta: string;
  sugerencias: string[];
  destino?: { url: string; label: string };
  actividades?: { titulo: string; fecha: string; hora_inicio?: string; estado: string }[];
  truncado?: boolean;
  resumen_ia?: string;
  modelo_ia?: string;
}
const allowedPaths = new Set([
  '/profesor/planificaciones',
  '/profesor/planificaciones/agenda',
  '/profesor/evidencias',
  '/profesor/gestion-academica',
  '/profesor/notificaciones',
  '/profesor/asistente',
]);
async function chat(
  mensaje: string,
  historial: { pregunta: string; respuesta: string }[]
): Promise<ChatReply> {
  const data = await api<ChatReply>('/api/v1/automatizacion/chatbot', {
    method: 'POST',
    body: JSON.stringify({ mensaje, historial }),
  });
  data.sugerencias ??= ['Ver agenda', '¿Dónde justifico un atraso?', '¿Cómo replanifico?'];
  return data;
}
interface LocalPhoto {
  id: string;
  activityId: string;
  label: string;
  note: string;
  image: string;
}
const photosKey = (id: string) => `pladin.evidencias.fotos.${id}`;
const readPhotos = (id: string): LocalPhoto[] =>
  JSON.parse(localStorage.getItem(photosKey(id)) ?? '[]');
function imageData(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });
}
export function Guide({ activities }: { activities?: { id: string; title: string }[] }) {
  const { user } = useSession();
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState<{ question: string; reply: ChatReply }[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([
    '¿Qué tengo en la agenda?',
    '¿Qué actividades tengo hoy?',
    '¿Cómo importo un Excel?',
    'Dame un tutorial',
  ]);
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const [status, setStatus] = useState('');
  const [listening, setListening] = useState(false);
  const live = useRef<Voice | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [activityId, setActivityId] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => () => live.current?.abort(), []);
  async function submit(question: string) {
    const q = question.trim();
    if (!q || chatBusy) return;
    setChatBusy(true);
    setChatError('');
    try {
      const reply = await chat(
        q,
        history
          .filter(({ reply }) => reply.intencion !== 'error' && reply.intencion !== 'invalida')
          .slice(-4)
          .map(({ question, reply }) => ({
            pregunta: question,
            respuesta: [reply.respuesta, reply.resumen_ia].filter(Boolean).join(' '),
          }))
      );
      setHistory(h => [...h.slice(-4), { question: q, reply }]);
      setSuggestions(reply.sugerencias);
      setMessage(m => (m.trim() === q ? '' : m));
    } catch {
      setChatError('No pude conectar con el asistente. Revisa la API e inicia sesión nuevamente.');
    } finally {
      setChatBusy(false);
    }
  }
  function voice() {
    const w = window as unknown as {
      SpeechRecognition?: new () => Voice;
      webkitSpeechRecognition?: new () => Voice;
    };
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!R) {
      setStatus('Dictado no disponible en este navegador; puedes escribir.');
      return;
    }
    if (listening) {
      live.current?.abort();
      return;
    }
    if (!window.isSecureContext) {
      setStatus('El micrófono requiere HTTPS o localhost.');
      return;
    }
    const r = new R();
    r.lang = 'es-ES';
    if ('processLocally' in r) r.processLocally = false;
    r.onresult = e => {
      const text = Array.from(e.results, x => x[0].transcript).join(' ');
      setMessage(m => `${m} ${text}`.trim());
    };
    r.onerror = e => {
      setStatus(
        e.error === 'not-allowed'
          ? 'Autoriza el micrófono en los permisos de este sitio.'
          : e.error === 'network'
            ? 'El servicio de voz no respondió. Revisa la conexión o escribe el mensaje.'
            : e.error === 'language-not-supported'
              ? 'El servicio no admite español. Prueba otro navegador o escribe el mensaje.'
              : `No se pudo dictar (${e.error}). Puedes escribir el mensaje.`
      );
      setListening(false);
    };
    r.onend = () => setListening(false);
    try {
      r.start();
      live.current = r;
      setListening(true);
      setStatus('Escuchando en español…');
    } catch {
      setStatus('No se pudo iniciar el dictado.');
    }
  }
  async function evidence(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const activity = activities?.find(a => a.id === activityId);
    if (!photo || !user || !activity || saving) return;
    const note = String(new FormData(form).get('note')).trim();
    if (!note) {
      setStatus('Describe lo que demuestra la imagen.');
      return;
    }
    setSaving(true);
    try {
      if (
        !['image/jpeg', 'image/png', 'image/webp'].includes(photo.type) ||
        photo.size > 1024 * 1024
      )
        throw Error('Usa una imagen JPEG, PNG o WebP de hasta 1 MB.');
      const image = await imageData(photo);
      const records = readPhotos(user.id);
      localStorage.setItem(
        photosKey(user.id),
        JSON.stringify([
          ...records,
          { id: crypto.randomUUID(), activityId, label: activity.title, note, image },
        ])
      );
      setPhoto(null);
      form.reset();
      setStatus('Foto guardada en Evidencias de este navegador. No ha sido analizada por IA.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'No se guardó la foto.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <section
      className="my-4 space-y-3 rounded border border-[#dce2da] bg-[#fbfcf9] p-4 text-sm"
      aria-label="Asistente de Pladin"
    >
      <h2 className="font-semibold">Asistente de Pladin</h2>
      <p>Consulta la agenda o encuentra funciones de Pladin.</p>
      <div aria-live="polite" className="space-y-2">
        {history.map(({ question, reply }, i) => (
          <div className="rounded border border-[#dce2da] bg-white p-2" key={i}>
            <p className="font-medium">{question}</p>
            <p className="whitespace-pre-line">{reply.respuesta}</p>
            {reply.resumen_ia && (
              <p className="my-1">
                <span className="font-medium">Resumen IA:</span> {reply.resumen_ia}
              </p>
            )}
            {reply.destino && allowedPaths.has(reply.destino.url) && (
              <Link
                className="text-[#176b5d] rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                to={reply.destino.url}
              >
                {reply.destino.label}
              </Link>
            )}
            {!!reply.actividades?.length && (
              <ul className="list-disc pl-5">
                {reply.actividades.map((a, j) => (
                  <li key={j}>
                    {a.fecha}
                    {a.hora_inicio ? ` · ${a.hora_inicio}` : ''} — {a.titulo} ({a.estado})
                  </li>
                ))}
              </ul>
            )}
            {reply.truncado && <p>Se muestran las primeras 20 actividades.</p>}
          </div>
        ))}
      </div>
      {!!suggestions.length && (
        <div className="flex flex-wrap gap-2" aria-label="Preguntas sugeridas">
          {suggestions.map(q => (
            <button
              key={q}
              type="button"
              disabled={chatBusy}
              className="rounded-full border border-[#a9c8ba] px-3 py-1 text-[#176b5d] disabled:opacity-60"
              onClick={() => void submit(q)}
            >
              {q}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex flex-wrap gap-2"
        onSubmit={e => {
          e.preventDefault();
          void submit(message);
        }}
      >
        <input
          aria-label="Mensaje para el asistente"
          placeholder="Pregúntame sobre Pladin"
          value={message}
          maxLength={600}
          className="grow rounded border bg-white p-2"
          onChange={e => setMessage(e.target.value)}
        />
        <button type="button" onClick={voice} className="rounded border px-3">
          {listening ? 'Detener micrófono' : 'Dictar con micrófono'}
        </button>
        <button
          disabled={chatBusy || !message.trim()}
          className="rounded bg-[#176b5d] px-3 py-2 text-white disabled:opacity-60"
        >
          {chatBusy ? 'Consultando…' : 'Enviar'}
        </button>
      </form>
      {chatError && <p role="alert">{chatError}</p>}
      {activities && (
        <form onSubmit={evidence} className="grid gap-2 border-t pt-3">
          <h3 className="font-semibold">Tomar foto o adjuntar evidencia</h3>
          <label>
            Actividad{' '}
            <select
              required
              value={activityId}
              className="ml-2 rounded border bg-white p-2"
              onChange={e => setActivityId(e.target.value)}
            >
              <option value="">Selecciona</option>
              {activities.map(a => (
                <option key={a.id} value={a.id}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Foto{' '}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              required
              onChange={e => setPhoto(e.target.files?.[0] ?? null)}
            />
          </label>
          <label>
            Descripción{' '}
            <input
              name="note"
              required
              maxLength={300}
              className="ml-2 rounded border bg-white p-2"
            />
          </label>
          <button
            disabled={saving}
            className="justify-self-start rounded bg-[#176b5d] px-3 py-2 text-white"
          >
            Guardar en Evidencias
          </button>
        </form>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
export function LocalEvidence() {
  const { user } = useSession();
  const [photos, setPhotos] = useState(() => (user ? readPhotos(user.id) : []));
  return (
    <section className="my-4 rounded border bg-[#fbfcf9] p-4">
      <h2 className="font-semibold">Fotos guardadas desde Actividades</h2>
      {!photos.length && <p className="text-sm">Todavía no hay fotos de evidencia local.</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {photos.map(p => (
          <li className="space-y-1 border p-3" key={p.id}>
            <img className="max-h-40" src={p.image} alt={p.note} />
            <p>{p.label}</p>
            <p className="text-sm">{p.note}</p>
            <button
              className="text-sm rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
              onClick={() => {
                if (!user || !window.confirm('¿Eliminar la foto de este navegador?')) return;
                const next = photos.filter(x => x.id !== p.id);
                localStorage.setItem(photosKey(user.id), JSON.stringify(next));
                setPhotos(next);
              }}
            >
              Eliminar foto
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

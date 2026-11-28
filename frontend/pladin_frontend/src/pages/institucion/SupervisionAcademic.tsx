import { useEffect, useState } from 'react';
import { api, apiBlob, apiError } from '@/services/api/client';
import { planningService } from '@/services/api/planning.service';
import { institutionAction, scopedData } from '@/auth/demo';
const field = 'mt-1 block w-full rounded border border-[#d4ddd4] bg-white p-2 text-sm';
const button = 'rounded bg-[#176b5d] px-3 py-2 text-sm text-white disabled:opacity-50';
interface Proposal {
  asignatura: string;
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
  temas: string[];
  fuente?: string;
}
interface Report {
  parcial: { nombre: string };
  avance: { total: number; completados: number };
  filtros: Record<string, string>;
  detalle: {
    temas: Array<{
      nombre: string;
      total_actividades: number;
      documentadas: number;
      actividades: Array<{ id: number; titulo: string; estado: string; detalle_inclusion: string }>;
    }>;
  };
  documentos: string[];
  campos_por_completar: string[];
  nota: string;
}
export function SupervisionAcademic() {
  const [data, setData] = useState(scopedData),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const [partials, setPartials] = useState<Array<{ id: string; name: string }>>([]),
    [partial, setPartial] = useState('');
  const subject = data.subjects[0]?.name ?? '';
  const [proposal, setProposal] = useState<Proposal>({
    asignatura: subject,
    nombre: '',
    fecha_inicio: '',
    fecha_fin: '',
    temas: [],
  });
  const [text, setText] = useState(''),
    [professor, setProfessor] = useState(''),
    [course, setCourse] = useState(''),
    [topic, setTopic] = useState('');
  const [topics, setTopics] = useState<Array<{ id: number; nombre: string }>>([]),
    [report, setReport] = useState<Report | null>(null);
  const [documentType, setDocumentType] = useState('PCA'),
    [fields, setFields] = useState<Record<string, string>>({});
  const [roomCourse, setRoomCourse] = useState('');
  useEffect(() => {
    void planningService
      .getPartials()
      .then(setPartials)
      .catch(e => setError(apiError(e)));
  }, []);
  useEffect(() => {
    setReport(null);
    setTopic('');
    setTopics([]);
    if (partial)
      void planningService
        .getTemas(partial, subject)
        .then(setTopics)
        .catch(e => setError(apiError(e)));
  }, [partial, subject]);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  }
  const filters = () =>
    new URLSearchParams({
      asignatura: subject,
      ...(professor ? { profesor_id: professor } : {}),
      ...(course ? { curso_id: course } : {}),
      ...(topic ? { tema: topic } : {}),
    }).toString();
  function download() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
      url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reporte-curricular.json';
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="space-y-5 rounded border border-[#dce2da] bg-[#fbfcf9] p-5">
      <h2 className="text-lg font-semibold">Planificación y control del sílabo · {subject}</h2>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-[#176b5d]">
          {notice}
        </p>
      )}
      <details open>
        <summary className="font-semibold">Cargar planificación y revisar propuesta</summary>
        <p className="my-2 text-sm">
          Carga un documento o pega su contenido. Revisa parcial, fechas y temas antes de confirmar.
          La vista previa no guarda cambios.
        </p>
        <label className="block text-sm">
          Documento (.docx, .xlsx, .txt)
          <input
            type="file"
            accept=".docx,.xlsx,.txt"
            disabled={busy}
            className={field}
            onChange={e => {
              const file = e.target.files?.[0];
              if (!file) return;
              void action(async () => {
                const form = new FormData();
                form.append('file', file);
                form.append('asignatura', subject);
                setProposal(
                  await api<Proposal>('/api/v1/academico/silabo/documento', {
                    method: 'POST',
                    body: form,
                  })
                );
              });
            }}
          />
        </label>
        <textarea
          aria-label="Contenido de planificación"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={
            'Parcial 1\nInicio: 2026-01-01\nFin: 2026-04-30\nTema: Cinemática\nTema: Dinámica'
          }
          className={field}
          rows={5}
        />
        <button
          type="button"
          disabled={busy || text.length < 10}
          className={button + ' mt-2'}
          onClick={() =>
            void action(async () =>
              setProposal(
                await api<Proposal>('/api/v1/academico/silabo/vista-previa', {
                  method: 'POST',
                  body: JSON.stringify({ texto: text, asignatura: subject }),
                })
              )
            )
          }
        >
          Preparar propuesta
        </button>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-2"
          onSubmit={e => {
            e.preventDefault();
            void action(async () => {
              await api('/api/v1/academico/silabo/confirmar', {
                method: 'POST',
                body: JSON.stringify({ ...proposal, asignatura: subject, confirmar: true }),
              });
              setPartials(await planningService.getPartials());
              if (partial) setTopics(await planningService.getTemas(partial, subject));
              setNotice('Planificación y temas guardados en la base de datos.');
            });
          }}
        >
          <label>
            Nombre del parcial
            <input
              required
              maxLength={200}
              value={proposal.nombre}
              onChange={e => setProposal({ ...proposal, nombre: e.target.value })}
              className={field}
            />
          </label>
          <p className="text-sm">
            {proposal.fuente ?? 'Puedes completar la propuesta manualmente.'}
          </p>
          <label>
            Fecha inicio
            <input
              type="date"
              required
              value={proposal.fecha_inicio}
              onChange={e => setProposal({ ...proposal, fecha_inicio: e.target.value })}
              className={field}
            />
          </label>
          <label>
            Fecha fin
            <input
              type="date"
              required
              min={proposal.fecha_inicio}
              value={proposal.fecha_fin}
              onChange={e => setProposal({ ...proposal, fecha_fin: e.target.value })}
              className={field}
            />
          </label>
          <label className="sm:col-span-2">
            Temas (uno por línea)
            <textarea
              required
              rows={5}
              value={proposal.temas.join('\n')}
              onChange={e => setProposal({ ...proposal, temas: e.target.value.split('\n') })}
              className={field}
            />
          </label>
          <button disabled={busy} className={button}>
            Confirmar y guardar planificación
          </button>
        </form>
      </details>
      <details>
        <summary className="font-semibold">Aulas y horarios por curso</summary>
        <form
          className="my-3 flex flex-wrap items-end gap-2"
          onSubmit={e => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void action(async () => {
              await institutionAction('room', {
                classId: form.get('class'),
                name: form.get('name'),
              });
              setData(scopedData());
              setNotice('Aula registrada.');
            });
          }}
        >
          <label>
            Curso
            <select name="class" required className={field}>
              {data.classes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Aula
            <input name="name" required className={field} />
          </label>
          <button disabled={busy} className={button}>
            Registrar aula
          </button>
        </form>
        <form
          className="grid gap-3 sm:grid-cols-3"
          onSubmit={e => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void action(async () => {
              await institutionAction('schedule', {
                classId: roomCourse,
                subjectId: data.subjects[0]?.id,
                day: Number(f.get('day')),
                start: f.get('start'),
                end: f.get('end'),
                roomId: f.get('room'),
              });
              setData(scopedData());
              setNotice('Horario guardado.');
            });
          }}
        >
          <label>
            Curso
            <select
              required
              value={roomCourse}
              onChange={e => setRoomCourse(e.target.value)}
              className={field}
            >
              <option value="">Selecciona</option>
              {data.classes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Día
            <select name="day" className={field}>
              {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(
                (d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                )
              )}
            </select>
          </label>
          <label>
            Aula
            <select name="room" required className={field}>
              <option value="">Selecciona</option>
              {data.rooms
                .filter(r => r.classId === roomCourse)
                .map(r => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Inicio
            <input name="start" type="time" required className={field} />
          </label>
          <label>
            Fin
            <input name="end" type="time" required className={field} />
          </label>
          <button disabled={busy} className={button}>
            Guardar horario
          </button>
        </form>
      </details>
      <section className="border-t pt-4">
        <h3 className="font-semibold">Reportes curriculares</h3>
        <div className="my-3 grid gap-3 sm:grid-cols-4">
          <label>
            Parcial
            <select value={partial} onChange={e => setPartial(e.target.value)} className={field}>
              <option value="">Selecciona</option>
              {partials.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Profesor
            <select
              value={professor}
              onChange={e => {
                setProfessor(e.target.value);
                setReport(null);
              }}
              className={field}
            >
              <option value="">Todos</option>
              {data.accounts
                .filter(a => data.assignments.some(x => x.professorId === a.id))
                .map(a => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Curso
            <select
              value={course}
              onChange={e => {
                setCourse(e.target.value);
                setReport(null);
              }}
              className={field}
            >
              <option value="">Todos</option>
              {data.classes
                .filter(c =>
                  data.assignments.some(
                    a => a.classId === c.id && (!professor || a.professorId === professor)
                  )
                )
                .map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Tema
            <select
              value={topic}
              onChange={e => {
                setTopic(e.target.value);
                setReport(null);
              }}
              className={field}
            >
              <option value="">Todos</option>
              {topics.map(t => (
                <option key={t.id} value={t.nombre}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          disabled={busy || !partial}
          className={button}
          onClick={() =>
            void action(async () =>
              setReport(await api<Report>(`/api/v1/academico/reporte/${partial}?${filters()}`))
            )
          }
        >
          Generar reporte
        </button>
        {report && (
          <article className="mt-4 space-y-3">
            <h4 className="text-lg font-semibold">
              {report.parcial.nombre} · {report.avance.completados}/{report.avance.total} temas
              completados
            </h4>
            <p className="text-sm">{report.nota}</p>
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th>Tema</th>
                  <th>Actividades</th>
                  <th>Con evidencia</th>
                </tr>
              </thead>
              <tbody>
                {report.detalle.temas.map((t, i) => (
                  <tr key={i}>
                    <td>{t.nombre}</td>
                    <td>{t.total_actividades}</td>
                    <td>{t.documentadas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-sm">Documentos de apoyo: {report.documentos.join(', ')}.</p>
            <p className="text-sm">
              Completar y revisar: {report.campos_por_completar.join(', ')}.
            </p>
            <details>
              <summary>Preparar documento curricular</summary>
              <label>
                Tipo de documento
                <select
                  value={documentType}
                  onChange={e => setDocumentType(e.target.value)}
                  className={field}
                >
                  {report.documentos.map(d => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              {report.campos_por_completar.map(label => (
                <label key={label} className="mt-2 block text-sm">
                  {label}
                  <textarea
                    rows={2}
                    maxLength={5000}
                    value={fields[label] ?? ''}
                    onChange={e => setFields({ ...fields, [label]: e.target.value })}
                    className={field}
                  />
                </label>
              ))}
              <button
                disabled={busy}
                className={button + ' mt-3'}
                onClick={() =>
                  void action(async () => {
                    const blob = await apiBlob(
                      `/api/v1/academico/reporte/${partial}/documento?${filters()}`,
                      {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ tipo: documentType, campos: fields }),
                      }
                    );
                    const url = URL.createObjectURL(blob),
                      a = document.createElement('a');
                    a.href = url;
                    a.download = documentType + '.docx';
                    a.click();
                    URL.revokeObjectURL(url);
                  })
                }
              >
                Descargar documento Word
              </button>
            </details>
            <button className={button} onClick={download}>
              Descargar datos del reporte
            </button>
            <button className={button + ' ml-2'} onClick={() => window.print()}>
              Imprimir / guardar PDF
            </button>
          </article>
        )}
      </section>
    </section>
  );
}

import { useState, type FormEvent } from 'react';
import pladinTexto from '@/assets/plandi_texto.png';
import { Link } from 'react-router-dom';
import { useSession } from '@/auth/session';
import {
  addCatalog,
  assign,
  deleteAccount,
  importCatalog,
  roleLabels,
  saveAccount,
  saveTemplate,
  scopedData,
  unassign,
  type Account,
} from '@/auth/demo';
import { planningService } from '@/services/api/planning.service';
import { SupervisionAcademic } from './SupervisionAcademic';
const box = 'rounded border border-[#dce2da] bg-[#fbfcf9] p-5';
const field = 'block mt-1 w-full rounded border bg-white p-2 text-sm';
const button = 'rounded bg-[#176b5d] px-3 py-2 text-sm text-white disabled:opacity-50';
const str = (form: FormData, key: string) => String(form.get(key) ?? '');
export function InstitutionPanel() {
  const { user, logout } = useSession();
  const [data, setData] = useState(scopedData);
  const [editing, setEditing] = useState<Account | null>(null);
  const [role, setRole] = useState<'profesor' | 'supervisor'>('profesor');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [state, setState] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [partials, setPartials] = useState<{ id: string; name: string }[]>([]);
  const [contacts, setContacts] = useState<
    { parcial_id: number; rol: 'docente' | 'supervisor'; telefono: string; consentimiento: true }[]
  >([]);
  const admin = user?.role === 'administrador';
  const scope = data.subjects[0];
  async function action(fn: () => void | Promise<void>, message: string) {
    setError('');
    setNotice('');
    try {
      await fn();
      setData(scopedData());
      setNotice(message);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      d = new FormData(form);
    setBusy(true);
    try {
      if (
        await action(
          () =>
            saveAccount({
              id: editing?.id,
              name: str(d, 'name'),
              email: str(d, 'email'),
              role,
              subjectId: str(d, 'subject'),
              active: d.has('active'),
              password: str(d, 'password'),
              phone: str(d, 'phone'),
              whatsapp: d.has('whatsapp'),
            }),
          'Cuenta guardada en la base de datos.'
        )
      ) {
        setEditing(null);
        setRole('profesor');
        form.reset();
      }
    } finally {
      setBusy(false);
    }
  }
  function edit(a: Account) {
    if (a.role === 'administrador') return;
    setEditing(a);
    setRole(a.role);
  }
  return (
    <div className="min-h-screen bg-[#f4f5f1] text-[#202b28]">
      <header className="border-b bg-[#fbfcf9] px-5 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4">
          <img
            src={pladinTexto}
            alt="Pladin · Gestión académica"
            className="h-auto w-[110px] max-w-full object-contain"
          />
          <span className="grow text-sm">
            {user?.name} · {user && roleLabels[user.role]}
          </span>
          <Link
            to="/perfil"
            className="text-sm rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
          >
            Mi perfil
          </Link>
          <button
            onClick={logout}
            className="text-sm rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
          >
            Cerrar sesión
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 p-5">
        <div>
          <h1 className="text-2xl font-semibold">
            {admin
              ? 'Administración institucional'
              : `Supervisión · ${scope?.name ?? 'Sin asignatura'}`}
          </h1>
          <p className="mt-1 text-sm text-[#59665e]">
            Usuarios y asignaciones persistentes de la institución.
          </p>
        </div>
        <details className={box}>
          <summary className="font-semibold">
            Tutorial de {admin ? 'administración' : 'supervisión'}
          </summary>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
            {(admin
              ? [
                  'Crea las asignaturas y los cursos.',
                  'Crea las cuentas docentes o de supervisión y asigna una sola materia al supervisor.',
                  'Entrega la clave provisional de forma privada.',
                ]
              : [
                  'Revisa la asignatura asignada.',
                  'Selecciona el docente y el curso.',
                  'Verifica la lista de asignaciones de tu área.',
                ]
            ).map(x => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </details>
        {notice && (
          <p role="status" className="text-sm text-[#176b5d]">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {admin && (
          <>
            <section className={box} id="usuarios">
              <h2 className="mb-3 text-lg font-semibold">Gestión de usuarios</h2>
              <div className="grid gap-5 lg:grid-cols-2">
                <form
                  key={editing?.id ?? 'new'}
                  className="grid gap-3 sm:grid-cols-2"
                  onSubmit={submit}
                >
                  <label className="text-sm">
                    Nombres y apellidos
                    <input
                      name="name"
                      defaultValue={editing?.name}
                      className={field}
                      required
                      maxLength={120}
                    />
                  </label>
                  <label className="text-sm">
                    Correo institucional
                    <input
                      name="email"
                      type="email"
                      defaultValue={editing?.email}
                      className={field}
                      required
                    />
                  </label>
                  <label className="text-sm">
                    Rol
                    <select
                      value={role}
                      disabled={!!editing}
                      onChange={e => setRole(e.target.value as typeof role)}
                      className={field}
                    >
                      <option value="profesor">Profesor</option>
                      <option value="supervisor">Supervisor</option>
                    </select>
                  </label>
                  {role === 'supervisor' && (
                    <label className="text-sm">
                      Asignatura única
                      <select
                        name="subject"
                        required
                        defaultValue={editing?.subjectId ?? ''}
                        className={field}
                      >
                        <option value="">Selecciona</option>
                        {data.subjects.map(s => (
                          <option value={s.id} key={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="text-sm">
                    Contraseña provisional
                    <input
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      required={!editing}
                      minLength={10}
                      maxLength={128}
                      className={field}
                    />
                  </label>
                  <label className="text-sm">
                    Número de WhatsApp
                    <input
                      name="phone"
                      type="tel"
                      defaultValue={editing?.phone}
                      placeholder="+593…"
                      pattern="[+][1-9][0-9]{7,14}"
                      className={field}
                    />
                  </label>
                  <label className="text-sm">
                    <input name="whatsapp" type="checkbox" defaultChecked={editing?.whatsapp} />{' '}
                    Tiene consentimiento para avisos
                  </label>
                  <label className="text-sm">
                    <input name="active" type="checkbox" defaultChecked={editing?.active ?? true} />{' '}
                    Cuenta activa
                  </label>
                  <div className="flex gap-3">
                    <button disabled={busy} className={button}>
                      {editing ? 'Guardar cuenta' : 'Crear cuenta'}
                    </button>
                    {editing && (
                      <button
                        type="button"
                        className="text-sm rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                        onClick={() => {
                          setEditing(null);
                          setRole('profesor');
                        }}
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </form>
                <div>
                  <div className="mb-3 flex flex-wrap gap-2">
                    <input
                      aria-label="Buscar por nombre o correo"
                      placeholder="Nombre o correo"
                      className="rounded border p-2 text-sm"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                    />
                    <select
                      aria-label="Filtrar por rol"
                      value={filter}
                      onChange={e => setFilter(e.target.value)}
                    >
                      <option value="">Todos los roles</option>
                      <option value="profesor">Profesor</option>
                      <option value="supervisor">Supervisor</option>
                      <option value="administrador">Administrador</option>
                    </select>
                    <select
                      aria-label="Filtrar por estado"
                      value={state}
                      onChange={e => setState(e.target.value)}
                    >
                      <option value="">Todos los estados</option>
                      <option value="activo">Activas</option>
                      <option value="inactivo">Inactivas</option>
                    </select>
                  </div>
                  <ul className="divide-y">
                    {data.accounts
                      .filter(
                        a =>
                          (!filter || a.role === filter) &&
                          (!state || a.active === (state === 'activo')) &&
                          `${a.name} ${a.email}`.toLowerCase().includes(search.trim().toLowerCase())
                      )
                      .map(a => (
                        <li key={a.id} className="py-2 text-sm">
                          <strong>{a.name}</strong> · {a.email}
                          <p>
                            {roleLabels[a.role]} · {a.active ? 'Activa' : 'Inactiva'}
                            {a.provisional ? ' · Cambio pendiente' : ''}
                            {a.whatsapp ? ' · WhatsApp autorizado' : ''}
                          </p>
                          {a.role !== 'administrador' && (
                            <div className="mt-1 flex gap-3">
                              <button
                                className="rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                                onClick={() => edit(a)}
                              >
                                Editar
                              </button>
                              <button
                                className="rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                                onClick={() => {
                                  if (window.confirm(`¿Eliminar la cuenta de ${a.name}?`))
                                    void action(() => deleteAccount(a.id), 'Cuenta eliminada.');
                                }}
                              >
                                Eliminar
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            </section>
            <section className={box}>
              <h2 className="text-lg font-semibold">Catálogo institucional</h2>
              <div className="my-3 grid gap-4 sm:grid-cols-2">
                {(['subjects', 'classes'] as const).map(k => (
                  <form
                    key={k}
                    onSubmit={e => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      void action(
                        () => addCatalog(k, str(new FormData(form), 'name')),
                        'Catálogo actualizado.'
                      ).then(ok => {
                        if (ok) form.reset();
                      });
                    }}
                  >
                    <label>
                      {k === 'subjects' ? 'Nueva asignatura' : 'Curso y paralelo'}
                      <input name="name" required maxLength={120} className={field} />
                    </label>
                    <button className={button + ' mt-2'}>Agregar</button>
                    <ul className="mt-2 list-disc pl-5 text-sm">
                      {data[k].map(s => (
                        <li key={s.id}>{s.name}</li>
                      ))}
                    </ul>
                  </form>
                ))}
              </div>
              <label className="block text-sm">
                Importar catálogo (.json: subjects y classes como listas de nombres)
                <input
                  type="file"
                  accept=".json,application/json"
                  className={field}
                  onChange={async e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    await action(async () => {
                      if (file.size > 100_000) throw Error('Archivo demasiado grande.');
                      const x = JSON.parse(await file.text());
                      if (
                        !Array.isArray(x.subjects) ||
                        !Array.isArray(x.classes) ||
                        [...x.subjects, ...x.classes].some(v => typeof v !== 'string')
                      )
                        throw Error('Formato inválido: usa listas subjects y classes.');
                      await importCatalog(x.subjects, x.classes);
                    }, 'Catálogo importado.');
                  }}
                />
              </label>
              <label className="mt-3 block text-sm">
                Plantilla de reportes (referencia local, aún no se analiza)
                <input
                  type="file"
                  accept=".docx,.xlsx"
                  className={field}
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file)
                      void action(
                        () => saveTemplate(file.name),
                        'Referencia de plantilla actualizada.'
                      );
                  }}
                />
              </label>
              {data.template && <p className="text-xs">Plantilla seleccionada: {data.template}</p>}
            </section>
            <section className={box}>
              <h2 className="text-lg font-semibold">Contactos para avisos por WhatsApp</h2>
              <p className="my-2 text-sm">
                Solo aparecen cuentas activas con número y consentimiento. Asocia cada cuenta al
                parcial que debe recibir avisos. Esto prepara la configuración; no envía mensajes.
              </p>
              <button
                className={button}
                onClick={() =>
                  void action(
                    async () => setPartials(await planningService.getPartials()),
                    'Parciales cargados desde FastAPI.'
                  )
                }
              >
                Cargar parciales
              </button>
              <form
                className="mt-3 flex flex-wrap items-end gap-2"
                onSubmit={e => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget),
                    u = data.accounts.find(
                      a =>
                        a.id === str(d, 'account') &&
                        a.active &&
                        a.whatsapp &&
                        a.phone &&
                        a.role !== 'administrador'
                    );
                  const id = str(d, 'partial');
                  if (!u?.phone || !partials.some(p => p.id === id)) return;
                  const row = {
                    parcial_id: Number(id),
                    rol: (u.role === 'supervisor' ? 'supervisor' : 'docente') as
                      | 'supervisor'
                      | 'docente',
                    telefono: u.phone,
                    consentimiento: true as const,
                  };
                  setContacts(prev => [
                    ...prev.filter(
                      x =>
                        !(
                          x.parcial_id === row.parcial_id &&
                          x.rol === row.rol &&
                          x.telefono === row.telefono
                        )
                    ),
                    row,
                  ]);
                }}
              >
                <label>
                  Contacto
                  <select className={field} name="account" required>
                    <option value="">Selecciona</option>
                    {data.accounts
                      .filter(a => a.active && a.whatsapp && a.phone && a.role !== 'administrador')
                      .map(a => (
                        <option key={a.id} value={a.id}>
                          {a.name} · {roleLabels[a.role]}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Parcial
                  <select className={field} name="partial" required>
                    <option value="">Selecciona</option>
                    {partials.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className={button}>Preparar destinatario</button>
              </form>
              {contacts.length > 0 && (
                <details className="mt-3 text-sm">
                  <summary>Configuración privada para PLADIN_WHATSAPP_CONTACTS</summary>
                  <pre className="overflow-auto p-2">
                    {JSON.stringify(
                      contacts.filter(x =>
                        data.accounts.some(
                          a =>
                            a.active &&
                            a.whatsapp &&
                            a.phone === x.telefono &&
                            x.rol === (a.role === 'supervisor' ? 'supervisor' : 'docente')
                        )
                      ),
                      null,
                      2
                    )}
                  </pre>
                  <button
                    className="rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                    onClick={() => setContacts([])}
                  >
                    Limpiar lista preparada
                  </button>
                </details>
              )}
            </section>
          </>
        )}
        <section className={box}>
          <h2 className="mb-3 text-lg font-semibold">Asignar profesor a una clase</h2>
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={e => {
              e.preventDefault();
              const form = e.currentTarget,
                d = new FormData(form);
              void action(
                () =>
                  assign(
                    str(d, 'prof'),
                    admin ? str(d, 'subject') : (user?.subjectId ?? ''),
                    str(d, 'class')
                  ),
                'Asignación guardada.'
              ).then(ok => {
                if (ok) form.reset();
              });
            }}
          >
            <label className="text-sm">
              Profesor
              <select required name="prof" className={field}>
                <option value="">Selecciona</option>
                {data.accounts
                  .filter(a => a.active && a.role === 'profesor')
                  .map(a => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </label>
            {admin ? (
              <label className="text-sm">
                Asignatura
                <select required name="subject" className={field}>
                  <option value="">Selecciona</option>
                  {data.subjects.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-sm">Asignatura: {scope?.name ?? 'No asignada'}</p>
            )}
            <label className="text-sm">
              Curso y paralelo
              <select required name="class" className={field}>
                <option value="">Selecciona</option>
                {data.classes.map(c => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <button className={button}>Asignar docente</button>
            </div>
          </form>
          <ul className="mt-4 divide-y">
            {data.assignments.map(a => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <span>
                  {data.accounts.find(p => p.id === a.professorId)?.name ?? 'Cuenta inactiva'} ·{' '}
                  {data.subjects.find(s => s.id === a.subjectId)?.name} ·{' '}
                  {data.classes.find(c => c.id === a.classId)?.name}
                </span>
                <button
                  className="rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
                  onClick={() => {
                    if (window.confirm('¿Quitar esta asignación?'))
                      void action(() => unassign(a.id), 'Asignación eliminada.');
                  }}
                >
                  Quitar
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[#59665e]">
            Las asignaciones controlan el acceso a materias y cursos.
          </p>
        </section>
        {!admin && <SupervisionAcademic />}
      </main>
    </div>
  );
}

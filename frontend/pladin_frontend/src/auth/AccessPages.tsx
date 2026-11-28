import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import pladinTexto from '@/assets/plandi_texto.png';
import { Link, Navigate, Outlet, useNavigate } from 'react-router-dom';
import type { UserRole } from '@/types/user';
import { authService, dashboards, demoEmails, demoPassword, roleLabels } from './demo';
import { useSession } from './session';
const field = 'mt-1 block w-full rounded border border-[#d4ddd4] bg-white p-2.5 text-sm';
const primary = 'rounded bg-[#176b5d] px-4 py-2.5 font-semibold text-white disabled:opacity-50';
function Frame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f4f5f1] px-5 py-12 text-[#202b28]">
      <section className="mx-auto max-w-md border border-[#dce2da] bg-[#fbfcf9] p-8">
        <div className="mb-5">
          <img
            src={pladinTexto}
            alt="Pladin · Gestión académica"
            className="h-auto w-[130px] max-w-full object-contain"
          />
        </div>
        <h1 className="text-xl font-semibold">{title}</h1>
        {children}
      </section>
    </main>
  );
}
export function Entrance() {
  const { user } = useSession();
  return (
    <Navigate
      replace
      to={user ? (user.provisional ? '/cambiar-clave' : dashboards[user.role]) : '/login'}
    />
  );
}
export function Protected({ role }: { role: UserRole }) {
  const { user } = useSession();
  if (!user || user.provisional || user.role !== role) return <Entrance />;
  return <Outlet />;
}
export function Login() {
  const { user, refresh } = useSession();
  const nav = useNavigate();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Entrance />;
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const fields = new FormData(e.currentTarget);
    try {
      const a = await authService.login(
        String(fields.get('email')),
        String(fields.get('password'))
      );
      refresh();
      nav(a.provisional ? '/cambiar-clave' : dashboards[a.role], { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Frame title="Iniciar sesión">
      <p className="my-3 text-sm text-[#576660]">
        Planificación académica para escuelas y colegios. Organiza tus clases, actividades y
        cronogramas.
      </p>
      <form onSubmit={login} className="space-y-4">
        <label className="block text-sm">
          Correo electrónico
          <input name="email" type="email" autoComplete="username" required className={field} />
        </label>
        <label className="block text-sm">
          Contraseña
          <input
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            required
            maxLength={128}
            className={field}
          />
        </label>
        <button
          type="button"
          className="inline-flex rounded border border-[#cbd4cc] bg-[#edf3ee] p-2 text-[#176b5d]"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          onClick={() => setVisible(v => !v)}
        >
          {visible ? <Eye size={20} /> : <EyeOff size={20} />}
        </button>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button disabled={busy} className={primary + ' block w-full'}>
          Iniciar sesión
        </button>
      </form>
      <Link
        to="/recuperar-clave"
        className="mt-4 block text-sm text-[#176b5d] rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
      >
        ¿Olvidaste tu contraseña?
      </Link>
      <details className="mt-6 border-t pt-3 text-xs">
        <summary>Cuentas de demostración</summary>
        <p className="my-2">
          Solo para la simulación local. Clave inicial: <code>{demoPassword}</code>
        </p>
        <ul>
          {Object.entries(demoEmails).map(([role, email]) => (
            <li key={role}>
              {roleLabels[role as UserRole]}: {email}
            </li>
          ))}
        </ul>
        <p className="mt-2">Las cuentas y contraseñas se guardan en el servidor.</p>
      </details>
    </Frame>
  );
}
export function Recover() {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  return (
    <Frame title="Recuperar contraseña">
      <form
        className="mt-4 space-y-4"
        onSubmit={async e => {
          e.preventDefault();
          setStatus('');
          setError('');
          try {
            await authService.recover(String(new FormData(e.currentTarget).get('email')));
            setStatus('Simulación: solicitud registrada. No se envió ningún correo.');
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <label className="block text-sm">
          Correo institucional
          <input className={field} type="email" name="email" required />
        </label>
        <button className={primary}>Solicitar recuperación</button>
      </form>
      {status && (
        <p role="status" className="mt-3 text-sm">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      <Link
        to="/login"
        className="mt-5 block text-sm rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
      >
        Volver al inicio de sesión
      </Link>
    </Frame>
  );
}
export function Password() {
  const { user, refresh, logout } = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();
  if (!user) return <Entrance />;
  if (!user.provisional) return <Entrance />;
  return (
    <Frame title="Cambia tu contraseña provisional">
      <form
        className="mt-4 space-y-4"
        onSubmit={async e => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          setError('');
          if (f.get('password') !== f.get('confirm'))
            return setError('Las contraseñas no coinciden.');
          setBusy(true);
          try {
            const a = await authService.changePassword(String(f.get('password')));
            refresh();
            nav(dashboards[a.role], { replace: true });
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="block text-sm">
          Nueva contraseña
          <input
            type="password"
            autoComplete="new-password"
            name="password"
            minLength={10}
            maxLength={128}
            required
            className={field}
          />
        </label>
        <label className="block text-sm">
          Confirma la contraseña
          <input
            type="password"
            autoComplete="new-password"
            name="confirm"
            minLength={10}
            maxLength={128}
            required
            className={field}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button disabled={busy} className={primary}>
          Guardar y continuar
        </button>
      </form>
      <button
        className="mt-4 text-sm rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
        onClick={logout}
      >
        Cerrar sesión
      </button>
    </Frame>
  );
}
export function Profile() {
  const { user, logout } = useSession();
  if (!user || user.provisional) return <Entrance />;
  return (
    <Frame title="Mi perfil">
      <dl className="my-4 space-y-2 text-sm">
        <dt className="font-semibold">Nombre y rol</dt>
        <dd>
          {user.name} · {roleLabels[user.role]}
        </dd>
        <dt className="font-semibold">Correo</dt>
        <dd>{user.email}</dd>
      </dl>
      <Link
        className="mr-4 rounded border border-[#cbd4cc] bg-[#edf3ee] px-3 py-1.5 text-[#176b5d]"
        to={dashboards[user.role]}
      >
        Volver al panel
      </Link>
      <button className={primary} onClick={logout}>
        Cerrar sesión
      </button>
    </Frame>
  );
}

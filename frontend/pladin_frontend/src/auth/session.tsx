import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { authService, current, refreshInstitution, type Account } from './demo';
interface Session {
  user: Account | null;
  refresh: () => void;
  logout: () => void;
}
const Context = createContext<Session | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState(current);
  useEffect(() => {
    const sync = () => setUser(current());
    window.addEventListener('storage', sync);
    window.addEventListener('pladin-session', sync);
    if (current()) void refreshInstitution().catch(() => authService.logout());
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pladin-session', sync);
    };
  }, []);
  return (
    <Context.Provider
      value={{
        user,
        refresh: () => setUser(current()),
        logout: () => {
          authService.logout();
          setUser(null);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
// eslint-disable-next-line react-refresh/only-export-components
export function useSession() {
  const value = useContext(Context);
  if (!value) throw Error('Sesión no disponible');
  return value;
}

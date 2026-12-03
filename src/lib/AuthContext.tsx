import { createContext, useContext, useState, type ReactNode } from 'react';
import { loadSession, saveSession, type AuthSession } from './store';

interface AuthContextValue {
  session: AuthSession | null;
  setSession: (next: AuthSession | null) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  setSession: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<AuthSession | null>(() => loadSession());

  const setSession = (next: AuthSession | null) => {
    saveSession(next);
    setSessionState(next);
  };

  const logout = () => {
    saveSession(null);
    setSessionState(null);
  };

  return (
    <AuthContext.Provider value={{ session, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

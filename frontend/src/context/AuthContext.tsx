import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User } from '../lib/types';
import * as endpoints from '../api/endpoints';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string, phone?: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const cached = localStorage.getItem('rt_user');
    return cached ? JSON.parse(cached) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('rt_token');
    if (!token) {
      setLoading(false);
      return;
    }
    endpoints
      .fetchMe()
      .then((u) => {
        setUser(u);
        localStorage.setItem('rt_user', JSON.stringify(u));
      })
      .catch(() => {
        localStorage.removeItem('rt_token');
        localStorage.removeItem('rt_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const { token, user } = await endpoints.login(email, password);
    localStorage.setItem('rt_token', token);
    localStorage.setItem('rt_user', JSON.stringify(user));
    setUser(user);
  }

  async function register(fullName: string, email: string, password: string, phone?: string) {
    const { token, user } = await endpoints.register(fullName, email, password, phone);
    localStorage.setItem('rt_token', token);
    localStorage.setItem('rt_user', JSON.stringify(user));
    setUser(user);
  }

  function logout() {
    localStorage.removeItem('rt_token');
    localStorage.removeItem('rt_user');
    setUser(null);
  }

  async function refreshUser() {
    const u = await endpoints.fetchMe();
    setUser(u);
    localStorage.setItem('rt_user', JSON.stringify(u));
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

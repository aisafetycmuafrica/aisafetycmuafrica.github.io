// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { createContext, useContext } from 'react';
import type { User } from './schemas';

export type AuthState =
  | { status: 'loading'; token: string }
  | { status: 'authenticated'; token: string; user: User }
  | { status: 'anonymous'; message?: string }
  | { status: 'error'; token: string; message: string };

export interface AuthContextValue {
  session: AuthState;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  retry: () => void;
  request: (path: string, init?: RequestInit) => Promise<unknown>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

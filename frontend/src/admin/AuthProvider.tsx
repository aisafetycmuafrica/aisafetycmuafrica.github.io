// Author: Ramsey Njema <rnjema@andrew.cmu.edu>
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { apiRequest, onUnauthorized } from '../api/client';
import { AuthContext, type AuthState } from './authContext';
import { errorMessage } from './errorMessage';
import { loginSchema, userSchema } from './schemas';

const STORAGE_KEY = 'asica:access-token';

const currentUserKey = (token: string | null, sessionId: string) =>
  ['auth', 'me', token, sessionId] as const;

function readStoredToken(): { token: string | null; message?: string } {
  try {
    return { token: sessionStorage.getItem(STORAGE_KEY) };
  } catch {
    return { token: null, message: 'Session storage is unavailable.' };
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [storedSession, setStoredSession] = useState(readStoredToken);
  const { token } = storedSession;
  const sessionId = useId();
  const tokenRef = useRef(token);
  const queryClient = useQueryClient();

  const currentUser = useQuery({
    queryKey: currentUserKey(token, sessionId),
    queryFn: async ({ signal }) =>
      userSchema.parse(
        await apiRequest('/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        }),
      ),
    enabled: token !== null,
    staleTime: Infinity,
    gcTime: 0,
  });

  let session: AuthState;
  if (token === null) {
    session = { status: 'anonymous', message: storedSession.message };
  } else if (currentUser.data) {
    session = { status: 'authenticated', token, user: currentUser.data };
  } else if (currentUser.isError) {
    const message = errorMessage(currentUser.error, 'Unable to restore session.');
    session = { status: 'error', token, message };
  } else {
    session = { status: 'loading', token };
  }

  const logout = useCallback(() => {
    tokenRef.current = null;
    queryClient.clear();
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      setStoredSession({ token: null });
    } catch {
      setStoredSession({ token: null, message: 'Could not clear the stored session.' });
    }
  }, [queryClient]);

  useEffect(
    () =>
      onUnauthorized((rejectedToken) => {
        if (tokenRef.current === rejectedToken) logout();
      }),
    [logout],
  );

  const login = async (email: string, password: string) => {
    const result = loginSchema.parse(
      await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    );
    try {
      sessionStorage.setItem(STORAGE_KEY, result.access_token);
    } catch {
      throw new Error('Session storage is unavailable. Sign-in could not be completed.');
    }
    queryClient.clear();
    queryClient.setQueryData(currentUserKey(result.access_token, sessionId), result.user);
    tokenRef.current = result.access_token;
    setStoredSession({ token: result.access_token });
  };

  const retry = () => {
    if (session.status === 'error') void currentUser.refetch();
  };

  const activeToken = session.status === 'authenticated' ? session.token : null;
  const request = useMemo(
    () =>
      (path: string, init: RequestInit = {}) => {
        if (activeToken === null) throw new Error('Authentication required.');
        const headers = new Headers(init.headers);
        headers.set('Authorization', `Bearer ${activeToken}`);
        return apiRequest(path, { ...init, headers });
      },
    [activeToken],
  );

  return (
    <AuthContext.Provider value={{ session, login, logout, retry, request }}>
      {children}
    </AuthContext.Provider>
  );
}

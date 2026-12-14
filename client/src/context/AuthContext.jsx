import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchMe, loginRequest } from '../api/features.api';
import { TOKEN_KEY } from '../api/client';
import { AuthContext } from './authStore';

/**
 * Holds the signed-in account. The token lives in localStorage, and the
 * server re-checks the role on every request, so the UI is never the guard.
 */
export function AuthProvider({ children }) {
  const [state, setState] = useState({
    user: null,
    loading: Boolean(localStorage.getItem(TOKEN_KEY)),
  });

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setState({ user: null, loading: false });
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return undefined;

    let active = true;

    fetchMe()
      .then((payload) => {
        if (active) setState({ user: payload.data.user, loading: false });
      })
      .catch(() => {
        if (active) clear();
      });

    return () => {
      active = false;
    };
  }, [clear]);

  useEffect(() => {
    window.addEventListener('ssms:unauthorized', clear);
    return () => window.removeEventListener('ssms:unauthorized', clear);
  }, [clear]);

  const login = useCallback(async (email, password) => {
    const payload = await loginRequest({ email, password });
    localStorage.setItem(TOKEN_KEY, payload.data.token);
    setState({ user: payload.data.user, loading: false });
    return payload.data.user;
  }, []);

  /** Reloads the account after a profile or preference change. */
  const refresh = useCallback(async () => {
    const payload = await fetchMe();
    setState({ user: payload.data.user, loading: false });
    return payload.data.user;
  }, []);

  const value = useMemo(
    () => ({ user: state.user, loading: state.loading, login, logout: clear, refresh }),
    [state.user, state.loading, login, clear, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

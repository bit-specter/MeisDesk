import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { AuthContext } from './auth-context';
const tokenKey = 'meisdesk_token';
const userKey = 'meisdesk_user';

function getStoredUser() {
  try {
    const user = localStorage.getItem(userKey);
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey));
  const [user, setUser] = useState(getStoredUser);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(tokenKey)));

  const saveSession = (session) => {
    localStorage.setItem(tokenKey, session.token);
    localStorage.setItem(userKey, JSON.stringify(session.user));
    setToken(session.token);
    setUser(session.user);
  };

  const clearSession = () => {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let isActive = true;

    api.get('/auth/me')
      .then(({ data }) => {
        if (!isActive) return;
        localStorage.setItem(userKey, JSON.stringify(data.user));
        setUser(data.user);
      })
      .catch(() => {
        if (!isActive) return;
        clearSession();
      })
      .finally(() => {
        if (isActive) setLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [token]);

  const value = useMemo(() => ({
    user,
    token,
    loading,
    login: async (credentials) => {
      const { data } = await api.post('/auth/login', credentials);
      saveSession(data);
      return data.user;
    },
    register: async (payload) => {
      const { data } = await api.post('/auth/register', payload);
      saveSession(data);
      return data.user;
    },
    logout: clearSession,
  }), [user, token, loading]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

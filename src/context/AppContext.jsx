import React, { createContext, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, patch, post } from '../api';

const AppContext = createContext(null);

export const useApp = () => useContext(AppContext);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initial, setInitial] = useState(true);
  const [guestTheme, setGuestTheme] = useState(() => localStorage.getItem('ds-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() =>
    matchMedia('(prefers-color-scheme: dark)').matches
  );
  const [bootError, setBootError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let live = true;
    api('/auth/session')
      .then((res) => {
        if (live && res?.authenticated && res?.user) {
          setUser(res.user);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (live) setInitial(false);
      });

    const q = matchMedia('(prefers-color-scheme: dark)');
    const fn = (e) => setSystemDark(e.matches);
    q.addEventListener('change', fn);
    return () => {
      live = false;
      q.removeEventListener('change', fn);
    };
  }, []);

  const theme = user?.preferences?.theme || guestTheme;
  const dark = theme === 'dark' || (theme === 'system' && systemDark);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.motion = user?.preferences?.motion === false ? 'off' : 'on';
  }, [dark, user?.preferences?.motion]);

  async function toggleTheme() {
    const next = dark ? 'light' : 'dark';
    if (user) {
      try {
        setUser(await patch('/preferences', { theme: next }));
      } catch (e) {
        setBootError(e.message);
      }
    } else {
      setGuestTheme(next);
      localStorage.setItem('ds-theme', next);
    }
  }

  async function logout() {
    try {
      await post('/auth/logout', {});
      setUser(null);
      navigate('/auth');
    } catch (e) {
      setBootError(e.message);
    }
  }

  return (
    <AppContext.Provider
      value={{ user, setUser, initial, dark, toggleTheme, logout, bootError, setBootError }}
    >
      {children}
    </AppContext.Provider>
  );
}

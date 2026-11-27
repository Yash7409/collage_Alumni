import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getToken, setToken, getUser, setUser, request } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(getUser());
  const [token, setTokenState] = useState(getToken());
  const [theme, setTheme] = useState(() => localStorage.getItem('cc_theme') || 'system');
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [toasts, setToasts] = useState([]);

  // Toast notification emitter
  const addToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3800);
  }, []);

  // Sync theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else if (theme === 'light') {
      root.removeAttribute('data-theme');
    } else {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (prefersDark) {
        root.setAttribute('data-theme', 'dark');
      } else {
        root.removeAttribute('data-theme');
      }
    }
    localStorage.setItem('cc_theme', theme);
  }, [theme]);

  // Toggle theme
  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (currentUser) {
      request('/users/theme', {
        method: 'PUT',
        body: JSON.stringify({ theme: nextTheme })
      }).catch(() => {});
    }
  };

  // Login handler
  const login = async (email, password) => {
    const res = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setToken(res.token);
    setTokenState(res.token);
    setUser(res.user);
    setCurrentUser(res.user);
    if (res.user?.theme_preference) {
      setTheme(res.user.theme_preference);
    }
    addToast(`Welcome back, ${res.user.name}!`, 'success');
    return res.user;
  };

  // Register handler
  const register = async (userData) => {
    const res = await request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    if (res.pending) {
      addToast(res.message, 'info');
      return { pending: true };
    }
    setToken(res.token);
    setTokenState(res.token);
    setUser(res.user);
    setCurrentUser(res.user);
    addToast('Account created successfully!', 'success');
    return res.user;
  };

  // Logout handler
  const logout = () => {
    setToken(null);
    setTokenState(null);
    setUser(null);
    setCurrentUser(null);
    addToast('Logged out securely.', 'info');
  };

  // Refresh profile
  const refreshUser = async () => {
    if (!getToken()) return;
    try {
      const data = await request('/users/me');
      if (data && data.user) {
        setUser(data.user);
        setCurrentUser(data.user);
      }
    } catch {}
  };

  // Notifications polling
  const pollNotifications = useCallback(async () => {
    if (!getToken()) return;
    try {
      const res = await request('/notifications/count');
      setUnreadNotifs(res.count || 0);
    } catch {}
  }, []);

  useEffect(() => {
    if (currentUser) {
      pollNotifications();
      const interval = setInterval(pollNotifications, 25000);
      return () => clearInterval(interval);
    }
  }, [currentUser, pollNotifications]);

  return (
    <AuthContext.Provider
      value={{
        user: currentUser,
        token,
        theme,
        toggleTheme,
        unreadNotifs,
        login,
        register,
        logout,
        refreshUser,
        pollNotifications,
        addToast,
        toasts
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

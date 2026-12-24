import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('florva_token') || '');
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('florva_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 4000);
  }, []);

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  // Theme preference (Light / Dark)
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('florva_theme');
    if (saved) return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  useEffect(() => {
    localStorage.setItem('florva_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const logout = useCallback(
    (showMessage = true) => {
      setToken('');
      setUser(null);
      localStorage.removeItem('florva_token');
      localStorage.removeItem('florva_user');
      if (showMessage) {
        showToast('You have signed out successfully.', 'info');
      }
    },
    [showToast]
  );

  // Restore and verify active session on initial load
  useEffect(() => {
    const verifySession = async () => {
      const savedToken = localStorage.getItem('florva_token');
      if (!savedToken) {
        setIsLoading(false);
        return;
      }

      try {
        const { ok, data } = await authService.getMe(savedToken);
        if (ok && data?.success && data.user) {
          setUser(data.user);
          setToken(savedToken);
          localStorage.setItem('florva_user', JSON.stringify(data.user));
        } else {
          logout(false);
        }
      } catch (err) {
        console.error('Session verification network error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    verifySession();
  }, [logout]);

  const login = async (email, password) => {
    setIsLoading(true);
    setAuthError(null);

    try {
      const { ok, data } = await authService.login(email, password);
      if (!ok || !data?.success) {
        throw new Error(data?.error || 'Authentication failed. Please verify credentials.');
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('florva_token', data.token);
      localStorage.setItem('florva_user', JSON.stringify(data.user));

      showToast(`Welcome back, ${data.user.name}!`, 'success');
      return { success: true, user: data.user };
    } catch (error) {
      const msg = error.message.includes('Failed to fetch')
        ? 'Cannot reach Florva server. Please ensure the backend is running on port 5000.'
        : error.message;
      setAuthError(msg);
      return { success: false, error: msg };
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (userData) => {
    setIsLoading(true);
    setAuthError(null);

    try {
      const { ok, data } = await authService.register(userData);
      if (!ok || !data?.success) {
        throw new Error(data?.error || 'Registration failed. Please review input fields.');
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('florva_token', data.token);
      localStorage.setItem('florva_user', JSON.stringify(data.user));

      showToast(`Welcome to Florva, ${data.user.name}!`, 'success');
      return { success: true, user: data.user };
    } catch (error) {
      const msg = error.message.includes('Failed to fetch')
        ? 'Cannot reach Florva server. Please ensure the backend is running on port 5000.'
        : error.message;
      setAuthError(msg);
      return { success: false, error: msg };
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = (updatedUser) => {
    if (!updatedUser) return;
    setUser(updatedUser);
    localStorage.setItem('florva_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        authError,
        login,
        register,
        logout,
        refreshUser,
        theme,
        toggleTheme,
        toast,
        showToast,
        clearToast,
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

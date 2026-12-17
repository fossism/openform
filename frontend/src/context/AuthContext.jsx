import React, { createContext, useState, useEffect, useCallback } from 'react';
import API, { getStoredUser } from '../api/axios';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(Boolean(getStoredUser()));

  useEffect(() => {
    const stored = getStoredUser();
    if (!stored?.token) {
      setLoading(false);
      return;
    }

    API.get('/auth/me')
      .then((res) => {
        if (res.data) {
          const synced = { ...stored, ...res.data, token: stored.token };
          setUser(synced);
          localStorage.setItem('openform_user', JSON.stringify(synced));
        }
      })
      .catch((err) => {
        if (err.response?.status === 401 || err.response?.status === 404) {
          setUser(null);
          localStorage.removeItem('openform_user');
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const login = useCallback(async (email, password) => {
    try {
      const response = await API.post('/auth/login', { email, password });
      const userData = response.data;
      setUser(userData);
      localStorage.setItem('openform_user', JSON.stringify(userData));
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Login failed',
      };
    }
  }, []);

  const register = useCallback(async (name, email, password, role = 'creator') => {
    try {
      const response = await API.post('/auth/register', { name, email, password, role });
      const userData = response.data;
      setUser(userData);
      localStorage.setItem('openform_user', JSON.stringify(userData));
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error.response?.data?.message || 'Registration failed',
      };
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem('openform_user');
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, register, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

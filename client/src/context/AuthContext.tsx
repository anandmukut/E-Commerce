'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient } from '../lib/api';

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'CUSTOMER' | 'ADMIN';
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, role?: 'CUSTOMER' | 'ADMIN') => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('shopscale_token');
    const savedUser = localStorage.getItem('shopscale_user');

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        // ignore
      }
    }

    if (savedToken) {
      // Validate session with /auth/me
      apiClient('/auth/me')
        .then((res) => {
          if (res.data) {
            setUser(res.data);
            localStorage.setItem('shopscale_user', JSON.stringify(res.data));
          }
        })
        .catch(() => {
          // Token expired, clear session
          logout();
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, password: string): Promise<void> => {
    setIsLoading(true);
    try {
      const res = await apiClient<{ user: User; tokens: { accessToken: string } }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      const { user: loggedInUser, tokens } = res.data;
      setUser(loggedInUser);
      setToken(tokens.accessToken);
      localStorage.setItem('shopscale_token', tokens.accessToken);
      localStorage.setItem('shopscale_user', JSON.stringify(loggedInUser));
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name: string, email: string, password: string, role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER'): Promise<void> => {
    setIsLoading(true);
    try {
      const res = await apiClient<{ user: User; tokens: { accessToken: string } }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, role }),
      });

      const { user: registeredUser, tokens } = res.data;
      setUser(registeredUser);
      setToken(tokens.accessToken);
      localStorage.setItem('shopscale_token', tokens.accessToken);
      localStorage.setItem('shopscale_user', JSON.stringify(registeredUser));
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('shopscale_token');
    localStorage.removeItem('shopscale_user');
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

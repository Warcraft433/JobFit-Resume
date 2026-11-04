import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient, initializeCsrf } from '../api/client';
import type { User, ApiResponse } from '../types';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = async () => {
    try {
      const res = await apiClient.get<ApiResponse<User>>('/auth/me');
      if (res.data.success && res.data.data) {
        setUser(res.data.data);
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void initializeCsrf().catch(() => undefined).then(refreshUser);
  }, []);

  const login = async (email: string, password: string) => {
    setUser(null);
    await initializeCsrf();
    const res = await apiClient.post<ApiResponse<{ user: User }>>('/auth/login', { email, password });
    if (res.data.success && res.data.data) {
      setUser(res.data.data.user);
    } else {
      throw new Error(res.data.message || 'Login failed');
    }
  };

  const register = async (fullName: string, email: string, password: string) => {
    setUser(null);
    await initializeCsrf();
    const res = await apiClient.post<ApiResponse<{ user: User }>>('/auth/register', {
      fullName,
      email,
      password,
    });
    if (res.data.success && res.data.data) {
      setUser(res.data.data.user);
    } else {
      throw new Error(res.data.message || 'Registration failed');
    }
  };

  const logout = async () => {
    try {
      await initializeCsrf();
      await apiClient.post('/auth/logout');
    } catch {
      // Clear local UI state even if the server is temporarily unavailable.
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

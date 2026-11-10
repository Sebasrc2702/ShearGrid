import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Usuario } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  currentUser: Usuario | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message: string; usuario?: Usuario }>;
  register: (nombre: string, email: string, password: string) => Promise<{ success: boolean; message: string; usuario?: Usuario }>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateCurrentUserState: (updated: Partial<Usuario>) => void;
  isProfileModalOpen: boolean;
  setIsProfileModalOpen: (open: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<Usuario | null>(() => {
    const saved = localStorage.getItem('sg_active_user');
    if (saved) {
      try {
        const parsed: Usuario = JSON.parse(saved);
        if (parsed && (parsed.estado || '').toLowerCase() === 'activo') {
          return {
            ...parsed,
            estado: 'activo'
          };
        }
      } catch (e) {
        localStorage.removeItem('sg_active_user');
      }
    }
    return null;
  });

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem('sg_active_user');
    localStorage.removeItem('sg_auth_token');
    setIsProfileModalOpen(false);
  }, []);

  // Revalida el estado del usuario logueado
  const refreshUser = useCallback(async () => {
    if (!currentUser?.id) return;
    try {
      const res = await api.verifyUser(currentUser.id);
      if (res.data) {
        if ((res.data.estado || '').toLowerCase() !== 'activo') {
          alert('Tu cuenta de usuario ha sido desactivada por un administrador.');
          logout();
        } else {
          const updated = { ...currentUser, ...res.data, estado: 'activo' };
          setCurrentUser(updated);
          localStorage.setItem('sg_active_user', JSON.stringify(updated));
        }
      }
    } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes('inactivo')) {
        logout();
      }
    }
  }, [currentUser, logout]);

  // Actualización manual de campos de usuario en el contexto
  const updateCurrentUserState = useCallback((updated: Partial<Usuario>) => {
    setCurrentUser((prev) => {
      if (!prev) return null;
      const nextUser = { ...prev, ...updated };
      if ((nextUser.estado || '').toLowerCase() !== 'activo') {
        localStorage.removeItem('sg_active_user');
        localStorage.removeItem('sg_auth_token');
        return null;
      }
      nextUser.estado = 'activo';
      localStorage.setItem('sg_active_user', JSON.stringify(nextUser));
      return nextUser;
    });
  }, []);

  // Verificar estado del usuario al montar el provider
  useEffect(() => {
    if (currentUser?.id) {
      refreshUser();
    }
  }, []);

  // Escuchar eventos globales de cambio de usuario o desactivación
  useEffect(() => {
    const handleUserStatusChange = (e: any) => {
      const { userId, estado } = e.detail || {};
      if (currentUser && currentUser.id === userId) {
        if ((estado || '').toLowerCase() !== 'activo') {
          alert('Tu sesión ha finalizado: la cuenta ha sido desactivada.');
          logout();
        } else {
          refreshUser();
        }
      }
    };

    window.addEventListener('sg:user-status-changed', handleUserStatusChange);
    return () => {
      window.removeEventListener('sg:user-status-changed', handleUserStatusChange);
    };
  }, [currentUser, logout, refreshUser]);

  const login = async (email: string, password: string): Promise<{ success: boolean; message: string; usuario?: Usuario }> => {
    try {
      const res = await api.login({ email, password });
      if ((res.data.estado || '').toLowerCase() !== 'activo') {
        return {
          success: false,
          message: 'Esta cuenta ha sido desactivada. Comuníquese con el administrador de la barbería.',
        };
      }
      setCurrentUser(res.data);
      localStorage.setItem('sg_active_user', JSON.stringify(res.data));
      // Notificar reactividad de módulos y permisos
      window.dispatchEvent(new CustomEvent('sg:modulos-updated'));
      return { success: true, message: res.message, usuario: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Error al iniciar sesión' };
    }
  };

  const register = async (nombre: string, email: string, password: string): Promise<{ success: boolean; message: string; usuario?: Usuario }> => {
    try {
      const res = await api.register({ nombre, email, password });
      if ((res.data.estado || '').toLowerCase() !== 'activo') {
        return {
          success: false,
          message: 'Cuenta creada pero se encuentra pendiente de activación.',
        };
      }
      setCurrentUser(res.data);
      localStorage.setItem('sg_active_user', JSON.stringify(res.data));
      window.dispatchEvent(new CustomEvent('sg:modulos-updated'));
      return { success: true, message: res.message, usuario: res.data };
    } catch (err: any) {
      return { success: false, message: err.message || 'Error al registrar usuario' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isAuthenticated: !!currentUser && (currentUser.estado || '').toLowerCase() === 'activo',
        login,
        register,
        logout,
        refreshUser,
        updateCurrentUserState,
        isProfileModalOpen,
        setIsProfileModalOpen,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
};

export default AuthContext;

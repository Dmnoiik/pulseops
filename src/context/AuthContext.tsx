import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api';
import type { User, WorkspaceSettings } from '../types';

const DEFAULT_WORKSPACE: WorkspaceSettings = {
  companyName: 'PulseOps Inc.',
  currency: 'USD',
  defaultTaxRate: 23,
  compactMode: false,
  language: 'en',
};

interface AuthContextValue {
  user: User | null;
  workspace: WorkspaceSettings;
  isLoading: boolean;
  isAuthenticated: boolean;
  canEdit: boolean;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: { name: string; email: string; password: string; jobTitle?: string }) => Promise<User>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  setUserState: (user: User) => void;
  setWorkspaceState: (workspace: WorkspaceSettings) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceSettings>(DEFAULT_WORKSPACE);
  const [isLoading, setIsLoading] = useState(true);

  const loadWorkspace = useCallback(async () => {
    try {
      const settings = await api.settings.get();
      setWorkspace(settings.workspace);
    } catch {
      // Keep default workspace if request fails
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      await loadWorkspace();
      setIsLoading(false);
      return;
    }
    try {
      const me = await api.auth.me();
      setUser(me.user);
      await loadWorkspace();
    } catch {
      setStoredToken(null);
      setUser(null);
      await loadWorkspace();
    } finally {
      setIsLoading(false);
    }
  }, [loadWorkspace]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api.auth.login(email, password);
      setStoredToken(result.token);
      setUser(result.user);
      await loadWorkspace();
      return result.user;
    },
    [loadWorkspace],
  );

  const register = useCallback(
    async (payload: { name: string; email: string; password: string; jobTitle?: string }) => {
      const result = await api.auth.register(payload);
      setStoredToken(result.token);
      setUser(result.user);
      await loadWorkspace();
      return result.user;
    },
    [loadWorkspace],
  );

  const logout = useCallback(async () => {
    setStoredToken(null);
    setUser(null);
    try {
      await api.auth.logout();
    } catch {
      // Ignore network errors during logout
    }
  }, []);

  const setUserState = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  const setWorkspaceState = useCallback((nextWorkspace: WorkspaceSettings) => {
    setWorkspace(nextWorkspace);
  }, []);

  const isAuthenticated = Boolean(user);
  const isAdmin = user?.role === 'admin';
  const canEdit = user?.role === 'admin' || user?.role === 'manager';

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        isLoading,
        isAuthenticated,
        canEdit,
        isAdmin,
        login,
        register,
        logout,
        refreshSession,
        setUserState,
        setWorkspaceState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import type { User, Branch } from '../types';
import { authApi, orgApi } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  branches: Branch[];
  activeBranch: Branch | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: { username: string; password: string }) => Promise<void>;
  logout: () => void;
  setActiveBranch: (branch: Branch) => void;
  hasPermission: (permissionCode: string) => boolean;
  hasRole: (...roleNames: string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('access_token'));
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeBranch, setActiveBranchState] = useState<Branch | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchBranchesAndProfile = async () => {
    try {
      const meRes = await authApi.me();
      setUser(meRes.user);

      const branchRes = await orgApi.getBranches();
      setBranches(branchRes.branches);

      // Restore or set active branch
      const savedBranchId = localStorage.getItem('active_branch_id');
      const matched = branchRes.branches.find((b: Branch) => b.id === savedBranchId);
      if (matched) {
        setActiveBranchState(matched);
      } else if (branchRes.branches.length > 0) {
        // Default to HQ or first branch
        const hq = branchRes.branches.find((b: Branch) => b.is_headquarters) || branchRes.branches[0];
        setActiveBranchState(hq);
        localStorage.setItem('active_branch_id', hq.id);
      }
    } catch {
      logout();
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchBranchesAndProfile();
    } else {
      setIsLoading(false);
    }
  }, [token]);

  const login = async (credentials: { username: string; password: string }) => {
    setIsLoading(true);
    try {
      const res = await authApi.login(credentials);
      localStorage.setItem('access_token', res.access_token);
      localStorage.setItem('refresh_token', res.refresh_token);
      setToken(res.access_token);
      setUser(res.user);

      // Load branches in background so login transitions immediately without waiting for a second network call
      orgApi.getBranches().then((branchRes) => {
        if (branchRes?.branches?.length > 0) {
          setBranches(branchRes.branches);
          const savedBranchId = localStorage.getItem('active_branch_id');
          const matched = branchRes.branches.find((b: Branch) => b.id === savedBranchId);
          const active = matched || branchRes.branches.find((b: Branch) => b.is_headquarters) || branchRes.branches[0];
          setActiveBranchState(active);
          localStorage.setItem('active_branch_id', active.id);
        }
      }).catch(() => {});
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('active_branch_id');
    setToken(null);
    setUser(null);
    setBranches([]);
    setActiveBranchState(null);
  };

  const setActiveBranch = (branch: Branch) => {
    setActiveBranchState(branch);
    localStorage.setItem('active_branch_id', branch.id);
  };

  const hasPermission = (permissionCode: string): boolean => {
    if (!user) return false;
    if (user.role?.name === 'owner') return true;
    return user.permissions?.includes(permissionCode) ?? false;
  };

  const hasRole = (...roleNames: string[]): boolean => {
    if (!user || !user.role) return false;
    return roleNames.map(r => r.toLowerCase()).includes(user.role.name.toLowerCase());
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        branches,
        activeBranch,
        isAuthenticated: !!user && !!token,
        isLoading,
        login,
        logout,
        setActiveBranch,
        hasPermission,
        hasRole,
      }}
    >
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

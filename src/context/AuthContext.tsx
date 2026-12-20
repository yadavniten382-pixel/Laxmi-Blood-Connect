import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { getMemoryAuthToken, setMemoryAuthToken } from '@/src/services/api';
import type { Profile } from '@/src/types/lbc';

interface AdminStatus {
  hasSuperAdmin: boolean;
  envPasscodeConfigured: boolean;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  date_of_birth?: string;
  nagrita_number?: string;
  blood_group?: Profile['blood_group'];
  permanent_province_id?: string;
  permanent_district_id?: string;
  permanent_municipality_id?: string;
  permanent_ward_id?: string;
  permanent_address?: string;
  temporary_same_as_permanent?: boolean;
  temporary_province_id?: string;
  temporary_district_id?: string;
  temporary_municipality_id?: string;
  temporary_ward_id?: string;
  temporary_address?: string;
  address?: string;
  has_donated_before?: boolean;
  last_donation_date?: string;
}

interface AuthContextValue {
  user: Profile | null;
  loading: boolean;
  adminStatus: AdminStatus;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  login: (email: string, password: string) => Promise<void>;
  developerLogin: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  claimInitialAdmin: (payload: { full_name: string; email: string; password: string; passcode?: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshAdminStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    hasSuperAdmin: true,
    envPasscodeConfigured: false,
  });

  const refreshAdminStatus = useCallback(async () => {
    if (isSupabaseConfigured) {
      setAdminStatus({ hasSuperAdmin: true, envPasscodeConfigured: false });
      return;
    }
    try {
      const res = await fetch('/api/auth/admin-status');
      if (res.ok) {
        const data = await res.json();
        setAdminStatus(data);
      }
    } catch {
      // ignore initial boot probe errors
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      const sbUser = sessionData.session?.user;
      if (!sbUser) {
        setUser(null);
        return;
      }
      const [profileRes, roleRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', sbUser.id).single(),
        supabase.from('user_roles').select('role').eq('user_id', sbUser.id).maybeSingle(),
      ]);
      if (profileRes.data) {
        setUser({
          ...(profileRes.data as any),
          role: (roleRes.data?.role || 'registered_user') as Profile['role'],
        });
      }
      return;
    }

    const token = getMemoryAuthToken();
    if (!token) {
      setUser(null);
      return;
    }
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    } else {
      setMemoryAuthToken(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([refreshAdminStatus(), refreshUser()]);
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshAdminStatus, refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      await refreshUser();
      return;
    }
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    setMemoryAuthToken(data.token);
    setUser(data.user);
  }, [refreshUser]);

  const developerLogin = useCallback(async (email: string, password: string) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      await refreshUser();
      return;
    }
    const res = await fetch('/api/auth/developer-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Developer sign in failed');
    setMemoryAuthToken(data.token);
    setUser(data.user);
  }, [refreshUser]);

  const register = useCallback(
    async (payload: RegisterPayload) => {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.signUp({
          email: payload.email,
          password: payload.password,
          options: { data: { full_name: payload.full_name, phone: payload.phone } },
        });
        if (error) throw new Error(error.message);
        await refreshUser();
        return;
      }
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      setMemoryAuthToken(data.token);
      setUser(data.user);
    },
    [refreshUser]
  );

  const claimInitialAdmin = useCallback(
    async (payload: { full_name: string; email: string; password: string; passcode?: string }) => {
      const res = await fetch('/api/auth/claim-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Admin setup failed');
      setMemoryAuthToken(data.token);
      setUser(data.user);
      setAdminStatus((prev) => ({ ...prev, hasSuperAdmin: true }));
    },
    []
  );

  const logout = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    setMemoryAuthToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    if (isSupabaseConfigured && supabase && user) {
      const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
      if (error) throw new Error(error.message);
      await refreshUser();
      return;
    }
    const token = getMemoryAuthToken();
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Profile update failed');
    setUser(data.user);
  }, [refreshUser, user]);

  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isSuperAdmin = user?.role === 'super_admin';

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        adminStatus,
        isAdmin,
        isSuperAdmin,
        login,
        developerLogin,
        register,
        claimInitialAdmin,
        logout,
        updateProfile,
        refreshUser,
        refreshAdminStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

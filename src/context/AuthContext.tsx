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
  age?: number;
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
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  login: (email: string, password: string) => Promise<Profile | null>;
  developerLogin: (email: string, password: string) => Promise<Profile>;
  register: (payload: RegisterPayload) => Promise<void>;
  claimInitialAdmin: (payload: { full_name: string; email: string; password: string; passcode?: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshAdminStatus: () => Promise<void>;
}

function detectRecoveryInUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const searchParams = new URLSearchParams(search);
  return hashParams.get('type') === 'recovery' || searchParams.get('type') === 'recovery';
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => detectRecoveryInUrl());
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

  const loadSupabaseProfile = useCallback(async (sbUser: {
    id: string;
    email?: string;
    user_metadata?: Record<string, any>;
    created_at?: string;
    updated_at?: string;
  }): Promise<{ profile: Profile; roleError: string | null }> => {
    if (!supabase) {
      throw new Error('Supabase client is not initialized.');
    }
    const [profileRes, roleRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', sbUser.id).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', sbUser.id).maybeSingle(),
    ]);

    const rawRole = roleRes.data?.role;
    const role: Profile['role'] =
      rawRole === 'super_admin' || rawRole === 'admin' || rawRole === 'registered_user'
        ? rawRole
        : 'registered_user';

    const meta = sbUser.user_metadata || {};
    const email = sbUser.email || (profileRes.data as any)?.email || '';
    const fallbackName =
      meta.full_name ||
      (email ? email.split('@')[0] : 'Member');

    const rawRow = (profileRes.data || {}) as Record<string, any>;
    const parsedMetaAge =
      meta.age !== undefined && meta.age !== null && meta.age !== '' && Number.isFinite(Number(meta.age))
        ? Number(meta.age)
        : undefined;

    const profile: Profile = {
      ...rawRow,
      id: rawRow.id || sbUser.id,
      full_name: rawRow.full_name || String(fallbackName),
      email: rawRow.email || email,
      phone: rawRow.phone || meta.phone || '',
      age: typeof rawRow.age === 'number' ? rawRow.age : parsedMetaAge,
      nagrita_number: rawRow.nagrita_number || meta.nagrita_number || '',
      blood_group: rawRow.blood_group || meta.blood_group || '',
      address: rawRow.address || meta.address || meta.permanent_address || '',
      permanent_address: rawRow.permanent_address || meta.permanent_address || rawRow.address || '',
      temporary_same_as_permanent:
        typeof rawRow.temporary_same_as_permanent === 'boolean'
          ? rawRow.temporary_same_as_permanent
          : typeof meta.temporary_same_as_permanent === 'boolean'
            ? meta.temporary_same_as_permanent
            : true,
      temporary_address: rawRow.temporary_address || meta.temporary_address || '',
      has_donated_before:
        typeof rawRow.has_donated_before === 'boolean'
          ? rawRow.has_donated_before
          : Boolean(meta.has_donated_before),
      last_donation_date: rawRow.last_donation_date || meta.last_donation_date || '',
      role,
      is_active: rawRow.is_active !== false,
      created_at: rawRow.created_at || sbUser.created_at || new Date().toISOString(),
      updated_at: rawRow.updated_at || sbUser.updated_at || new Date().toISOString(),
    };

    return {
      profile,
      roleError: roleRes.error ? roleRes.error.message : null,
    };
  }, []);

  const syncServerSession = useCallback(async (accessToken: string | null): Promise<Profile | null> => {
    if (!accessToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'X-Requested-With': 'LBC-Portal' },
        credentials: 'include',
      }).catch(() => {});
      return null;
    }
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'X-Requested-With': 'LBC-Portal',
        },
        credentials: 'include',
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => ({}));
      return (data?.user as Profile) || null;
    } catch {
      return null;
    }
  }, []);

  const refreshUser = useCallback(async () => {
    if (isSupabaseConfigured && supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      const session = sessionData.session;
      setMemoryAuthToken(session?.access_token || null);
      const sbUser = session?.user;
      if (!sbUser) {
        await syncServerSession(null);
        setUser(null);
        return;
      }
      const [{ profile }, serverUser] = await Promise.all([
        loadSupabaseProfile(sbUser),
        syncServerSession(session?.access_token || null),
      ]);
      if (profile.is_active === false) {
        await supabase.auth.signOut();
        await syncServerSession(null);
        setMemoryAuthToken(null);
        setUser(null);
        return;
      }
      setUser(serverUser ? { ...profile, role: serverUser.role } : profile);
      return;
    }

    const token = getMemoryAuthToken();
    const res = await fetch('/api/auth/me', {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        'X-Requested-With': 'LBC-Portal',
      },
      credentials: 'include',
    });
    if (res.ok) {
      const data = await res.json();
      setUser(data.user);
    } else {
      setMemoryAuthToken(null);
      setUser(null);
    }
  }, [loadSupabaseProfile, syncServerSession]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([refreshAdminStatus(), refreshUser()]);
      if (active) setLoading(false);
    })();

    if (isSupabaseConfigured && supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
        setMemoryAuthToken(session?.access_token || null);
        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
          if (session?.user) {
            void loadSupabaseProfile(session.user)
              .then(({ profile }) => {
                if (active && profile.is_active !== false) setUser(profile);
              })
              .catch(() => {});
          }
        } else if (event === 'TOKEN_REFRESHED' && session?.access_token) {
          void syncServerSession(session.access_token).catch(() => {});
        } else if (event === 'SIGNED_OUT') {
          setIsPasswordRecovery(false);
          setUser(null);
          void syncServerSession(null).catch(() => {});
        }
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [refreshAdminStatus, refreshUser, loadSupabaseProfile, syncServerSession]);

  const login = useCallback(async (email: string, password: string): Promise<Profile | null> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (/email not confirmed/i.test(error.message)) {
          throw new Error(
            'Email confirmation is still enabled in Supabase. Run migration 017_auto_confirm_users_and_profiles.sql in Supabase SQL Editor (or turn off "Confirm email" in Supabase Authentication settings) to sign in immediately.'
          );
        }
        throw new Error(error.message);
      }
      setMemoryAuthToken(data.session?.access_token || null);
      if (data.user) {
        const [{ profile }, serverUser] = await Promise.all([
          loadSupabaseProfile(data.user),
          syncServerSession(data.session?.access_token || null),
        ]);
        if (profile.is_active === false) {
          await supabase.auth.signOut();
          await syncServerSession(null);
          setMemoryAuthToken(null);
          setUser(null);
          throw new Error('This account has been deactivated by an administrator.');
        }
        const verifiedProfile = serverUser ? { ...profile, role: serverUser.role } : profile;
        setUser(verifiedProfile);
        return verifiedProfile;
      } else {
        await refreshUser();
      }
      return null;
    }
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'LBC-Portal' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    setMemoryAuthToken(data.token);
    setUser(data.user);
    return data.user || null;
  }, [loadSupabaseProfile, refreshUser, syncServerSession]);

  const developerLogin = useCallback(async (email: string, password: string): Promise<Profile> => {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      if (!data.user || !data.session?.access_token) {
        throw new Error('Sign in succeeded but no active session was returned.');
      }
      const [{ profile, roleError }, serverUser] = await Promise.all([
        loadSupabaseProfile(data.user),
        syncServerSession(data.session.access_token),
      ]);
      if (roleError) {
        await supabase.auth.signOut();
        await syncServerSession(null);
        setMemoryAuthToken(null);
        setUser(null);
        throw new Error(`Could not verify your role in Supabase (public.user_roles): ${roleError}`);
      }
      const verifiedRole = serverUser?.role || profile.role;
      if (profile.is_active === false) {
        await supabase.auth.signOut();
        await syncServerSession(null);
        setMemoryAuthToken(null);
        setUser(null);
        throw new Error('This administrator account has been deactivated.');
      }
      if (verifiedRole !== 'admin' && verifiedRole !== 'super_admin') {
        await supabase.auth.signOut();
        await syncServerSession(null);
        setMemoryAuthToken(null);
        setUser(null);
        throw new Error(
          `Signed in as ${profile.email}, but this account does not have Admin access yet (current role: ${verifiedRole}). Ask a Super Admin to assign the 'admin' or 'super_admin' role in User Management.`
        );
      }
      const verifiedProfile = { ...profile, role: verifiedRole };
      setMemoryAuthToken(data.session.access_token);
      setUser(verifiedProfile);
      return verifiedProfile;
    }
    const res = await fetch('/api/auth/developer-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'LBC-Portal' },
      credentials: 'include',
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Admin sign in failed');
    setMemoryAuthToken(data.token);
    setUser(data.user);
    return data.user;
  }, [loadSupabaseProfile, syncServerSession]);

  const register = useCallback(
    async (payload: RegisterPayload) => {
      if (isSupabaseConfigured && supabase) {
        const userMeta = {
          full_name: payload.full_name,
          phone: payload.phone || '',
          ...(typeof payload.age === 'number' ? { age: payload.age } : {}),
          blood_group: payload.blood_group || '',
          nagrita_number: payload.nagrita_number || '',
          permanent_address: payload.permanent_address || '',
          temporary_same_as_permanent: payload.temporary_same_as_permanent ?? true,
          temporary_address: payload.temporary_address || '',
          address: payload.address || payload.permanent_address || '',
          has_donated_before: Boolean(payload.has_donated_before),
          last_donation_date: payload.last_donation_date || '',
        };
        const { data, error } = await supabase.auth.signUp({
          email: payload.email,
          password: payload.password,
          options: { data: userMeta },
        });
        if (error) throw new Error(error.message);

        let activeSession = data.session;
        if (!activeSession) {
          const signInRes = await supabase.auth.signInWithPassword({
            email: payload.email,
            password: payload.password,
          });
          if (signInRes.error) {
            if (/email not confirmed/i.test(signInRes.error.message)) {
              throw new Error(
                'Account created, but Supabase blocked automatic sign-in because "Confirm email" is enabled. Run migration 017_auto_confirm_users_and_profiles.sql in Supabase SQL Editor (or disable "Confirm email" in Supabase Authentication settings), then sign in.'
              );
            }
            throw new Error(signInRes.error.message);
          }
          activeSession = signInRes.data.session;
        }

        setMemoryAuthToken(activeSession?.access_token || null);
        if (activeSession?.user) {
          // Persist profile fields safely (never send role).
          const extendedUpdate: Record<string, any> = {
            full_name: payload.full_name,
            phone: payload.phone || null,
            nagrita_number: payload.nagrita_number || null,
            blood_group: payload.blood_group || null,
            address: payload.address || payload.permanent_address || null,
            age: typeof payload.age === 'number' ? payload.age : null,
            permanent_address: payload.permanent_address || null,
            temporary_same_as_permanent: payload.temporary_same_as_permanent ?? true,
            temporary_address: payload.temporary_address || null,
            has_donated_before: Boolean(payload.has_donated_before),
            last_donation_date: payload.last_donation_date || null,
          };
          const { error: extErr } = await supabase
            .from('profiles')
            .update(extendedUpdate)
            .eq('id', activeSession.user.id);
          if (extErr) {
            // Fallback to base columns if migration 017 has not been applied yet.
            await supabase
              .from('profiles')
              .update({
                full_name: payload.full_name,
                phone: payload.phone || null,
                nagrita_number: payload.nagrita_number || null,
                blood_group: payload.blood_group || null,
                address: payload.address || payload.permanent_address || null,
              })
              .eq('id', activeSession.user.id);
          }
        }
        await refreshUser();
        return;
      }
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'LBC-Portal' },
        credentials: 'include',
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
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'LBC-Portal' },
        credentials: 'include',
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
    await syncServerSession(null);
    setMemoryAuthToken(null);
    setUser(null);
  }, [syncServerSession]);

  const updateProfile = useCallback(async (patch: Partial<Profile>) => {
    if (isSupabaseConfigured && supabase && user) {
      const { role: _role, id: _id, is_active: _active, ...safePatch } = patch as any;
      const { error } = await supabase.from('profiles').update(safePatch).eq('id', user.id);
      if (error) throw new Error(error.message);
      await refreshUser();
      return;
    }
    const token = getMemoryAuthToken();
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'LBC-Portal',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Profile update failed');
    setUser(data.user);
  }, [refreshUser, user]);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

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
        isPasswordRecovery,
        clearPasswordRecovery,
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

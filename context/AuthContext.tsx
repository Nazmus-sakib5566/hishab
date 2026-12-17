import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authenticateLocalUser,
  createVerifiedUser,
  findUserById,
  getUserSettings,
  updateUserSettings,
} from '@/db/authRepository';
import { getDatabase } from '@/db/database';
import { clearActiveUserId, getActiveUserId, saveActiveUserId } from '@/services/sessionStorage';
import type { AppSettings, UserAccount } from '@/types/ledger';

interface AuthContextValue {
  user: UserAccount | null;
  settings: AppSettings;
  isLoading: boolean;
  loginOffline: (email: string, password: string) => Promise<UserAccount>;
  completeVerifiedRegistration: (params: {
    name: string;
    businessName?: string;
    email: string;
    password: string;
  }) => Promise<UserAccount>;
  logout: () => Promise<void>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  refreshSettings: () => Promise<void>;
}

const DEFAULT_SETTINGS: AppSettings = {
  autoContactSync: true,
  autoSmsReminder: true,
  lastContactSyncAt: null,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await getDatabase();
        const savedUserId = await getActiveUserId();
        if (savedUserId) {
          const localUser = await findUserById(savedUserId);
          if (localUser && localUser.isVerified && mounted) {
            setUser(localUser);
            const userSettings = await getUserSettings(localUser.id);
            if (mounted) setSettings(userSettings);
          } else {
            await clearActiveUserId();
          }
        }
      } catch (err) {
        console.warn('Failed to restore local session:', err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const loginOffline = useCallback(async (email: string, password: string) => {
    const authenticated = await authenticateLocalUser(email, password);
    await saveActiveUserId(authenticated.id);
    const userSettings = await getUserSettings(authenticated.id);
    setUser(authenticated);
    setSettings(userSettings);
    return authenticated;
  }, []);

  const completeVerifiedRegistration = useCallback(
    async (params: {
      name: string;
      businessName?: string;
      email: string;
      password: string;
    }) => {
      const created = await createVerifiedUser(params);
      await saveActiveUserId(created.id);
      const userSettings = await getUserSettings(created.id);
      setUser(created);
      setSettings(userSettings);
      return created;
    },
    []
  );

  const logout = useCallback(async () => {
    await clearActiveUserId();
    setUser(null);
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const updateSettingsHandler = useCallback(
    async (partial: Partial<AppSettings>) => {
      if (!user) return;
      const updated = await updateUserSettings(user.id, partial);
      setSettings(updated);
    },
    [user]
  );

  const refreshSettings = useCallback(async () => {
    if (!user) return;
    const latest = await getUserSettings(user.id);
    setSettings(latest);
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        isLoading,
        loginOffline,
        completeVerifiedRegistration,
        logout,
        updateSettings: updateSettingsHandler,
        refreshSettings,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

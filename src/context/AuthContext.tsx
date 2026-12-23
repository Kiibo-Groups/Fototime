'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'PHOTOGRAPHER' | 'CUSTOMER' | 'ADMIN';
  username?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  bio?: string | null;
  instagram?: string | null;
  website?: string | null;
  clabe?: string | null;
  watermarkText?: string;
  watermarkOpacity?: number;
  watermarkMode?: 'ANTI_AI_SCAN' | 'CLASSIC';
  plan?: 'STARTER' | 'PRO' | 'AGENCY';
  trialEndsAt?: string | null;
  payoutMpAcc?: string | null;
  payoutStripe?: string | null;
  stripeAccountCountry?: string | null;
  stripeTransfersStatus?: string;
  stripeRequirementsStatus?: string | null;
  stripeRequirementsDue?: unknown;
  stripeLastPayoutError?: string | null;
  stripeAccountUpdatedAt?: string | null;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  login: (userData: AuthUser) => void;
  logout: () => Promise<void>;
  updateUser: (updatedData: Partial<AuthUser>) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });

      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch (e) {
      console.error('Error verifying session:', e);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Clear legacy client-only storage if present
    try {
      localStorage.removeItem('fototime_session_user');
    } catch {
      // ignore storage errors
    }
    refreshUser();
  }, [refreshUser]);

  const login = (userData: AuthUser) => {
    setUser(userData);
  };

  const logout = async () => {
    setUser(null);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch (e) {
      console.error('Error signing out:', e);
    }
  };

  const updateUser = (updatedData: Partial<AuthUser>) => {
    setUser((prev) => (prev ? { ...prev, ...updatedData } : null));
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, updateUser, refreshUser }}>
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

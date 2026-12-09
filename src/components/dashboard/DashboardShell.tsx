'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Calendar,
  CreditCard,
  Tag,
  Zap,
  Palette,
  User,
  ExternalLink,
  Sparkles,
  LogOut,
  Camera,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  HardDrive,
} from 'lucide-react';
import Logo from '@/components/Logo';
import { useTranslation } from '@/i18n/LanguageContext';
import { useAuth } from '@/context/AuthContext';

const SIDEBAR_ITEMS = [
  { href: '/dashboard', key: 'summary', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/eventos', key: 'events', icon: Calendar },
  { href: '/dashboard/ventas', key: 'sales', icon: CreditCard },
  { href: '/dashboard/cupones', key: 'coupons', icon: Tag },
  { href: '/dashboard/planes', key: 'plans', icon: Zap },
  { href: '/dashboard/marca', key: 'brand', icon: Palette },
  { href: '/dashboard/perfil', key: 'profile', icon: User },
  { href: '/dashboard/almacenamiento', key: 'storage', icon: HardDrive },
] as const;

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { language, toggleLanguage, t } = useTranslation();
  const { user, isLoading, logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || '/dashboard')}`);
    }
  }, [user, isLoading, router, pathname]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090a0f] text-gray-400">
        <div className="text-center space-y-4">
          <Logo size="lg" showBadge={true} />
          <div className="flex items-center justify-center gap-2 text-xs text-amber-400 font-semibold">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <span>Verificando sesión segura...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090a0f] text-gray-400">
        <div className="text-center space-y-3">
          <Logo size="lg" showBadge={true} />
          <p className="text-xs text-gray-400">Acceso restringido a fotógrafos autenticados.</p>
          <Link
            href="/login?redirect=/dashboard"
            className="inline-block rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-black"
          >
            Iniciar Sesión
          </Link>
        </div>
      </div>
    );
  }

  const displayName = user.name || 'Fotógrafo';
  const displayUsername = user.username || user.email.split('@')[0];
  const publicStoreHref = `/p/${displayUsername}`;
  const isStorageMode = pathname?.startsWith('/dashboard/almacenamiento');

  return (
    <div className="min-h-screen bg-[#090a0f] text-gray-100 flex flex-col font-sans">
      {/* 1. TOP BAR */}
      <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-white/[0.08] bg-[#0c0d13]/95 px-4 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center">
            <Logo size="sm" showBadge={true} />
          </Link>
        </div>

        {/* Center: Mode Switcher (URL-backed) */}
        <div className="hidden sm:flex items-center rounded-lg bg-black/60 p-1 border border-white/[0.08]">
          <Link
            href="/dashboard"
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition ${
              !isStorageMode
                ? 'bg-amber-400 text-black shadow-sm'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>{t.dashboardNav.photoSales}</span>
          </Link>
          <Link
            href="/dashboard/almacenamiento"
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-bold transition ${
              isStorageMode
                ? 'bg-amber-400 text-black shadow-sm'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{t.dashboardNav.storage}</span>
          </Link>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={toggleLanguage}
            className="flex h-8 items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.03] px-2 text-[11px] font-bold text-gray-300 hover:bg-white/[0.08] hover:text-white"
          >
            <span>{language.toUpperCase()}</span>
            <span className="text-[10px] text-gray-400">▾</span>
          </button>

          <Link
            href="/dashboard/planes"
            className="flex h-8 items-center gap-1.5 rounded-md bg-amber-400 px-3 text-xs font-bold text-black shadow-md hover:bg-amber-300 active:scale-95 transition"
          >
            <Sparkles className="h-3.5 w-3.5 stroke-[2.5]" />
            <span className="hidden md:inline">{t.dashboardNav.upgradePlan}</span>
          </Link>

          <Link
            href={publicStoreHref}
            target="_blank"
            className="hidden sm:flex h-8 items-center gap-1 text-xs font-medium text-gray-300 hover:text-white px-2 rounded-md hover:bg-white/[0.05]"
          >
            <span>{t.dashboardNav.myPage}</span>
            <ExternalLink className="h-3 w-3 text-gray-400" />
          </Link>

          <Link
            href="/dashboard/perfil"
            className="flex h-8 items-center gap-1.5 text-xs font-medium text-gray-300 hover:text-white px-2 rounded-md hover:bg-white/[0.05]"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={displayName}
                className="h-6 w-6 rounded-full object-cover border border-amber-400/40"
              />
            ) : (
              <div className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-black">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="hidden sm:inline font-bold">{displayName}</span>
          </Link>

          <button
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
            className="flex h-8 items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-red-400 px-2 rounded-md hover:bg-red-500/10 transition"
            title={t.dashboardNav.logout}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.dashboardNav.logout}</span>
          </button>
        </div>
      </header>

      {/* 2. DASHBOARD BODY */}
      <div className="flex flex-1 overflow-hidden">
        {/* Persistent Left Sidebar */}
        <aside
          className={`flex flex-col justify-between border-r border-white/[0.08] bg-[#0c0d13] transition-all duration-300 ${
            sidebarCollapsed ? 'w-16' : 'w-56 sm:w-60'
          }`}
        >
          <div className="p-3">
            <div className="flex items-center justify-between px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              {!sidebarCollapsed && <span>{t.dashboardNav.photographer}</span>}
              <button
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="rounded p-1 text-gray-400 hover:bg-white/[0.08] hover:text-white"
                title={sidebarCollapsed ? 'Expand' : 'Collapse'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>

            <nav className="mt-2 space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = 'exact' in item && item.exact
                  ? pathname === item.href
                  : pathname?.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                      isActive
                        ? 'bg-amber-400/10 text-amber-400 font-bold border border-amber-400/20'
                        : 'text-gray-400 hover:bg-white/[0.04] hover:text-white'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-gray-400'}`} />
                    {!sidebarCollapsed && <span>{t.dashboardNav[item.key]}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="p-3 border-t border-white/[0.08]">
            <Link
              href="/dashboard/planes"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 py-2.5 text-xs font-bold text-amber-400 hover:bg-amber-400/20 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {!sidebarCollapsed && <span>{t.dashboardNav.upgradePlan}</span>}
            </Link>
          </div>
        </aside>

        {/* 3. ROUTE CONTENT */}
        <main className="flex-1 overflow-y-auto bg-[#090a0f] p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

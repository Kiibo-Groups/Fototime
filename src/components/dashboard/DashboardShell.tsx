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
  Menu,
  X,
  ShieldCheck,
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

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
  const isMoreSection =
    pathname?.startsWith('/dashboard/cupones') ||
    pathname?.startsWith('/dashboard/planes') ||
    pathname?.startsWith('/dashboard/marca') ||
    pathname?.startsWith('/dashboard/perfil');

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    router.push('/login');
  };

  return (
    <div className="min-h-[100dvh] bg-[#090a0f] text-gray-100 flex flex-col font-sans">
      {/* 1. TOP BAR */}
      <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-white/[0.08] bg-[#0c0d13]/95 px-3 sm:px-4 backdrop-blur-md">
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menú del panel"
            className="md:hidden flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-gray-200 active:scale-95 transition"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link href="/" className="flex items-center shrink-0">
            <span className="sm:hidden">
              <Logo size="sm" showBadge={false} />
            </span>
            <span className="hidden sm:inline-flex">
              <Logo size="sm" showBadge={true} />
            </span>
          </Link>
        </div>

        {/* Center: Mode Switcher (URL-backed) */}
        <div className="hidden md:flex items-center rounded-lg bg-black/60 p-1 border border-white/[0.08]">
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
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="flex h-8 items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.03] px-2 text-[11px] font-bold text-gray-300 hover:bg-white/[0.08] hover:text-white"
          >
            <span>{language.toUpperCase()}</span>
            <span className="text-[10px] text-gray-400">▾</span>
          </button>

          <Link
            href="/dashboard/planes"
            className="hidden sm:flex h-8 items-center gap-1.5 rounded-md bg-amber-400 px-3 text-xs font-bold text-black shadow-md hover:bg-amber-300 active:scale-95 transition"
          >
            <Sparkles className="h-3.5 w-3.5 stroke-[2.5]" />
            <span className="hidden lg:inline">{t.dashboardNav.upgradePlan}</span>
          </Link>

          <Link
            href={publicStoreHref}
            target="_blank"
            className="hidden lg:flex h-8 items-center gap-1 text-xs font-medium text-gray-300 hover:text-white px-2 rounded-md hover:bg-white/[0.05]"
          >
            <span>{t.dashboardNav.myPage}</span>
            <ExternalLink className="h-3 w-3 text-gray-400" />
          </Link>

          <Link
            href="/dashboard/perfil"
            className="flex h-9 sm:h-8 items-center gap-1.5 text-xs font-medium text-gray-300 hover:text-white px-1.5 sm:px-2 rounded-lg hover:bg-white/[0.05]"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={displayName}
                className="h-7 w-7 sm:h-6 sm:w-6 rounded-full object-cover border border-amber-400/40"
              />
            ) : (
              <div className="flex h-7 w-7 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-amber-400 text-[11px] sm:text-[10px] font-black text-black">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="hidden sm:inline font-bold max-w-[120px] truncate">{displayName}</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="hidden md:flex h-8 items-center gap-1.5 text-xs font-medium text-gray-400 hover:text-red-400 px-2 rounded-md hover:bg-red-500/10 transition"
            title={t.dashboardNav.logout}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{t.dashboardNav.logout}</span>
          </button>
        </div>
      </header>

      {/* MOBILE SLIDE-OVER DRAWER */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex h-[100dvh] w-[84vw] max-w-xs flex-col border-r border-white/[0.1] bg-[#0c0d13] shadow-2xl pt-safe pb-safe">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
              <Logo size="sm" showBadge={true} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* User summary card */}
            <div className="mx-3 mt-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 flex items-center gap-3">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={displayName}
                  className="h-10 w-10 rounded-xl object-cover border border-amber-400/40 shrink-0"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-sm font-black text-black">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">{displayName}</p>
                <p className="text-[11px] text-amber-400/90 font-mono truncate">@{displayUsername}</p>
              </div>
              <span className="shrink-0 rounded-md bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                {user.plan || 'STARTER'}
              </span>
            </div>

            {/* Mode Switcher */}
            <div className="mx-3 mt-3 grid grid-cols-2 gap-1 rounded-xl bg-black/60 p-1 border border-white/[0.08]">
              <Link
                href="/dashboard"
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold transition ${
                  !isStorageMode ? 'bg-amber-400 text-black' : 'text-gray-400'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{t.dashboardNav.photoSales}</span>
              </Link>
              <Link
                href="/dashboard/almacenamiento"
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold transition ${
                  isStorageMode ? 'bg-amber-400 text-black' : 'text-gray-400'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{t.dashboardNav.storage}</span>
              </Link>
            </div>

            {/* Nav Items */}
            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  'exact' in item && item.exact
                    ? pathname === item.href
                    : pathname?.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${
                      isActive
                        ? 'bg-amber-400/15 text-amber-400 font-bold border border-amber-400/25'
                        : 'text-gray-300 hover:bg-white/[0.04]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-gray-400'}`} />
                    <span>{t.dashboardNav[item.key]}</span>
                  </Link>
                );
              })}

              <div className="pt-2 mt-2 border-t border-white/[0.08] space-y-1">
                <Link
                  href={publicStoreHref}
                  target="_blank"
                  className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold text-gray-300 hover:bg-white/[0.04]"
                >
                  <span>{t.dashboardNav.myPage}</span>
                  <ExternalLink className="h-3.5 w-3.5 text-amber-400" />
                </Link>

                {user.role === 'ADMIN' && (
                  <Link
                    href="/portal-control-ft"
                    className="flex w-full items-center gap-2.5 rounded-xl bg-amber-400/10 border border-amber-400/30 px-3.5 py-2.5 text-xs font-bold text-amber-300"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    <span>Panel SuperAdmin</span>
                  </Link>
                )}
              </div>
            </nav>

            <div className="border-t border-white/[0.08] p-3 space-y-2">
              <Link
                href="/dashboard/planes"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-black"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.dashboardNav.upgradePlan}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/25 bg-red-500/10 py-2.5 text-xs font-bold text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t.dashboardNav.logout}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* 2. DASHBOARD BODY */}
      <div className="flex flex-1 overflow-x-clip">
        {/* Persistent Left Sidebar (Desktop/Tablet md+) */}
        <aside
          className={`hidden md:flex flex-col justify-between border-r border-white/[0.08] bg-[#0c0d13] transition-all duration-300 shrink-0 ${
            sidebarCollapsed ? 'w-16' : 'w-56 lg:w-60'
          }`}
        >
          <div className="p-3">
            <div className="flex items-center justify-between px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-gray-400">
              {!sidebarCollapsed && <span>{t.dashboardNav.photographer}</span>}
              <button
                type="button"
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
                const isActive =
                  'exact' in item && item.exact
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
        <main className="flex-1 min-w-0 overflow-y-auto bg-[#090a0f] px-3.5 pt-4 pb-24 sm:p-6 md:pb-8 lg:p-8">
          <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">{children}</div>
        </main>
      </div>

      {/* 4. MOBILE IPHONE BOTTOM TAB BAR */}
      <nav
        aria-label="Navegación móvil del fotógrafo"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.08] bg-[#0c0d13]/95 backdrop-blur-xl pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          <Link
            href="/dashboard"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              pathname === '/dashboard' ? 'text-amber-400' : 'text-gray-400'
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>{t.dashboardNav.summary}</span>
          </Link>

          <Link
            href="/dashboard/eventos"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              pathname?.startsWith('/dashboard/eventos') ? 'text-amber-400' : 'text-gray-400'
            }`}
          >
            <Calendar className="h-5 w-5" />
            <span>{t.dashboardNav.events}</span>
          </Link>

          <Link
            href="/dashboard/ventas"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              pathname?.startsWith('/dashboard/ventas') ? 'text-amber-400' : 'text-gray-400'
            }`}
          >
            <CreditCard className="h-5 w-5" />
            <span>{t.dashboardNav.sales}</span>
          </Link>

          <Link
            href="/dashboard/almacenamiento"
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              pathname?.startsWith('/dashboard/almacenamiento') ? 'text-amber-400' : 'text-gray-400'
            }`}
          >
            <HardDrive className="h-5 w-5" />
            <span className="truncate max-w-[68px]">Espacio</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
              isMoreSection || mobileMenuOpen ? 'text-amber-400' : 'text-gray-400'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span>Más</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

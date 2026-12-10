'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  TrendingUp,
  Users,
  HardDrive,
  KeyRound,
  ShoppingBag,
  ShieldCheck,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  Menu,
  X,
} from 'lucide-react';
import Logo from '@/components/Logo';
import { useAuth } from '@/context/AuthContext';

const ADMIN_NAV = [
  { href: '/portal-control-ft', label: 'Resumen y KPIs', shortLabel: 'KPIs', icon: TrendingUp, exact: true },
  { href: '/portal-control-ft/usuarios', label: 'Usuarios y Baneos', shortLabel: 'Usuarios', icon: Users },
  { href: '/portal-control-ft/almacenamiento', label: 'Almacenamiento', shortLabel: 'Spaces', icon: HardDrive },
  { href: '/portal-control-ft/configuracion', label: 'API Keys y Fees', shortLabel: 'Keys', icon: KeyRound },
  { href: '/portal-control-ft/ventas', label: 'Órdenes y Eventos', shortLabel: 'Ventas', icon: ShoppingBag },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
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
    if (!isLoading) {
      if (!user) {
        router.replace(`/login?redirect=${encodeURIComponent(pathname || '/portal-control-ft')}`);
      } else if (user.role !== 'ADMIN') {
        router.replace('/dashboard');
      }
    }
  }, [user, isLoading, router, pathname]);

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090a0f] text-gray-400">
        <div className="text-center space-y-3">
          <Logo size="lg" showBadge={true} />
          <div className="flex items-center justify-center gap-2 text-xs text-amber-400 font-semibold">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            <span>Verificando sesión SuperAdmin...</span>
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    await logout();
    router.push('/login');
  };

  return (
    <div className="min-h-[100dvh] bg-[#090a0f] text-gray-100 flex flex-col font-sans">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-white/[0.08] bg-[#0c0d13]/95 px-3 sm:px-4 backdrop-blur-md">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menú SuperAdmin"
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

          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2 sm:px-2.5 py-0.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-red-300">
            <ShieldCheck className="h-3 w-3" />
            <span>Admin</span>
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden lg:inline text-xs text-gray-400 font-mono">{user.email}</span>
          <Link
            href="/dashboard"
            className="hidden sm:flex h-8 items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-2.5 text-xs font-semibold text-gray-200 hover:bg-white/[0.08]"
          >
            <span>Panel Fotógrafo</span>
            <ExternalLink className="h-3 w-3 text-gray-400" />
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex h-8 items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 text-xs font-bold text-red-300 hover:bg-red-500/20 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative flex h-[100dvh] w-[84vw] max-w-xs flex-col border-r border-white/[0.1] bg-[#0c0d13] shadow-2xl pt-safe pb-safe">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Logo size="sm" showBadge={false} />
                <span className="rounded-full border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-[9px] font-black uppercase text-red-300">
                  SuperAdmin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-gray-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mx-3 mt-3 rounded-xl border border-red-500/20 bg-red-500/[0.07] p-3">
              <p className="text-xs font-bold text-white truncate">{user.name}</p>
              <p className="text-[11px] text-gray-400 font-mono truncate">{user.email}</p>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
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
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div className="pt-2 mt-2 border-t border-white/[0.08]">
                <Link
                  href="/dashboard"
                  className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold text-gray-300 hover:bg-white/[0.04]"
                >
                  <span>Ir al Panel Fotógrafo</span>
                  <ExternalLink className="h-3.5 w-3.5 text-amber-400" />
                </Link>
              </div>
            </nav>

            <div className="border-t border-white/[0.08] p-3 space-y-2.5">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 text-[10px] text-gray-400">
                <span className="font-bold text-gray-200 block">Ruta protegida</span>
                Cifrado AES-256-GCM activo para API Keys.
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 py-2.5 text-xs font-bold text-red-300"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Body with Sidebar */}
      <div className="flex flex-1 overflow-x-clip">
        <aside
          className={`hidden md:flex flex-col justify-between border-r border-white/[0.08] bg-[#0c0d13] transition-all duration-300 shrink-0 ${
            sidebarCollapsed ? 'w-16' : 'w-56 lg:w-64'
          }`}
        >
          <div className="p-3">
            <div className="flex items-center justify-between px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-red-400">
              {!sidebarCollapsed && <span>Control Global</span>}
              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="rounded p-1 text-gray-400 hover:bg-white/[0.08] hover:text-white"
                title={sidebarCollapsed ? 'Expandir' : 'Colapsar'}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            </div>

            <nav className="mt-2 space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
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
                    {!sidebarCollapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="p-3 border-t border-white/[0.08]">
            {!sidebarCollapsed && (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] text-gray-400">
                <p className="font-bold text-gray-200">Ruta protegida</p>
                <p className="mt-0.5 text-[10px] text-gray-500">
                  Cifrado AES-256-GCM activo para API Keys.
                </p>
              </div>
            )}
          </div>
        </aside>

        <main className="flex-1 min-w-0 overflow-y-auto bg-[#090a0f] px-3.5 pt-4 pb-24 sm:p-6 md:pb-8 lg:p-8">
          <div className="mx-auto max-w-6xl space-y-5 sm:space-y-6">{children}</div>
        </main>
      </div>

      {/* Mobile iPhone Bottom Tab Bar (all 5 SuperAdmin sections) */}
      <nav
        aria-label="Navegación móvil SuperAdmin"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.08] bg-[#0c0d13]/95 backdrop-blur-xl pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact
              ? pathname === item.href
              : pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
                  isActive ? 'text-amber-400' : 'text-gray-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

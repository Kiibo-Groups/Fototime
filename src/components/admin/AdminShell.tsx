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
} from 'lucide-react';
import Logo from '@/components/Logo';
import { useAuth } from '@/context/AuthContext';

const ADMIN_NAV = [
  { href: '/portal-control-ft', label: 'Resumen y KPIs', icon: TrendingUp, exact: true },
  { href: '/portal-control-ft/usuarios', label: 'Usuarios y Baneos', icon: Users },
  { href: '/portal-control-ft/almacenamiento', label: 'Almacenamiento', icon: HardDrive },
  { href: '/portal-control-ft/configuracion', label: 'API Keys y Fees', icon: KeyRound },
  { href: '/portal-control-ft/ventas', label: 'Órdenes y Eventos', icon: ShoppingBag },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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

  return (
    <div className="min-h-screen bg-[#090a0f] text-gray-100 flex flex-col font-sans">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b border-white/[0.08] bg-[#0c0d13]/95 px-4 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center">
            <Logo size="sm" showBadge={true} />
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-red-300">
            <ShieldCheck className="h-3 w-3" /> SuperAdmin
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden md:inline text-xs text-gray-400 font-mono">{user.email}</span>
          <Link
            href="/dashboard"
            className="hidden sm:flex h-8 items-center gap-1 rounded-md border border-white/[0.1] bg-white/[0.04] px-2.5 text-xs font-semibold text-gray-200 hover:bg-white/[0.08]"
          >
            <span>Panel Fotógrafo</span>
            <ExternalLink className="h-3 w-3 text-gray-400" />
          </Link>
          <button
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
            className="flex h-8 items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 text-xs font-bold text-red-300 hover:bg-red-500/20 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </header>

      {/* Body with Sidebar */}
      <div className="flex flex-1 overflow-hidden">
        <aside
          className={`flex flex-col justify-between border-r border-white/[0.08] bg-[#0c0d13] transition-all duration-300 ${
            sidebarCollapsed ? 'w-16' : 'w-56 sm:w-64'
          }`}
        >
          <div className="p-3">
            <div className="flex items-center justify-between px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-red-400">
              {!sidebarCollapsed && <span>Control Global</span>}
              <button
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

        <main className="flex-1 overflow-y-auto bg-[#090a0f] p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}

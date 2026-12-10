'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ShoppingBag,
  Sparkles,
  User,
  Search,
  LogIn,
  Globe,
  LogOut,
  Menu,
  X,
  CreditCard,
  ShieldCheck,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useTranslation } from '@/i18n/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import Logo from '@/components/Logo';

export default function Navbar() {
  const pathname = usePathname();
  const { items, toggleCart, formatCurrency, total } = useCart();
  const { language, toggleLanguage, t } = useTranslation();
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile menu when navigating
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const dashboardHref = user
    ? user.role === 'ADMIN'
      ? '/portal-control-ft'
      : '/dashboard'
    : '/login?redirect=/dashboard';

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-white/[0.08] bg-[#090a0f]/95 backdrop-blur-xl pt-safe">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          {/* Brand with Logo (compact on small iPhones) */}
          <Link href="/" className="group flex items-center shrink-0">
            <span className="sm:hidden">
              <Logo size="sm" showBadge={true} />
            </span>
            <span className="hidden sm:inline-flex">
              <Logo size="md" showBadge={true} />
            </span>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden items-center gap-1 md:flex">
            <Link
              href="/explorar"
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-gray-300 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              <Search className="h-4 w-4 text-gray-400" />
              {t.nav.explore}
            </Link>
            <Link
              href="/#precios"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-gray-300 transition-colors hover:bg-white/[0.05] hover:text-white"
            >
              {t.nav.pricing}
            </Link>
            <Link
              href={dashboardHref}
              className="flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium text-amber-400/90 transition-colors hover:bg-amber-500/10 hover:text-amber-300"
            >
              <Sparkles className="h-4 w-4" />
              {user?.role === 'ADMIN' ? 'SuperAdmin' : t.nav.dashboard}
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Language Switcher Pill (desktop/tablet; also inside mobile drawer) */}
            <button
              onClick={toggleLanguage}
              title={language === 'es' ? 'Switch to English' : 'Cambiar a Español'}
              className="hidden sm:flex h-9 items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.03] px-2.5 text-[11px] font-bold tracking-wider text-gray-300 transition hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-white"
            >
              <Globe className="h-3.5 w-3.5 text-amber-400" />
              <span className={language === 'es' ? 'text-amber-400 font-extrabold' : 'text-gray-400'}>ES</span>
              <span className="text-gray-600">/</span>
              <span className={language === 'en' ? 'text-amber-400 font-extrabold' : 'text-gray-400'}>EN</span>
            </button>

            {/* Cart Button (44px friendly touch target) */}
            <button
              onClick={toggleCart}
              aria-label="Abrir carrito"
              className="relative flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.03] px-2.5 sm:px-3 text-sm font-medium text-gray-200 transition-all hover:border-amber-500/40 hover:bg-white/[0.06] active:scale-95"
            >
              <ShoppingBag className="h-4 w-4 text-amber-400" />
              {items.length > 0 ? (
                <span className="hidden sm:flex items-center gap-1.5 text-xs font-bold text-amber-400">
                  <span>{items.length}</span>
                  <span>({formatCurrency(total)})</span>
                </span>
              ) : (
                <span className="hidden sm:inline text-xs">{t.nav.cart}</span>
              )}
              {items.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-black text-black">
                  {items.length}
                </span>
              )}
            </button>

            {/* Desktop Authentication State */}
            {user ? (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  href={user.role === 'ADMIN' ? '/portal-control-ft' : '/dashboard'}
                  className="flex h-10 items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-bold text-amber-300 hover:bg-amber-500/20 transition"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-6 w-6 rounded-full object-cover border border-amber-400/40"
                    />
                  ) : (
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-black">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="max-w-[110px] truncate">{user.name}</span>
                </Link>

                <button
                  onClick={logout}
                  title="Cerrar sesión"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] text-gray-400 hover:text-red-400 hover:border-red-500/30 transition"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <Link
                  href="/login"
                  className="flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 text-xs font-semibold text-gray-300 transition-all hover:bg-white/[0.08] hover:text-white"
                >
                  <LogIn className="h-3.5 w-3.5 text-gray-400" />
                  <span>{t.nav.login}</span>
                </Link>

                <Link
                  href="/registro"
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 text-sm font-bold text-black shadow-lg shadow-amber-500/20 transition-all hover:brightness-110 active:scale-95"
                >
                  <User className="h-3.5 w-3.5 stroke-[2.5]" />
                  <span>{t.nav.sellPhotos}</span>
                </Link>
              </div>
            )}

            {/* Mobile Primary Quick CTA + Hamburger Button */}
            {!user && (
              <Link
                href="/login"
                className="flex md:hidden h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-bold text-black active:scale-95 transition"
              >
                <LogIn className="h-3.5 w-3.5 stroke-[2.5]" />
                <span>Entrar</span>
              </Link>
            )}

            {user && (
              <Link
                href={user.role === 'ADMIN' ? '/portal-control-ft' : '/dashboard'}
                aria-label="Ir a mi panel"
                className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-7 w-7 rounded-full object-cover border border-amber-400/50"
                  />
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-xs font-black text-black">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              className="flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-gray-200 active:scale-95 transition"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Full-Height Slide Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative ml-auto flex h-[100dvh] w-[84%] max-w-xs flex-col border-l border-white/[0.1] bg-[#0c0d13] shadow-2xl pt-safe pb-safe">
            <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
              <Logo size="sm" showBadge={true} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-gray-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {user && (
                <div className="mb-4 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5 flex items-center gap-3">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-10 w-10 rounded-full object-cover border border-amber-400/50"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-black">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-white">{user.name}</p>
                    <p className="truncate text-[11px] text-amber-300/90">{user.email}</p>
                  </div>
                </div>
              )}

              <Link
                href="/explorar"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-gray-200 hover:bg-white/[0.06] active:bg-white/[0.1]"
              >
                <Search className="h-4 w-4 text-amber-400" />
                <span>{t.nav.explore}</span>
              </Link>

              <Link
                href="/#precios"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-gray-200 hover:bg-white/[0.06] active:bg-white/[0.1]"
              >
                <CreditCard className="h-4 w-4 text-amber-400" />
                <span>{t.nav.pricing}</span>
              </Link>

              <Link
                href={dashboardHref}
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-12 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/20"
              >
                {user?.role === 'ADMIN' ? (
                  <ShieldCheck className="h-4 w-4 text-red-400" />
                ) : (
                  <Sparkles className="h-4 w-4 text-amber-400" />
                )}
                <span>{user?.role === 'ADMIN' ? 'Panel SuperAdmin' : t.nav.dashboard}</span>
              </Link>

              <div className="pt-3 border-t border-white/[0.08]">
                <button
                  onClick={toggleLanguage}
                  className="flex h-11 w-full items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 text-xs font-bold text-gray-200"
                >
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-amber-400" />
                    <span>{language === 'es' ? 'Idioma: Español' : 'Language: English'}</span>
                  </span>
                  <span className="text-amber-400">{language === 'es' ? 'ES / EN' : 'EN / ES'}</span>
                </button>
              </div>
            </div>

            <div className="border-t border-white/[0.08] p-4 space-y-2.5">
              {user ? (
                <button
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await logout();
                  }}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 text-sm font-bold text-red-300 active:scale-95 transition"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Cerrar sesión</span>
                </button>
              ) : (
                <>
                  <Link
                    href="/registro"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-sm font-bold text-black shadow-lg active:scale-95 transition"
                  >
                    <User className="h-4 w-4 stroke-[2.5]" />
                    <span>{t.nav.sellPhotos}</span>
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] text-xs font-semibold text-gray-200"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{t.nav.login}</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

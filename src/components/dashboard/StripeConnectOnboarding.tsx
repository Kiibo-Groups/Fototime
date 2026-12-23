'use client';

import React, { useState, useEffect, useCallback } from 'react';
import type { StripeConnectInstance } from '@stripe/connect-js';
import { loadConnectAndInitialize } from '@stripe/connect-js/pure';
import {
  ConnectComponentsProvider,
  ConnectAccountOnboarding,
  ConnectNotificationBanner,
} from '@stripe/react-connect-js';
import {
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Loader2,
} from 'lucide-react';

interface ReadinessData {
  accountId: string;
  country: string | null;
  transfersStatus: string;
  isReady: boolean;
  requirementsStatus: string | null;
  requirementsDue: Array<{
    description: string;
    status: string;
    errorCode?: string;
  }>;
  statusDetails: Array<{ code: string; resolution: string }>;
}

interface StatusPayload {
  connected: boolean;
  stripeConfigured: boolean;
  publishableKey: string | null;
  readiness: ReadinessData | null;
  lastPayoutError: string | null;
}

interface StripeConnectOnboardingProps {
  onStatusSynced?: () => void;
  compact?: boolean;
}

export default function StripeConnectOnboarding({
  onStatusSynced,
  compact = false,
}: StripeConnectOnboardingProps) {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [country, setCountry] = useState<'MX' | 'US'>('MX');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [openingExpress, setOpeningExpress] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectInstance, setConnectInstance] = useState<StripeConnectInstance | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/stripe/connect/status', {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo consultar el estado de Stripe Connect.');
      }
      setStatus(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error consultando Stripe Connect.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Initialize Connect.js embedded instance once we have a connected account & sandbox publishable key
  useEffect(() => {
    if (!status?.connected || !status.stripeConfigured || !status.publishableKey) {
      setConnectInstance(null);
      return;
    }

    const publishableKey = status.publishableKey;
    const instance = loadConnectAndInitialize({
      publishableKey,
      fetchClientSecret: async () => {
        const res = await fetch('/api/stripe/connect/account-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ country }),
        });
        const data = await res.json();
        if (!res.ok || !data.clientSecret) {
          throw new Error(data.error || 'Error obteniendo client_secret de Account Session.');
        }
        return data.clientSecret;
      },
      appearance: {
        overlays: 'dialog',
        variables: {
          colorPrimary: '#f59e0b',
          colorBackground: '#11131a',
          colorText: '#f3f4f6',
          colorSecondaryText: '#9ca3af',
          colorBorder: '#272b3a',
          colorDanger: '#f87171',
          buttonPrimaryColorBackground: '#f59e0b',
          buttonPrimaryColorText: '#090a0f',
          formBackgroundColor: '#090a0f',
          formHighlightColorBorder: '#f59e0b',
          borderRadius: '12px',
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        },
      },
    });

    setConnectInstance(instance);
  }, [status?.connected, status?.stripeConfigured, status?.publishableKey, country]);

  const handleStartConnect = async () => {
    setError(null);
    setCreatingAccount(true);
    try {
      const res = await fetch('/api/stripe/connect/account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ country }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo iniciar la cuenta de Stripe Connect.');
      }
      await fetchStatus();
      setShowOnboarding(true);
      onStatusSynced?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al crear cuenta Stripe Connect.');
    } finally {
      setCreatingAccount(false);
    }
  };

  const handleOpenExpressDashboard = async () => {
    setError(null);
    setOpeningExpress(true);
    try {
      const res = await fetch('/api/stripe/connect/express-login', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'No se pudo abrir el Express Dashboard.');
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error abriendo Express Dashboard.');
    } finally {
      setOpeningExpress(false);
    }
  };

  const readiness = status?.readiness;
  const isReady = Boolean(readiness?.isReady);
  const transfersStatus = readiness?.transfersStatus || 'inactive';
  const hasOutstandingRequirements =
    Boolean(readiness?.requirementsDue && readiness.requirementsDue.length > 0) ||
    (Boolean(status?.connected) && !isReady);

  if (loading && !status) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 text-xs text-gray-400 flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
        <span>Consultando estado de Stripe Connect (Accounts v2)...</span>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-indigo-500/25 bg-gradient-to-b from-indigo-500/[0.07] via-[#11131a] to-[#0e1017] p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-300">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-white">
                Stripe Connect — Cobros con Tarjeta y Transferencias
              </h2>
              {isReady ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Activo (stripe_transfers: active)
                </span>
              ) : status?.connected ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  <AlertTriangle className="h-3 w-3" /> {transfersStatus.toUpperCase()}
                </span>
              ) : (
                <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[10px] font-semibold text-gray-400">
                  Sin vincular
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
              Recibe transferencias automáticas de tus ventas con tarjeta mediante{' '}
              <strong className="text-gray-200">Stripe Connect (Accounts v2 + Express Dashboard)</strong>.
              Fototime cubre las comisiones de procesamiento de Stripe y liquida tu parte al instante.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchStatus}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs font-semibold text-gray-300 hover:bg-white/[0.08] hover:text-white transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar estado</span>
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!status?.stripeConfigured && (
        <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs text-amber-200">
          <p className="font-bold text-amber-300">Stripe Sandbox aún no configurado en el servidor</p>
          <p className="mt-1 text-[11px] text-gray-300">
            Agrega <code className="text-amber-300">STRIPE_SECRET_KEY=sk_test_...</code> y{' '}
            <code className="text-amber-300">NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...</code> en{' '}
            <code>.env</code> (o en SuperAdmin) para activar el onboarding embebido.
          </p>
        </div>
      )}

      {/* Payout Failure Alert from payout.failed webhook */}
      {status?.lastPayoutError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/15 p-3.5 text-xs text-red-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <div>
            <p className="font-bold text-red-300">Último depósito bancario fallido (payout.failed)</p>
            <p className="mt-0.5 text-[11px]">{status.lastPayoutError}</p>
          </div>
        </div>
      )}

      {/* Embedded Stripe Connect Notification Banner (always mounted when account is connected) */}
      {connectInstance && status?.connected && (
        <ConnectComponentsProvider connectInstance={connectInstance}>
          <div className="rounded-xl overflow-hidden">
            <ConnectNotificationBanner
              onLoadError={({ error: loadErr }) => {
                console.warn('Stripe notification_banner load error:', loadErr);
              }}
            />
          </div>

          {/* Embedded Account Onboarding Component */}
          {showOnboarding && (
            <div className="rounded-2xl border border-amber-400/30 bg-[#0c0e14] p-3 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" /> Verificación Embebida de Stripe Connect
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowOnboarding(false);
                    fetchStatus();
                    onStatusSynced?.();
                  }}
                  className="text-[11px] font-semibold text-gray-400 hover:text-white"
                >
                  Ocultar
                </button>
              </div>

              <ConnectAccountOnboarding
                onExit={() => {
                  setShowOnboarding(false);
                  fetchStatus();
                  onStatusSynced?.();
                }}
                onLoadError={({ error: loadErr }) => {
                  setError(loadErr?.message || 'Error cargando el formulario embebido de Stripe.');
                }}
              />
            </div>
          )}
        </ConnectComponentsProvider>
      )}

      {/* State A: Seller hasn't created a v2 Connected Account yet */}
      {!status?.connected && status?.stripeConfigured && (
        <div className="rounded-xl border border-white/[0.08] bg-black/30 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs items-end">
            <div>
              <label className="block text-gray-300 font-semibold mb-1">
                País de tu cuenta bancaria / fiscal
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value as 'MX' | 'US')}
                className="w-full rounded-xl border border-white/[0.1] bg-black/50 px-3 py-2.5 text-white"
              >
                <option value="MX">🇲🇽 México (MX)</option>
                <option value="US">🇺🇸 Estados Unidos (US — pruebas Sandbox)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleStartConnect}
              disabled={creatingAccount}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-black hover:bg-amber-300 active:scale-[0.99] transition disabled:opacity-50"
            >
              {creatingAccount ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creando cuenta v2...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Activar Stripe Connect ahora</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-gray-400">
            Completarás tu verificación directamente aquí sin salir de Fototime.mx. Tus pagos se habilitarán automáticamente cuando{' '}
            <code className="text-amber-300">stripe_transfers</code> pase a <strong className="text-emerald-300">active</strong>.
          </p>
        </div>
      )}

      {/* State B: Account exists — show details, outstanding requirements & Express Dashboard link */}
      {status?.connected && readiness && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3">
              <span className="text-[10px] font-bold uppercase text-gray-400">Cuenta Conectada</span>
              <p className="mt-1 font-mono text-xs font-bold text-white truncate">
                {readiness.accountId}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3">
              <span className="text-[10px] font-bold uppercase text-gray-400">
                Capacidad stripe_transfers
              </span>
              <p
                className={`mt-1 font-bold text-xs uppercase ${
                  isReady ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {transfersStatus}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-black/30 p-3">
              <span className="text-[10px] font-bold uppercase text-gray-400">Requisitos</span>
              <p className="mt-1 font-bold text-xs text-gray-200">
                {readiness.requirementsDue.length === 0
                  ? 'Al día ✓'
                  : `${readiness.requirementsDue.length} pendiente(s)`}
              </p>
            </div>
          </div>

          {!compact && readiness.requirementsDue.length > 0 && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-xs space-y-1.5">
              <p className="font-bold text-amber-300">
                Requisitos pendientes para habilitar / mantener transferencias:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-gray-200">
                {readiness.requirementsDue.slice(0, 5).map((reqItem, idx) => (
                  <li key={idx}>
                    {reqItem.description}{' '}
                    <span className="text-amber-300/90 font-mono">({reqItem.status})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {(hasOutstandingRequirements || !showOnboarding) && status.stripeConfigured && (
              <button
                type="button"
                onClick={() => setShowOnboarding((prev) => !prev)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                  hasOutstandingRequirements
                    ? 'bg-amber-400 text-black hover:bg-amber-300'
                    : 'border border-white/[0.12] bg-white/[0.05] text-gray-200 hover:bg-white/[0.1]'
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {showOnboarding
                    ? 'Cerrar formulario embebido'
                    : hasOutstandingRequirements
                    ? 'Completar verificación en Stripe'
                    : 'Revisar datos de verificación'}
                </span>
              </button>
            )}

            {status.stripeConfigured && (
              <button
                type="button"
                onClick={handleOpenExpressDashboard}
                disabled={openingExpress}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/15 px-4 py-2.5 text-xs font-bold text-indigo-200 hover:bg-indigo-500/25 transition disabled:opacity-50"
              >
                <span>{openingExpress ? 'Abriendo...' : 'Abrir Express Dashboard'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

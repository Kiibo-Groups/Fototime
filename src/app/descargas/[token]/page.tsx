'use client';

import React, { use, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  CheckCircle2,
  Clock,
  Download,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  ArrowLeft,
  Archive,
} from 'lucide-react';
import { useTranslation } from '@/i18n/LanguageContext';

interface OrderItemView {
  photoId: string;
  previewUrl: string;
  dorsal: string | null;
  width: number;
  height: number;
  unitPrice: number;
  downloadUrl: string | null;
}

interface OrderView {
  id: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  customerName: string;
  customerEmail: string;
  totalAmount: number;
  discountAmount: number;
  gateway: string;
  downloadToken: string;
  createdAt: string;
  sandboxModeAvailable: boolean;
  event: {
    id: string;
    title: string;
    slug: string;
    location: string;
  };
  items: OrderItemView[];
}

export default function DownloadsPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const { t } = useTranslation();
  const [order, setOrder] = useState<OrderView | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.downloads.orderNotFoundDesc);
        return;
      }
      setOrder(data.order);
    } catch {
      setError(t.downloads.orderNotFoundDesc);
    } finally {
      setLoading(false);
    }
  }, [token, t.downloads.orderNotFoundDesc]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // Auto-poll briefly for Stripe webhook confirmation right after PaymentElement redirect/confirm
  useEffect(() => {
    if (!order || order.status !== 'PENDING' || order.gateway !== 'stripe') return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (attempts > 12) {
        clearInterval(timer);
        return;
      }
      loadOrder();
    }, 2500);
    return () => clearInterval(timer);
  }, [order, loadOrder]);

  const handleConfirmSandbox = async () => {
    setConfirming(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(token)}/confirm-sandbox`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      await loadOrder();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setConfirming(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          <span>{t.common.loading}</span>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-red-400 mb-3" />
        <h1 className="font-display text-2xl font-bold text-white">{t.downloads.orderNotFound}</h1>
        <p className="mt-2 text-xs text-gray-400">{error || t.downloads.orderNotFoundDesc}</p>
        <Link
          href="/explorar"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-black"
        >
          <ArrowLeft className="h-4 w-4" /> {t.downloads.exploreMore}
        </Link>
      </div>
    );
  }

  const isPaid = order.status === 'PAID';

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:py-14 pb-safe sm:px-6 lg:px-8">
      <div
        className={`rounded-2xl sm:rounded-3xl border p-5 sm:p-10 shadow-2xl ${
          isPaid
            ? 'border-emerald-500/30 bg-gradient-to-b from-emerald-500/10 via-[#11131a] to-[#090a0f]'
            : 'border-amber-500/30 bg-gradient-to-b from-amber-500/10 via-[#11131a] to-[#090a0f]'
        }`}
      >
        <div className="text-center">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border ${
              isPaid
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
            }`}
          >
            {isPaid ? <CheckCircle2 className="h-10 w-10" /> : <Clock className="h-10 w-10" />}
          </div>

          <span
            className={`mt-5 inline-block rounded-full px-3 py-1 text-xs font-bold ${
              isPaid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {isPaid ? t.downloads.paidBadge : t.downloads.pendingBadge}
          </span>

          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-extrabold text-white">
            {isPaid ? t.downloads.paidTitle : t.downloads.pendingTitle}
          </h1>

          <p className="mx-auto mt-2 max-w-lg text-xs text-gray-300 leading-relaxed">
            {t.downloads.eventLabel}: <strong className="text-white">{order.event.title}</strong> ·{' '}
            {t.downloads.totalLabel}:{' '}
            <strong className="text-amber-400">${order.totalAmount.toLocaleString('es-MX')} MXN</strong>
          </p>

          {isPaid && order.items.length > 0 && (
            <div className="mt-6">
              <a
                href={`/api/download/${encodeURIComponent(order.downloadToken)}/zip`}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-3.5 sm:py-3 text-xs sm:text-sm font-black text-black shadow-lg shadow-amber-500/20 hover:brightness-110 active:scale-95 transition"
              >
                <Archive className="h-4 w-4 stroke-[2.4]" />
                <span>
                  {t.downloads.downloadAllZip} ({order.items.length})
                </span>
              </a>
            </div>
          )}
        </div>

        {/* Sandbox Simulator Box when MP credentials aren't configured yet */}
        {!isPaid && order.sandboxModeAvailable && (
          <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-5 text-center space-y-3">
            <p className="text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5">
              <Sparkles className="h-4 w-4" /> {t.downloads.sandboxModeTitle}
            </p>
            <p className="text-[11px] text-gray-300">{t.downloads.sandboxModeDesc}</p>
            <button
              onClick={handleConfirmSandbox}
              disabled={confirming}
              className="rounded-xl bg-amber-400 px-6 py-2.5 text-xs font-bold text-black hover:bg-amber-300 transition disabled:opacity-50"
            >
              {confirming ? t.common.loading : t.downloads.sandboxApproveBtn}
            </button>
          </div>
        )}

        {/* Items List */}
        <div className="mt-8 space-y-3">
          {order.items.map((item, idx) => (
            <div
              key={item.photoId}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3"
            >
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-16 overflow-hidden rounded-lg bg-black shrink-0">
                  <Image src={item.previewUrl} alt="Foto" fill className="object-cover" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">
                    #{idx + 1} {item.dorsal ? `(Dorsal #${item.dorsal})` : ''}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {item.width}×{item.height} px • HD DigitalOcean Spaces
                  </p>
                </div>
              </div>

              {isPaid && item.downloadUrl ? (
                <a
                  href={item.downloadUrl}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2.5 sm:py-2 text-xs font-bold text-black hover:bg-amber-400 active:scale-95 transition"
                >
                  <Download className="h-3.5 w-3.5" /> {t.downloads.downloadSingle}
                </a>
              ) : (
                <span className="rounded-lg border border-white/[0.1] px-3 py-1.5 text-center text-[11px] text-gray-400">
                  {t.downloads.lockedNote}
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/[0.08] pt-5 text-xs">
          <div className="flex items-start sm:items-center gap-1.5 text-gray-400 min-w-0">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5 sm:mt-0" />
            <span className="break-all">
              {t.downloads.permanentLink} {order.customerEmail}
            </span>
          </div>

          <Link href="/explorar" className="font-bold text-amber-400 hover:underline shrink-0">
            {t.downloads.exploreMore} →
          </Link>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Lock,
  ArrowLeft,
  Mail,
  Sparkles,
  Zap,
  Tag,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import StripePaymentForm from '@/components/StripePaymentForm';

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    runnerPack,
    isRunnerPackApplied,
    subtotal,
    discount,
    total,
    discountPercent,
    clearCart,
    formatCurrency,
  } = useCart();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'mercadopago' | 'stripe'>('mercadopago');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stripeSession, setStripeSession] = useState<{
    clientSecret: string;
    publishableKey: string;
    downloadToken: string;
    orderId: string;
  } | null>(null);

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountPct: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const couponDiscountAmount = appliedCoupon
    ? Math.round((total * appliedCoupon.discountPct) / 100)
    : 0;
  const finalTotal = Math.max(1, total - couponDiscountAmount);

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || items.length === 0) return;
    setCouponError(null);
    setValidatingCoupon(true);

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponInput.trim(),
          eventId: items[0].event.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Cupón no válido.');
        return;
      }
      setAppliedCoupon({ code: data.coupon.code, discountPct: data.coupon.discountPct });
    } catch {
      setCouponError('Error al validar cupón.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || items.length === 0) return;

    setError(null);
    setIsProcessing(true);

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          photoIds: items.map((i) => i.photo.id),
          couponCode: appliedCoupon?.code,
          gateway: paymentMethod,
          runnerPack:
            isRunnerPackApplied && runnerPack
              ? {
                  eventId: runnerPack.eventId,
                  matchType: runnerPack.matchType,
                  matchValue: runnerPack.matchValue,
                }
              : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo procesar tu orden.');
      }

      if (data.mode === 'stripe_elements' && data.clientSecret && data.publishableKey) {
        setStripeSession({
          clientSecret: data.clientSecret,
          publishableKey: data.publishableKey,
          downloadToken: data.downloadToken,
          orderId: data.orderId,
        });
        setIsProcessing(false);
        return;
      }

      clearCart();

      if (data.checkoutUrl && data.checkoutUrl.startsWith('http')) {
        window.location.href = data.checkoutUrl;
      } else {
        router.push(data.checkoutUrl || `/descargas/${data.downloadToken}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al conectar con la pasarela.');
      setIsProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:py-12 pb-safe sm:px-6 lg:px-8">
      <Link
        href="/explorar"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white transition mb-5 sm:mb-6"
      >
        <ArrowLeft className="h-4 w-4" /> Volver a la galería
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:gap-10 lg:grid-cols-12">
        {/* Left Form */}
        <div className="lg:col-span-7">
          <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
            Finalizar Compra
          </h1>
          <p className="mt-1 text-xs text-gray-400">
            Sin registros forzados. Solo tus datos de contacto para enviarte las fotos originales.
          </p>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {stripeSession ? (
            <div className="mt-5 sm:mt-6 rounded-2xl border border-amber-400/30 bg-[#11131a] p-4 sm:p-6 space-y-4">
              <div className="border-b border-white/[0.08] pb-3">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-amber-400" /> Completa tu pago con tarjeta (Stripe)
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Orden <span className="font-mono text-gray-300">{stripeSession.orderId.slice(0, 8)}</span> ·{' '}
                  {email}
                </p>
              </div>
              <StripePaymentForm
                publishableKey={stripeSession.publishableKey}
                clientSecret={stripeSession.clientSecret}
                totalLabel={formatCurrency(finalTotal)}
                downloadToken={stripeSession.downloadToken}
                onSuccess={() => {
                  const targetToken = stripeSession.downloadToken;
                  clearCart();
                  router.push(`/descargas/${encodeURIComponent(targetToken)}`);
                }}
                onCancel={() => setStripeSession(null)}
              />
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="mt-5 sm:mt-6 space-y-5 sm:space-y-6">
            {/* Contact Details */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Mail className="h-4 w-4 text-amber-500" /> Datos de Entrega
              </h2>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Nombre Completo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Carlos Mendoza"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-gray-400 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Correo Electrónico (Para recibir tus enlaces de descarga) *
                </label>
                <input
                  type="email"
                  required
                  placeholder="tu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-gray-400 focus:border-amber-500/60 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  WhatsApp (Para aviso inmediato en México)
                </label>
                <div className="flex">
                  <span className="inline-flex items-center rounded-l-xl border border-r-0 border-white/[0.1] bg-white/[0.04] px-3 text-xs text-gray-400">
                    🇲🇽 +52
                  </span>
                  <input
                    type="tel"
                    placeholder="55 1234 5678"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-r-xl border border-white/[0.1] bg-black/40 px-3.5 py-2.5 text-xs text-white placeholder-gray-400 focus:border-amber-500/60 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 space-y-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-amber-500" /> Método de Pago
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  onClick={() => setPaymentMethod('mercadopago')}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition ${
                    paymentMethod === 'mercadopago'
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'mercadopago'}
                      onChange={() => setPaymentMethod('mercadopago')}
                      className="accent-amber-500"
                    />
                    <div>
                      <p className="text-xs font-bold text-white">Mercado Pago México</p>
                      <p className="text-[10px] text-gray-400">Tarjetas, Débito, SPEI, OXXO Pay</p>
                    </div>
                  </div>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-400">
                    MXN
                  </span>
                </label>

                <label
                  onClick={() => setPaymentMethod('stripe')}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border p-4 transition ${
                    paymentMethod === 'stripe'
                      ? 'border-amber-500 bg-amber-500/10'
                      : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'stripe'}
                      onChange={() => setPaymentMethod('stripe')}
                      className="accent-amber-500"
                    />
                    <div>
                      <p className="text-xs font-bold text-white">Stripe / Tarjetas Int.</p>
                      <p className="text-[10px] text-gray-400">Visa, Mastercard, AMEX, Apple Pay</p>
                    </div>
                  </div>
                  <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9px] font-bold text-indigo-400">
                    GLOBAL
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-gray-400">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                <span>Cobro seguro en Pesos Mexicanos (MXN). Encriptación bancaria SSL de 256 bits.</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isProcessing || items.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 py-4 text-sm font-bold text-black shadow-xl shadow-amber-500/20 hover:brightness-110 active:scale-95 transition disabled:opacity-50"
            >
              {isProcessing ? (
                <div className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-black border-t-transparent" />
                  <span>Generando orden segura...</span>
                </div>
              ) : (
                <>
                  <Lock className="h-4 w-4 stroke-[2.2]" />
                  <span>Pagar Ahora {formatCurrency(items.length > 0 ? finalTotal : 0)}</span>
                </>
              )}
            </button>
          </form>
          )}
        </div>

        {/* Right Order Summary */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 lg:sticky lg:top-24 space-y-4">
            <h2 className="text-sm font-bold text-white">Resumen del Pedido (MXN)</h2>

            {isRunnerPackApplied && runnerPack && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs space-y-1">
                <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  Paquete “Todas mis fotos” (#{runnerPack.matchValue})
                </p>
                <p className="text-[11px] text-gray-300 leading-relaxed">
                  Incluye las {runnerPack.photoIds.length} fotos encontradas al momento de esta compra. Fotos subidas después no quedan incluidas automáticamente.
                </p>
              </div>
            )}

            {items.length === 0 ? (
              <p className="text-xs text-gray-400">No hay fotos en el carrito.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
                {items.map((item) => (
                  <div key={item.photo.id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <div className="relative h-10 w-12 shrink-0 overflow-hidden rounded bg-black">
                        <Image
                          src={item.photo.url}
                          alt="Foto"
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-white font-medium truncate">{item.event.title}</p>
                        <p className="text-[10px] text-gray-400">
                          {item.photo.dorsal ? `Dorsal #${item.photo.dorsal}` : 'Foto evento'}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold text-amber-400 shrink-0">
                      {formatCurrency(item.photo.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Coupon Code Box */}
            {items.length > 0 && (
              <div className="border-t border-white/[0.08] pt-3 space-y-2">
                <label className="text-[11px] font-semibold text-gray-300 flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-amber-400" /> ¿Tienes un cupón de descuento?
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="CÓDIGO"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={validatingCoupon || !couponInput.trim()}
                    className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
                  >
                    {validatingCoupon ? '...' : 'Aplicar'}
                  </button>
                </div>
                {couponError && <p className="text-[11px] text-red-400">{couponError}</p>}
                {appliedCoupon && (
                  <p className="text-[11px] text-emerald-400 flex items-center gap-1 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Cupón {appliedCoupon.code} ({appliedCoupon.discountPct}% OFF) aplicado
                  </p>
                )}
              </div>
            )}

            <div className="border-t border-white/[0.08] pt-3 space-y-2 text-xs text-gray-400">
              <div className="flex justify-between">
                <span>Subtotal ({items.length} fotos):</span>
                <span className="text-gray-200 font-medium">{formatCurrency(subtotal)}</span>
              </div>

              {discount > 0 && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span className="flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />{' '}
                    {isRunnerPackApplied && runnerPack
                      ? `Paquete Todas mis fotos (#${runnerPack.matchValue}):`
                      : `Descuento Pack (${discountPercent}%):`}
                  </span>
                  <span>-{formatCurrency(discount)}</span>
                </div>
              )}

              {couponDiscountAmount > 0 && appliedCoupon && (
                <div className="flex justify-between text-emerald-400 font-semibold">
                  <span>Cupón {appliedCoupon.code} ({appliedCoupon.discountPct}%):</span>
                  <span>-{formatCurrency(couponDiscountAmount)}</span>
                </div>
              )}

              <div className="flex justify-between border-t border-white/[0.08] pt-3 text-base font-black text-white">
                <span>Total a pagar:</span>
                <span className="text-amber-400">{formatCurrency(items.length > 0 ? finalTotal : 0)}</span>
              </div>
            </div>

            <div className="rounded-xl bg-white/[0.03] p-3 text-[11px] text-gray-400 space-y-1">
              <p className="text-gray-300 font-semibold flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 text-amber-400" /> Entrega digital inmediata
              </p>
              <p>
                Los enlaces de descarga de alta resolución se activan al instante una vez confirmado el pago.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

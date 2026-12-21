'use client';

import React, { useState, useEffect } from 'react';
import { BellRing, CheckCircle2, AlertCircle, Mail, Phone, Hash, Sparkles, X } from 'lucide-react';

interface PhotoAlertCardProps {
  eventSlug: string;
  eventTitle: string;
  initialDorsal?: string;
  whatsappActive?: boolean;
  compact?: boolean;
  onClose?: () => void;
}

export default function PhotoAlertCard({
  eventSlug,
  eventTitle,
  initialDorsal = '',
  whatsappActive = false,
  compact = false,
  onClose,
}: PhotoAlertCardProps) {
  const [dorsal, setDorsal] = useState(initialDorsal);
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [runnerName, setRunnerName] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialDorsal) setDorsal(initialDorsal);
  }, [initialDorsal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/public/events/${encodeURIComponent(eventSlug)}/alerts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dorsal,
          email,
          whatsapp,
          runnerName,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo registrar tu aviso.');
      }
      setSuccessMsg(data.message || '¡Listo! Te avisaremos en cuanto suban tus fotos.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error al registrar tu aviso.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-amber-400/30 bg-gradient-to-b from-amber-500/[0.08] via-[#11131a] to-[#0c0e14] shadow-2xl ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-8'
      }`}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.1] bg-black/40 text-gray-400 hover:text-white transition"
        >
          <X className="h-4 w-4" />
        </button>
      )}

      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-400/15 text-amber-400">
          <BellRing className="h-5 w-5" />
        </div>
        <div className="min-w-0 pr-6">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <Sparkles className="h-3 w-3" /> Aviso único sin spam
          </span>
          <h3 className="mt-1.5 font-display text-lg sm:text-xl font-extrabold text-white">
            Avísame cuando suban mis fotos
          </h3>
          <p className="mt-1 text-xs text-gray-300 leading-relaxed">
            Deja tu correo{whatsappActive ? ' o WhatsApp' : ''} y tu número de corredor para{' '}
            <strong className="text-white">{eventTitle}</strong>. Te mandaremos{' '}
            <strong className="text-amber-300">un único mensaje</strong> con enlace directo a tus fotos en cuanto la galería esté lista.
          </p>
        </div>
      </div>

      {successMsg ? (
        <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 space-y-2">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" />
            <div>
              <p className="font-bold text-emerald-300 text-sm">¡Aviso registrado correctamente!</p>
              <p className="mt-1 leading-relaxed text-gray-200">{successMsg}</p>
            </div>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5 text-xs">
          {/* Honeypot anti-bot field */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">
                Número de corredor (Dorsal) *
              </label>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-amber-400" />
                <input
                  type="text"
                  required
                  inputMode="text"
                  placeholder="Ej. 104"
                  value={dorsal}
                  onChange={(e) => setDorsal(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.12] bg-black/50 pl-9 pr-3 py-2.5 text-white placeholder-gray-500 focus:border-amber-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-300 mb-1">
                Tu nombre (opcional)
              </label>
              <input
                type="text"
                placeholder="Ej. Ana López"
                value={runnerName}
                onChange={(e) => setRunnerName(e.target.value)}
                className="w-full rounded-xl border border-white/[0.12] bg-black/50 px-3.5 py-2.5 text-white placeholder-gray-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-gray-300 mb-1">
                Correo electrónico {!whatsappActive ? '*' : '(recomendado)'}
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="email"
                  required={!whatsappActive}
                  placeholder="tu@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.12] bg-black/50 pl-9 pr-3 py-2.5 text-white placeholder-gray-500 focus:border-amber-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-gray-300 mb-1">
                WhatsApp {whatsappActive ? '(aviso directo)' : '(opcional)'}
              </label>
              <div className="flex">
                <span className="inline-flex shrink-0 items-center rounded-l-xl border border-r-0 border-white/[0.12] bg-white/[0.04] px-2.5 text-[11px] text-gray-400">
                  <Phone className="h-3 w-3 mr-1 text-emerald-400" /> +52
                </span>
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="55 1234 5678"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="min-w-0 w-full rounded-r-xl border border-white/[0.12] bg-black/50 px-3 py-2.5 text-white placeholder-gray-500 focus:border-amber-400/60 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {!whatsappActive && (
            <p className="text-[11px] text-gray-400">
              📧 Aviso automático por correo electrónico incluido. Si dejas tu WhatsApp queda guardado para cuando activemos alertas por WhatsApp Business.
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 py-3.5 text-xs sm:text-sm font-black text-black shadow-lg shadow-amber-500/20 hover:brightness-110 active:scale-[0.99] transition disabled:opacity-50"
          >
            <BellRing className="h-4 w-4 stroke-[2.4]" />
            <span>{submitting ? 'Registrando aviso...' : 'Avísame cuando estén listas mis fotos'}</span>
          </button>
        </form>
      )}
    </div>
  );
}

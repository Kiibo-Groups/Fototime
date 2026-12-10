'use client';

import React, { useEffect, useRef } from 'react';
import { Photo, EventItem } from '@/lib/types';
import { useCart } from '@/context/CartContext';
import { useTranslation } from '@/i18n/LanguageContext';
import { X, ChevronLeft, ChevronRight, Check, Plus, Hash, Clock, ShieldCheck } from 'lucide-react';

interface LightboxModalProps {
  photo: Photo | null;
  photos: Photo[];
  event: EventItem;
  onClose: () => void;
  onSelectPhoto: (photo: Photo) => void;
}

export default function LightboxModal({
  photo,
  photos,
  event,
  onClose,
  onSelectPhoto,
}: LightboxModalProps) {
  const { isInCart, addToCart, removeFromCart, formatCurrency } = useCart();
  const { t } = useTranslation();
  const touchStartX = useRef<number | null>(null);

  const currentIndex = photo ? photos.findIndex((p) => p.id === photo.id) : -1;

  const handlePrev = () => {
    if (currentIndex > 0) onSelectPhoto(photos[currentIndex - 1]);
  };
  const handleNext = () => {
    if (currentIndex >= 0 && currentIndex < photos.length - 1) {
      onSelectPhoto(photos[currentIndex + 1]);
    }
  };

  useEffect(() => {
    if (!photo) return;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [photo, photos, currentIndex]);

  if (!photo) return null;

  const inCart = isInCart(photo.id);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const diff = touchStartX.current - endX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex h-[100dvh] flex-col bg-black/95 backdrop-blur-md"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Bar Controls */}
      <div className="z-10 flex min-h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-black/70 px-3 sm:px-6 backdrop-blur-md pt-safe">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="truncate text-xs sm:text-sm font-semibold text-white">
            {event.title}
          </span>
          <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-gray-300">
            {currentIndex + 1} / {photos.length}
          </span>
        </div>

        <button
          onClick={onClose}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-gray-300 hover:bg-white/[0.15] hover:text-white active:scale-95 transition"
          aria-label={t.common.close}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Image Viewport with Swipe + Arrows */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-3 sm:p-6">
        {currentIndex > 0 && (
          <button
            onClick={handlePrev}
            aria-label={t.lightbox.prev}
            className="absolute left-2 sm:left-4 z-20 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-black/70 border border-white/15 text-white hover:bg-amber-500 hover:text-black active:scale-95 transition"
          >
            <ChevronLeft className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2.2]" />
          </button>
        )}

        {currentIndex < photos.length - 1 && (
          <button
            onClick={handleNext}
            aria-label={t.lightbox.next}
            className="absolute right-2 sm:right-4 z-20 flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-black/70 border border-white/15 text-white hover:bg-amber-500 hover:text-black active:scale-95 transition"
          >
            <ChevronRight className="h-5 w-5 sm:h-6 sm:w-6 stroke-[2.2]" />
          </button>
        )}

        <div className="relative max-h-full max-w-full select-none">
          <div className="relative overflow-hidden rounded-xl border border-white/[0.08] shadow-2xl">
            <img
              src={photo.url}
              alt="Preview"
              className="max-h-[68dvh] sm:max-h-[75dvh] w-auto max-w-full object-contain pointer-events-none select-none"
              draggable={false}
            />

            {/* Dynamic Watermark Pattern */}
            <div className="watermark-overlay absolute inset-0 flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0 flex rotate-[-25deg] scale-150 flex-wrap items-center justify-center gap-12 sm:gap-16 opacity-30 mix-blend-overlay">
                {Array.from({ length: 18 }).map((_, i) => (
                  <div
                    key={i}
                    className="flex flex-col items-center justify-center font-black tracking-widest text-white text-xs sm:text-base select-none"
                  >
                    <span>FOTOTIME</span>
                    <span className="text-[10px] sm:text-xs font-bold text-amber-300">PREVIEW</span>
                  </div>
                ))}
              </div>

              <div className="relative flex flex-col items-center justify-center rounded-2xl border border-white/20 bg-black/40 px-4 py-2 sm:px-6 sm:py-3 backdrop-blur-sm shadow-2xl">
                <span className="font-extrabold tracking-widest text-white text-base sm:text-xl">
                  FOTO<span className="text-amber-400">TIME</span>
                </span>
                <span className="text-[9px] sm:text-xs uppercase font-bold tracking-wider text-amber-300">
                  WATERMARK PROTECTED
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Bar Details & Cart CTA (iPhone safe area) */}
      <div className="z-10 shrink-0 flex flex-col sm:flex-row items-center justify-between border-t border-white/[0.08] bg-black/80 px-4 sm:px-6 pt-3 pb-safe backdrop-blur-md gap-3">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs sm:text-sm text-gray-300">
          {photo.dorsal && (
            <span className="flex items-center gap-1 font-bold text-amber-400">
              <Hash className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {t.lightbox.dorsalLabel}{photo.dorsal}
            </span>
          )}
          {photo.capturedAt && (
            <span className="flex items-center gap-1 text-gray-400">
              <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-amber-400" /> {t.lightbox.timeLabel} {photo.capturedAt}
            </span>
          )}
          <span className="hidden sm:flex items-center gap-1.5 text-xs text-emerald-400">
            <ShieldCheck className="h-4 w-4" /> {t.lightbox.highResGuarantee}
          </span>
        </div>

        <button
          onClick={() => {
            if (inCart) removeFromCart(photo.id);
            else addToCart(photo, event);
          }}
          className={`flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl px-5 py-3 sm:py-2.5 text-sm font-bold shadow-xl transition-all ${
            inCart
              ? 'bg-emerald-500 text-black hover:bg-emerald-400'
              : 'bg-gradient-to-r from-amber-500 to-amber-600 text-black hover:brightness-110 active:scale-95'
          }`}
        >
          {inCart ? (
            <>
              <Check className="h-4 w-4 stroke-[2.5]" /> {t.lightbox.inCart}
            </>
          ) : (
            <>
              <Plus className="h-4 w-4 stroke-[2.5]" /> {t.lightbox.addToCart} {formatCurrency(photo.price)}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

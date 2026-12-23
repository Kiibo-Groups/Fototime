'use client';

import React, { useEffect, useRef, useState } from 'react';
import { WatermarkShieldSettings } from '@/lib/types';

interface AntiAiPhotoShieldProps {
  src: string;
  alt: string;
  seedId: string;
  mode?: 'ANTI_AI_SCAN' | 'CLASSIC';
  watermarkText?: string;
  watermarkOpacity?: number;
  shieldConfig?: Partial<WatermarkShieldSettings>;
  variant?: 'card' | 'lightbox';
  className?: string;
}

function getDeterministicDelayMs(seed: string, cycleMs = 5400): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return -(Math.abs(hash) % Math.max(1000, Math.round(cycleMs)));
}

export default function AntiAiPhotoShield({
  src,
  alt,
  seedId,
  mode = 'ANTI_AI_SCAN',
  watermarkText = 'FOTOTIME • PREVIEW',
  watermarkOpacity = 35,
  shieldConfig,
  variant = 'card',
  className = '',
}: AntiAiPhotoShieldProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const blurLayerRef = useRef<HTMLImageElement | null>(null);
  const [privacyLocked, setPrivacyLocked] = useState(false);
  const [tampered, setTampered] = useState(false);

  const speedSec = shieldConfig?.speedSec ?? 5.4;
  const blurPx = shieldConfig?.blurPx ?? 20;
  const bandPct = shieldConfig?.bandPct ?? 27;
  const darkenPct = shieldConfig?.darkenPct ?? 72;
  const privacyLockEnabled = shieldConfig?.privacyLock ?? true;
  const driftTextEnabled = shieldConfig?.driftTextEnabled ?? true;

  const isScanMode = mode !== 'CLASSIC';
  const delayMs = getDeterministicDelayMs(seedId, speedSec * 1000);
  const clampedOpacity = Math.min(0.8, Math.max(0.12, watermarkOpacity / 100));

  // Lock sharp reveal immediately if window loses focus (Snipping Tool / tab switch) or PrintScreen is pressed
  useEffect(() => {
    if (!isScanMode || !privacyLockEnabled) {
      setPrivacyLocked(false);
      return;
    }

    let unlockTimer: ReturnType<typeof setTimeout> | null = null;

    const handleBlur = () => setPrivacyLocked(true);
    const handleFocus = () => setPrivacyLocked(false);
    const handleVisibility = () => {
      if (document.hidden) setPrivacyLocked(true);
      else setPrivacyLocked(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      const isPrintScreen = e.key === 'PrintScreen';
      const isMacShot = (e.metaKey || e.ctrlKey) && e.shiftKey && ['3', '4', '5'].includes(e.key);
      if (isPrintScreen || isMacShot) {
        setPrivacyLocked(true);
        if (unlockTimer) clearTimeout(unlockTimer);
        unlockTimer = setTimeout(() => setPrivacyLocked(false), 1800);
      }
    };

    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      if (unlockTimer) clearTimeout(unlockTimer);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isScanMode, privacyLockEnabled]);

  // Basic DOM tamper guard against manually deleting the blurred shield in DevTools
  useEffect(() => {
    if (!isScanMode || !containerRef.current) return;
    const root = containerRef.current;

    const observer = new MutationObserver(() => {
      const blurEl = blurLayerRef.current;
      if (!blurEl || !root.contains(blurEl)) {
        setTampered(true);
        return;
      }
      const style = window.getComputedStyle(blurEl);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.5) {
        setTampered(true);
      }
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class'],
    });

    return () => observer.disconnect();
  }, [isScanMode]);

  const hideSharpLayer = (privacyLockEnabled && privacyLocked) || tampered;
  const imgSizeClass =
    variant === 'lightbox'
      ? 'block max-h-[68dvh] sm:max-h-[75dvh] w-auto max-w-full'
      : 'block h-full w-full object-cover';

  const sharpLayerStyle = {
    animationDelay: `${delayMs}ms`,
    animationDuration: `${speedSec}s`,
    ['--scan-band' as string]: `${bandPct}%`,
  } as React.CSSProperties;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      className={`watermark-overlay relative overflow-hidden bg-zinc-950 select-none ${
        variant === 'lightbox' ? 'inline-block' : 'h-full w-full'
      } ${className}`}
    >
      {/* Invisible sizer for lightbox natural aspect ratio (exact alignment for both layers) */}
      {variant === 'lightbox' && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`${imgSizeClass} opacity-0 pointer-events-none select-none`}
        />
      )}

      {isScanMode ? (
        <>
          {/* Layer 1: Static GPU-cached heavy blur base (~70%+ of photo is always unreadable to AI) */}
          <img
            ref={blurLayerRef}
            src={src}
            alt=""
            aria-hidden="true"
            draggable={false}
            loading={variant === 'card' ? 'lazy' : 'eager'}
            style={{
              filter: `blur(${blurPx}px) brightness(${darkenPct / 100}) saturate(0.9)`,
            }}
            className="absolute inset-0 h-full w-full object-cover scale-[1.14] pointer-events-none select-none"
          />

          {/* Layer 2: Moving stepped sharp reveal window (60fps GPU clip-path polygon) */}
          <img
            src={src}
            alt={alt}
            draggable={false}
            loading={variant === 'card' ? 'lazy' : 'eager'}
            style={sharpLayerStyle}
            className={`anti-ai-sharp-layer absolute inset-0 h-full w-full object-cover pointer-events-none select-none transition-opacity duration-150 ${
              hideSharpLayer ? 'opacity-0' : 'opacity-100'
            }`}
          />

          {/* Layer 3: Subtle drifting attribution watermark so even narrow crops stay signed */}
          {driftTextEnabled && (
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ opacity: Math.min(0.45, clampedOpacity * 0.7) }}
            >
              <div className="anti-ai-watermark-drift absolute inset-0 flex flex-wrap items-center justify-center gap-10 sm:gap-14 mix-blend-overlay">
                {Array.from({ length: variant === 'lightbox' ? 16 : 9 }).map((_, idx) => (
                  <span
                    key={idx}
                    className="font-black tracking-[0.22em] text-white text-[10px] sm:text-xs drop-shadow select-none whitespace-nowrap"
                  >
                    {watermarkText}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Privacy lock indicator if window loses focus / screenshot key pressed */}
          {hideSharpLayer && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-xl">
              <div className="rounded-xl border border-amber-400/40 bg-black/70 px-4 py-2 text-center shadow-xl">
                <p className="text-[11px] font-black uppercase tracking-widest text-amber-400">
                  Foto Protegida • Fototime MX
                </p>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Classic Watermark Mode */}
          <img
            src={src}
            alt={alt}
            draggable={false}
            loading={variant === 'card' ? 'lazy' : 'eager'}
            className="absolute inset-0 h-full w-full object-cover pointer-events-none select-none"
          />
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden bg-black/10"
            style={{ opacity: clampedOpacity }}
          >
            <div className="absolute inset-0 flex rotate-[-25deg] scale-150 flex-wrap items-center justify-center gap-10 sm:gap-14 mix-blend-overlay">
              {Array.from({ length: variant === 'lightbox' ? 18 : 12 }).map((_, idx) => (
                <span
                  key={idx}
                  className="font-black tracking-widest text-white text-xs sm:text-sm drop-shadow select-none whitespace-nowrap"
                >
                  {watermarkText}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

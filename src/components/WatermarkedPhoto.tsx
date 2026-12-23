'use client';

import React from 'react';
import { Photo, EventItem } from '@/lib/types';
import { useCart } from '@/context/CartContext';
import { Check, Plus, Eye, Clock, Hash } from 'lucide-react';
import AntiAiPhotoShield from '@/components/AntiAiPhotoShield';

interface WatermarkedPhotoProps {
  photo: Photo;
  event: EventItem;
  onOpenLightbox: (photo: Photo) => void;
}

export default function WatermarkedPhoto({ photo, event, onOpenLightbox }: WatermarkedPhotoProps) {
  const { isInCart, addToCart, removeFromCart, formatCurrency } = useCart();
  const inCart = isInCart(photo.id);

  const handleCartToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inCart) {
      removeFromCart(photo.id);
    } else {
      addToCart(photo, event);
    }
  };

  return (
    <div
      onClick={() => onOpenLightbox(photo)}
      className="group relative cursor-pointer overflow-hidden rounded-xl border border-white/[0.08] bg-zinc-900 transition-all duration-300 hover:-translate-y-1 hover:border-amber-500/50 hover:shadow-2xl hover:shadow-amber-500/10"
    >
      {/* Photo Container with Anti-AI Moving Shield */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-950">
        <AntiAiPhotoShield
          src={photo.url}
          alt={`Foto ${photo.dorsal ? `Dorsal #${photo.dorsal}` : photo.id}`}
          seedId={photo.id}
          mode={event.photographer.watermarkMode || 'ANTI_AI_SCAN'}
          watermarkText={event.photographer.watermarkText || 'FOTOTIME • PREVIEW'}
          watermarkOpacity={event.photographer.watermarkOpacity ?? 35}
          shieldConfig={event.watermarkShield}
          variant="card"
        />

        {/* Badges Overlay */}
        <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between pointer-events-none">
          {photo.dorsal ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/90 px-2 py-1 text-xs font-bold text-black shadow-md backdrop-blur-md">
              <Hash className="h-3 w-3 stroke-[2.5]" /> {photo.dorsal}
            </span>
          ) : (
            <span />
          )}

          {photo.capturedAt && (
            <span className="inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-1 text-[11px] font-medium text-gray-200 backdrop-blur-md">
              <Clock className="h-3 w-3 text-amber-400" /> {photo.capturedAt}
            </span>
          )}
        </div>

        {/* Action Overlay: always visible on touch/mobile, hover-reveal on desktop */}
        <div className="absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/85 via-black/15 to-transparent p-3 opacity-100 sm:opacity-0 transition-opacity duration-200 sm:group-hover:opacity-100">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLightbox(photo);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-black/70 px-3 py-2 text-xs font-medium text-white backdrop-blur-md hover:bg-black/90 active:scale-95 transition"
          >
            <Eye className="h-3.5 w-3.5" /> Ampliar
          </button>

          <button
            type="button"
            onClick={handleCartToggle}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold shadow-lg transition-all ${
              inCart
                ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                : 'bg-amber-500 text-black hover:bg-amber-400 active:scale-95'
            }`}
          >
            {inCart ? (
              <>
                <Check className="h-3.5 w-3.5 stroke-[2.5]" /> En Carrito
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5 stroke-[2.5]" /> {formatCurrency(photo.price)}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

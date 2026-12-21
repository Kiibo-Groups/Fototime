'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { CartItem, Photo, EventItem, RunnerPackSelection } from '@/lib/types';

interface CartContextType {
  items: CartItem[];
  runnerPack: RunnerPackSelection | null;
  addToCart: (photo: Photo, event: EventItem) => void;
  addFullAlbumToCart: (photos: Photo[], event: EventItem) => void;
  addRunnerPackToCart: (
    photos: Photo[],
    event: EventItem,
    matchType: 'DORSAL' | 'FACE',
    matchValue: string
  ) => void;
  removeFromCart: (photoId: string) => void;
  clearCart: () => void;
  isInCart: (photoId: string) => boolean;
  subtotal: number;
  discount: number;
  total: number;
  discountPercent: number;
  isFullAlbumApplied: boolean;
  isRunnerPackApplied: boolean;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  toggleCart: () => void;
  formatCurrency: (amount: number) => string;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [runnerPack, setRunnerPack] = useState<RunnerPackSelection | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('fototime_cart');
      if (saved) setItems(JSON.parse(saved));
      const savedPack = localStorage.getItem('fototime_runner_pack');
      if (savedPack) setRunnerPack(JSON.parse(savedPack));
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('fototime_cart', JSON.stringify(items));
      if (runnerPack) {
        localStorage.setItem('fototime_runner_pack', JSON.stringify(runnerPack));
      } else {
        localStorage.removeItem('fototime_runner_pack');
      }
    } catch (e) {
      console.error(e);
    }
  }, [items, runnerPack]);

  const toEventSummary = (event: EventItem) => ({
    id: event.id,
    title: event.title,
    slug: event.slug,
    pricePerPhoto: event.pricePerPhoto,
    fullAlbumPrice: event.fullAlbumPrice,
    runnerPackPrice: event.runnerPackPrice,
    runnerPackMinPhotos: event.runnerPackMinPhotos,
    photoCount: event.photoCount,
  });

  const addToCart = (photo: Photo, event: EventItem) => {
    setItems((prev) => {
      if (prev.some((item) => item.photo.id === photo.id)) return prev;
      return [...prev, { photo, event: toEventSummary(event) }];
    });
    setIsOpen(true);
  };

  const addFullAlbumToCart = (photos: Photo[], event: EventItem) => {
    if (photos.length === 0) return;
    setRunnerPack(null);
    setItems((prev) => {
      const existingIds = new Set(prev.map((i) => i.photo.id));
      const newItems = photos
        .filter((p) => !existingIds.has(p.id))
        .map((photo) => ({ photo, event: toEventSummary(event) }));
      return [...prev, ...newItems];
    });
    setIsOpen(true);
  };

  const addRunnerPackToCart = (
    photos: Photo[],
    event: EventItem,
    matchType: 'DORSAL' | 'FACE',
    matchValue: string
  ) => {
    if (photos.length === 0) return;
    const fixedPrice = event.runnerPackPrice || event.fullAlbumPrice;
    const minPhotos = event.runnerPackMinPhotos || 2;
    const normalizedValue = matchValue.trim().replace(/^#+/, '').toUpperCase();

    // Replace items from this event with the exact runner pack snapshot so pricing is clean and unambiguous
    setItems((prev) => {
      const otherEvents = prev.filter((item) => item.event.id !== event.id);
      const packItems = photos.map((photo) => ({ photo, event: toEventSummary(event) }));
      return [...otherEvents, ...packItems];
    });

    setRunnerPack({
      eventId: event.id,
      eventTitle: event.title,
      matchType,
      matchValue: normalizedValue,
      photoIds: photos.map((p) => p.id),
      fixedPrice,
      minPhotos,
    });
    setIsOpen(true);
  };

  const removeFromCart = (photoId: string) => {
    setItems((prev) => prev.filter((item) => item.photo.id !== photoId));
    setRunnerPack((prev) => {
      if (!prev) return null;
      if (prev.photoIds.includes(photoId)) return null;
      return prev;
    });
  };

  const clearCart = () => {
    setItems([]);
    setRunnerPack(null);
  };

  const isInCart = (photoId: string) => items.some((item) => item.photo.id === photoId);

  const toggleCart = () => setIsOpen((prev) => !prev);

  // Mexican Pesos Pack Discount:
  // 1-2 fotos: precio base | 3-4 fotos: 15% OFF | 5+ fotos: 25% OFF
  const subtotal = items.reduce((acc, item) => acc + item.photo.price, 0);

  let discountPercent = 0;
  if (items.length >= 5) {
    discountPercent = 25;
  } else if (items.length >= 3) {
    discountPercent = 15;
  }

  let total = subtotal - Math.round((subtotal * discountPercent) / 100);
  let isFullAlbumApplied = false;
  let isRunnerPackApplied = false;

  // Check if Runner Pack ("Todas mis fotos") or Full Album fixed price cap applies per event
  if (items.length > 0) {
    const byEvent = new Map<string, CartItem[]>();
    for (const item of items) {
      const list = byEvent.get(item.event.id) || [];
      list.push(item);
      byEvent.set(item.event.id, list);
    }

    let cappedTotal = 0;
    for (const [evId, evItems] of byEvent.entries()) {
      const evSub = evItems.reduce((acc, it) => acc + it.photo.price, 0);
      const evAfterPack = evSub - Math.round((evSub * discountPercent) / 100);

      // 1. Check active Runner Pack ("Todas mis fotos") for this event
      const matchesRunnerPack =
        runnerPack &&
        runnerPack.eventId === evId &&
        runnerPack.fixedPrice > 0 &&
        evItems.length >= runnerPack.minPhotos &&
        runnerPack.photoIds.length === evItems.length &&
        runnerPack.photoIds.every((id) => evItems.some((it) => it.photo.id === id));

      if (matchesRunnerPack && runnerPack) {
        const runnerTotal = Math.min(evSub, evAfterPack, runnerPack.fixedPrice);
        cappedTotal += runnerTotal;
        isRunnerPackApplied = true;
        continue;
      }

      // 2. Fallback: Full Album price cap
      const fullAlbumPrice = evItems[0]?.event.fullAlbumPrice;
      const totalInEvent = evItems[0]?.event.photoCount;
      const hasAllPhotos =
        typeof totalInEvent === 'number' && totalInEvent > 1 && evItems.length >= totalInEvent;

      if (
        typeof fullAlbumPrice === 'number' &&
        fullAlbumPrice > 0 &&
        (hasAllPhotos || (evItems.length > 1 && evAfterPack > fullAlbumPrice))
      ) {
        cappedTotal += Math.min(evAfterPack, fullAlbumPrice);
        if (fullAlbumPrice <= evAfterPack || hasAllPhotos) {
          isFullAlbumApplied = true;
        }
      } else {
        cappedTotal += evAfterPack;
      }
    }
    total = cappedTotal;
  }

  const discount = Math.max(0, subtotal - total);

  const formatCurrency = (amount: number) => {
    return `$${amount.toLocaleString('es-MX')} MXN`;
  };

  return (
    <CartContext.Provider
      value={{
        items,
        runnerPack,
        addToCart,
        addFullAlbumToCart,
        addRunnerPackToCart,
        removeFromCart,
        clearCart,
        isInCart,
        subtotal,
        discount,
        total,
        discountPercent,
        isFullAlbumApplied,
        isRunnerPackApplied,
        isOpen,
        setIsOpen,
        toggleCart,
        formatCurrency,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}

'use client';

import React, { useState, useMemo, use, useEffect, Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Search,
  ScanFace,
  Clock,
  ArrowLeft,
  Calendar,
  MapPin,
  Camera,
  ShoppingBag,
  FilterX,
  BellRing,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { EventItem, Photo } from '@/lib/types';
import WatermarkedPhoto from '@/components/WatermarkedPhoto';
import LightboxModal from '@/components/LightboxModal';
import FaceSearchModal from '@/components/FaceSearchModal';
import PhotoAlertCard from '@/components/PhotoAlertCard';
import { useCart } from '@/context/CartContext';
import { useTranslation } from '@/i18n/LanguageContext';

function EventGalleryContent({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const initialDorsalParam = searchParams.get('dorsal') || '';

  const [event, setEvent] = useState<EventItem | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  const [dorsalSearch, setDorsalSearch] = useState(initialDorsalParam);
  const [selectedTimeRange, setSelectedTimeRange] = useState('ALL');
  const [isFaceModalOpen, setIsFaceModalOpen] = useState(false);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<Photo | null>(null);

  const { addFullAlbumToCart, addRunnerPackToCart, formatCurrency } = useCart();

  useEffect(() => {
    if (initialDorsalParam) {
      setDorsalSearch(initialDorsalParam);
    }
  }, [initialDorsalParam]);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/public/events/${encodeURIComponent(slug)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          setNotFoundError(true);
          return;
        }
        const data = await res.json();
        setEvent(data.event);
        setPhotos(data.photos || []);
      })
      .catch(() => setNotFoundError(true))
      .finally(() => setLoading(false));
  }, [slug]);

  const normalizedDorsalQuery = dorsalSearch.trim().replace(/^#+/, '').toUpperCase();

  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      if (normalizedDorsalQuery) {
        const photoDorsal = (p.dorsal || '').trim().replace(/^#+/, '').toUpperCase();
        if (photoDorsal !== normalizedDorsalQuery) {
          return false;
        }
      }

      if (selectedTimeRange !== 'ALL') {
        if (!p.capturedAt) return false;
        const [start, end] = selectedTimeRange.split('-');
        if (p.capturedAt < start || p.capturedAt > end) {
          return false;
        }
      }

      return true;
    });
  }, [photos, normalizedDorsalQuery, selectedTimeRange]);

  const handleResetFilters = () => {
    setDorsalSearch('');
    setSelectedTimeRange('ALL');
  };

  const handleBuyAll = () => {
    if (!event) return;
    addFullAlbumToCart(photos, event);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-xs text-gray-400">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
          <span>Cargando galería oficial...</span>
        </div>
      </div>
    );
  }

  if (notFoundError || !event) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Camera className="mx-auto h-12 w-12 text-gray-600 mb-3" />
        <h1 className="font-display text-2xl font-bold text-white">Evento no encontrado</h1>
        <p className="mt-2 text-xs text-gray-400">
          Es posible que este álbum aún no esté publicado o el enlace haya cambiado.
        </p>
        <Link
          href="/explorar"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-black"
        >
          <ArrowLeft className="h-4 w-4" /> Volver a Explorar
        </Link>
      </div>
    );
  }

  const isGalleryPending = event.galleryStatus === 'COMING_SOON' || photos.length === 0;
  const runnerPackPrice = event.runnerPackPrice || event.fullAlbumPrice;
  const runnerPackMinPhotos = event.runnerPackMinPhotos || 2;

  // Show "Todas mis fotos" Runner Pack when the runner filtered by dorsal and matched >= minPhotos
  const showRunnerPackBanner =
    Boolean(normalizedDorsalQuery) &&
    filteredPhotos.length >= runnerPackMinPhotos &&
    runnerPackPrice > 0;

  const runnerIndividualSum = filteredPhotos.reduce((acc, p) => acc + p.price, 0);
  const tieredDiscountPct =
    filteredPhotos.length >= 5 ? 25 : filteredPhotos.length >= 3 ? 15 : 0;
  const runnerAfterTiered =
    runnerIndividualSum - Math.round((runnerIndividualSum * tieredDiscountPct) / 100);
  const effectiveRunnerPackPrice = Math.min(
    runnerIndividualSum,
    runnerAfterTiered,
    runnerPackPrice
  );
  const runnerPackSavings = Math.max(0, runnerIndividualSum - effectiveRunnerPackPrice);

  return (
    <div className="min-h-[100dvh] pb-24">
      {/* Event Header Banner */}
      <div className="relative border-b border-white/[0.08] bg-zinc-950">
        <div className="absolute inset-0 h-80 overflow-hidden opacity-30">
          <Image
            src={event.coverImage}
            alt={event.title}
            fill
            className="object-cover blur-md"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#090a0f]/80 to-[#090a0f]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 pt-6 sm:pt-8 pb-6 sm:pb-8 sm:px-6 lg:px-8">
          <Link
            href="/explorar"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-white transition mb-5 sm:mb-6"
          >
            <ArrowLeft className="h-4 w-4" /> {t.gallery.backToCatalog}
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6">
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-500/20 border border-amber-500/30 px-3 py-1 text-xs font-bold text-amber-400">
                  {event.category}
                </span>
                {isGalleryPending && (
                  <span className="rounded-full bg-sky-500/20 border border-sky-400/35 px-3 py-1 text-xs font-bold text-sky-300">
                    🔔 Galería en preparación
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-display text-2xl sm:text-4xl font-extrabold text-white">
                {event.title}
              </h1>
              {event.description && (
                <p className="mt-2 text-xs sm:text-sm text-gray-300 leading-relaxed">
                  {event.description}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-gray-400">
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-amber-400" /> {event.date}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-amber-400" /> {event.location}
                </span>
                <span className="flex items-center gap-1.5">
                  <Camera className="h-4 w-4 text-amber-400" />{' '}
                  {event.photoCount > 0
                    ? `${event.photoCount.toLocaleString()} ${t.gallery.photosAvailable}`
                    : 'Subiendo fotos pronto'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2.5 sm:gap-3 w-full md:w-auto">
              <Link
                href={`/p/${event.photographer.username}`}
                className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 backdrop-blur-md hover:border-amber-400/40 transition"
              >
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full">
                  <Image
                    src={event.photographer.avatar}
                    alt={event.photographer.name}
                    fill
                    className="object-cover"
                  />
                </div>
                <div className="text-left min-w-0">
                  <p className="text-xs text-gray-400">{t.gallery.officialPhotographer}</p>
                  <p className="text-sm font-bold text-white truncate">{event.photographer.name}</p>
                </div>
              </Link>

              <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                {!isGalleryPending && (
                  <button
                    type="button"
                    onClick={() => setIsAlertModalOpen(true)}
                    className="flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-4 py-3 sm:py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-400/20 transition"
                  >
                    <BellRing className="h-4 w-4" />
                    <span>Avísame de mis fotos</span>
                  </button>
                )}

                {photos.length > 0 && !showRunnerPackBanner && (
                  <button
                    type="button"
                    onClick={handleBuyAll}
                    className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-5 py-3 sm:py-2.5 text-xs font-bold text-black shadow-lg shadow-amber-500/20 hover:brightness-110 active:scale-95 transition"
                  >
                    <ShoppingBag className="h-4 w-4 stroke-[2.2]" />
                    <span>{t.gallery.buyFullAlbum} ({formatCurrency(event.fullAlbumPrice)})</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Triple Search Toolbar (Mobile-first grid) */}
      {photos.length > 0 && (
        <div className="sticky top-16 z-30 border-b border-white/[0.08] bg-[#0c0e14]/95 backdrop-blur-xl">
          <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 py-3 sm:py-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <div className="relative col-span-2 sm:col-span-1 flex items-center">
                  <Search className="absolute left-3.5 h-4 w-4 text-amber-400" />
                  <input
                    type="text"
                    placeholder={t.gallery.dorsalPlaceholder}
                    value={dorsalSearch}
                    onChange={(e) => setDorsalSearch(e.target.value)}
                    className="h-11 sm:h-10 rounded-xl border border-white/[0.12] bg-zinc-900/90 pl-10 pr-4 text-xs font-medium text-white placeholder-gray-400 focus:border-amber-500/60 focus:outline-none w-full sm:w-64"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setIsFaceModalOpen(true)}
                  className="flex h-11 sm:h-10 items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-3 sm:px-4 text-xs font-bold text-white hover:border-amber-500/40 hover:bg-white/[0.08] transition shadow-sm"
                >
                  <ScanFace className="h-4 w-4 shrink-0 text-amber-400" />
                  <span className="truncate">{t.gallery.faceSearchBtn}</span>
                  <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-300 shrink-0">
                    BETA
                  </span>
                </button>

                <div className="flex items-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-2.5 sm:px-3 h-11 sm:h-10 min-w-0">
                  <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                  <select
                    value={selectedTimeRange}
                    onChange={(e) => setSelectedTimeRange(e.target.value)}
                    className="w-full min-w-0 bg-transparent text-xs text-gray-200 focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="bg-zinc-900">{t.gallery.timeFilterAll}</option>
                    <option value="06:00-09:00" className="bg-zinc-900">{t.gallery.timeFilterStart}</option>
                    <option value="09:00-09:30" className="bg-zinc-900">{t.gallery.timeFilterMid}</option>
                    <option value="09:30-10:00" className="bg-zinc-900">{t.gallery.timeFilterFinish}</option>
                    <option value="10:00-14:00" className="bg-zinc-900">{t.gallery.timeFilterCelebration}</option>
                  </select>
                </div>

                {(dorsalSearch || selectedTimeRange !== 'ALL') && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="col-span-2 sm:col-span-1 flex h-10 items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3 text-xs font-medium text-red-300 hover:bg-red-500/20 transition"
                  >
                    <FilterX className="h-3.5 w-3.5" /> {t.gallery.clearFilters}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs text-gray-400">
                <span>
                  {t.gallery.showingCount} <strong className="text-white">{filteredPhotos.length}</strong> {t.common.photos}
                </span>
                <span className="hidden sm:inline text-gray-600">•</span>
                <span className="hidden sm:inline text-emerald-400">
                  ⚡ {t.gallery.highResNote}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Gallery Area */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 space-y-6">
        {/* CASE A: Event is COMING_SOON -> Prominent Alert Subscription Banner */}
        {isGalleryPending && (
          <div className="mx-auto max-w-2xl">
            <PhotoAlertCard
              eventSlug={event.slug}
              eventTitle={event.title}
              initialDorsal={normalizedDorsalQuery}
              whatsappActive={Boolean(event.whatsappAlertsEnabled)}
            />
          </div>
        )}

        {/* CASE B: Runner searched by dorsal and matched photos -> "Todas mis fotos" Bundle CTA */}
        {showRunnerPackBanner && (
          <div className="rounded-2xl border-2 border-amber-400/50 bg-gradient-to-r from-amber-500/15 via-[#141620] to-emerald-500/10 p-4 sm:p-6 shadow-2xl shadow-amber-500/10">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-black uppercase text-black">
                    <Sparkles className="h-3 w-3" /> Paquete “Todas mis fotos”
                  </span>
                  {runnerPackSavings > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" /> Ahorras {formatCurrency(runnerPackSavings)}
                    </span>
                  )}
                </div>

                <h2 className="font-display text-lg sm:text-2xl font-extrabold text-white">
                  ¡Encontramos {filteredPhotos.length} fotos del corredor #{normalizedDorsalQuery}!
                </h2>

                <p className="text-xs text-gray-300 leading-relaxed max-w-2xl">
                  Llévate <strong className="text-white">todas las {filteredPhotos.length} fotos encontradas</strong> en un solo pago y descárgalas al instante en alta resolución (individuales o en ZIP). También puedes seguir eligiendo fotos individuales abajo.
                </p>

                <p className="text-[11px] text-gray-400">
                  * Incluye únicamente las {filteredPhotos.length} fotos encontradas al momento de la compra. Fotos subidas posteriormente no quedan incluidas automáticamente.
                </p>
              </div>

              <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
                <div className="flex items-baseline gap-2 sm:justify-end">
                  {runnerPackSavings > 0 && (
                    <span className="text-xs text-gray-400 line-through">
                      {formatCurrency(runnerIndividualSum)}
                    </span>
                  )}
                  <span className="font-display text-2xl sm:text-3xl font-black text-amber-400">
                    {formatCurrency(effectiveRunnerPackPrice)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    addRunnerPackToCart(filteredPhotos, event, 'DORSAL', normalizedDorsalQuery)
                  }
                  className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-6 py-3.5 text-xs sm:text-sm font-black text-black shadow-xl shadow-amber-500/25 hover:brightness-110 active:scale-95 transition"
                >
                  <ShoppingBag className="h-4 w-4 stroke-[2.4]" />
                  <span>
                    Comprar todas mis fotos ({filteredPhotos.length})
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Photos Grid */}
        {photos.length > 0 && filteredPhotos.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredPhotos.map((photo) => (
              <WatermarkedPhoto
                key={photo.id}
                photo={photo}
                event={event}
                onOpenLightbox={(p) => setSelectedPhoto(p)}
              />
            ))}
          </div>
        )}

        {/* CASE C: Event has photos, but runner's search returned 0 results -> offer Alert Subscription! */}
        {photos.length > 0 && filteredPhotos.length === 0 && (
          <div className="mx-auto max-w-2xl space-y-5 my-8">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-6 sm:p-8 text-center">
              <Camera className="mx-auto h-10 w-10 text-gray-500 mb-2.5" />
              <h3 className="text-base font-bold text-white">
                {normalizedDorsalQuery
                  ? `Todavía no encontramos fotos del corredor #${normalizedDorsalQuery}`
                  : t.gallery.noPhotosTitle}
              </h3>
              <p className="mt-1 text-xs text-gray-400 max-w-md mx-auto">
                Es posible que el fotógrafo siga subiendo lotes de la carrera. Déjanos tu contacto abajo para avisarte cuando estén listas, o explora todas las fotos del evento.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 rounded-xl border border-white/[0.12] bg-white/[0.05] px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/[0.1] transition"
              >
                {t.gallery.viewAllPhotos}
              </button>
            </div>

            <PhotoAlertCard
              eventSlug={event.slug}
              eventTitle={event.title}
              initialDorsal={normalizedDorsalQuery}
              whatsappActive={Boolean(event.whatsappAlertsEnabled)}
              compact
            />
          </div>
        )}
      </div>

      {/* On-demand Alert Modal */}
      {isAlertModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
          <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto">
            <PhotoAlertCard
              eventSlug={event.slug}
              eventTitle={event.title}
              initialDorsal={normalizedDorsalQuery}
              whatsappActive={Boolean(event.whatsappAlertsEnabled)}
              compact
              onClose={() => setIsAlertModalOpen(false)}
            />
          </div>
        </div>
      )}

      <LightboxModal
        photo={selectedPhoto}
        photos={filteredPhotos}
        event={event}
        onClose={() => setSelectedPhoto(null)}
        onSelectPhoto={(p) => setSelectedPhoto(p)}
      />

      <FaceSearchModal
        isOpen={isFaceModalOpen}
        onClose={() => setIsFaceModalOpen(false)}
      />
    </div>
  );
}

export default function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = use(params);
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#090a0f]" />}>
      <EventGalleryContent slug={resolvedParams.slug} />
    </Suspense>
  );
}

'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  CreditCard,
  Tag,
  ExternalLink,
  Plus,
  Sparkles,
  Lock,
  Gift,
  CheckCircle2,
  AlertCircle,
  Upload,
  Camera,
  Trash2,
  ChevronRight,
  Eye,
  EyeOff,
  Hash,
  HardDrive,
  Shield,
  BellRing,
  Send,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from '@/i18n/LanguageContext';
import AntiAiPhotoShield from '@/components/AntiAiPhotoShield';
import StripeConnectOnboarding from '@/components/dashboard/StripeConnectOnboarding';

export type DashboardSectionType =
  | 'resumen'
  | 'eventos'
  | 'ventas'
  | 'cupones'
  | 'planes'
  | 'marca'
  | 'perfil'
  | 'almacenamiento';

interface DashboardEvent {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  date: string;
  location: string;
  coverImage: string;
  pricePerPhoto: number;
  fullAlbumPrice: number | null;
  runnerPackPrice?: number | null;
  runnerPackMinPhotos?: number;
  galleryStatus?: 'COMING_SOON' | 'READY';
  galleryReadyAt?: string | null;
  pendingAlertsCount?: number;
  notifiedAlertsCount?: number;
  isPublished: boolean;
  photoCount: number;
  ordersCount: number;
}

interface DashboardOrder {
  id: string;
  customerName: string;
  customerEmail: string;
  eventTitle: string;
  eventSlug: string;
  dorsals: string[];
  itemsCount: number;
  gateway: string;
  stripeDisputeId?: string | null;
  stripeDisputeReason?: string | null;
  paymentFailureMessage?: string | null;
  orderType?: string;
  runnerDorsal?: string | null;
  totalAmount: number;
  platformFee: number;
  netAmount: number;
  status: string;
  createdAt: string;
}

interface DashboardCoupon {
  id: string;
  code: string;
  discountPct: number;
  uses: number;
  maxUses: number | null;
  isActive: boolean;
}

interface DashboardPhoto {
  id: string;
  previewUrl: string;
  dorsal: string | null;
  capturedAt: string | null;
  width: number;
  height: number;
  price: number | null;
  downloads: number;
}

interface DashboardSummary {
  stats: {
    albumsCount: number;
    publishedCount: number;
    photosCount: number;
    salesCount: number;
    grossRevenue: number;
    platformFeeTotal: number;
    netRevenue: number;
  };
  checklist: {
    step1Payout: boolean;
    step2Brand: boolean;
    step3FirstAlbum: boolean;
    step4UploadPhotos: boolean;
    step5Published: boolean;
  };
  recentOrders: DashboardOrder[];
}

interface StorageAlbumBreakdown {
  id: string;
  slug: string;
  title: string;
  category: string;
  isPublished: boolean;
  photosCount: number;
  originalsBytes: number;
  previewsBytes: number;
  totalBytes: number;
}

interface StorageSummary {
  plan: string;
  storageGbLimit: number;
  maxEvents: number | null;
  maxPhotosLabel: string;
  limitBytes: number;
  usedBytes: number;
  originalsBytes: number;
  previewsBytes: number;
  remainingBytes: number;
  usagePercent: number;
  albumsCount: number;
  totalPhotos: number;
  albums: StorageAlbumBreakdown[];
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const k = 1024;
  if (bytes < k * k) return `${(bytes / k).toFixed(1)} KB`;
  if (bytes < k * k * k) return `${(bytes / (k * k)).toFixed(2)} MB`;
  return `${(bytes / (k * k * k)).toFixed(2)} GB`;
}

export default function DashboardSection({ section }: { section: DashboardSectionType }) {
  const router = useRouter();
  const { user, updateUser, refreshUser } = useAuth();
  const { t } = useTranslation();

  // Real DB states
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [coupons, setCoupons] = useState<DashboardCoupon[]>([]);
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showChecklist, setShowChecklist] = useState(true);

  // Profile state
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editInstagram, setEditInstagram] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [editClabe, setEditClabe] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Mercado Pago modal
  const [isPaymentConfigOpen, setIsPaymentConfigOpen] = useState(false);
  const [mpCollectorId, setMpCollectorId] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  // Watermark
  const [watermarkText, setWatermarkText] = useState('FOTOTIME • PREVIEW');
  const [watermarkOpacity, setWatermarkOpacity] = useState(35);
  const [watermarkMode, setWatermarkMode] = useState<'ANTI_AI_SCAN' | 'CLASSIC'>('ANTI_AI_SCAN');
  const [savingBrand, setSavingBrand] = useState(false);

  // Create event modal
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventLocation, setNewEventLocation] = useState('');
  const [newEventCategory, setNewEventCategory] = useState('RUNNING');
  const [newEventPrice, setNewEventPrice] = useState('120');
  const [newEventAlbumPrice, setNewEventAlbumPrice] = useState('690');
  const [newEventRunnerPackPrice, setNewEventRunnerPackPrice] = useState('490');
  const [newEventGalleryStatus, setNewEventGalleryStatus] = useState<'COMING_SOON' | 'READY'>('COMING_SOON');
  const [newEventDescription, setNewEventDescription] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [notifyingEventId, setNotifyingEventId] = useState<string | null>(null);

  // Coupons
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState('15');
  const [creatingCoupon, setCreatingCoupon] = useState(false);

  // Photo uploader & manager
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [uploadBatchDorsal, setUploadBatchDorsal] = useState<string>('');
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [uploadStatus, setUploadStatus] = useState({ current: 0, total: 0 });
  const [eventPhotos, setEventPhotos] = useState<DashboardPhoto[]>([]);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [dorsalDrafts, setDorsalDrafts] = useState<Record<string, string>>({});

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const loadDashboardData = useCallback(async () => {
    try {
      setDataLoading(true);
      const requests: Promise<Response>[] = [
        fetch('/api/dashboard/summary', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/events', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/coupons', { credentials: 'include', cache: 'no-store' }),
      ];
      if (section === 'almacenamiento') {
        requests.push(fetch('/api/dashboard/storage', { credentials: 'include', cache: 'no-store' }));
      }

      const [sumRes, evRes, coupRes, storRes] = await Promise.all(requests);

      if (sumRes.ok) setSummary(await sumRes.json());
      if (evRes.ok) {
        const evData = await evRes.json();
        const loadedEvents: DashboardEvent[] = evData.events || [];
        setEvents(loadedEvents);
        if (loadedEvents.length > 0) {
          setSelectedEventId((prev) => prev || loadedEvents[0].id);
        }
      }
      if (coupRes.ok) {
        const coupData = await coupRes.json();
        setCoupons(coupData.coupons || []);
      }
      if (storRes && storRes.ok) {
        setStorage(await storRes.json());
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setDataLoading(false);
    }
  }, [section]);

  useEffect(() => {
    if (user) {
      setEditName(user.name || '');
      setEditUsername(user.username || user.email.split('@')[0]);
      setEditBio(user.bio || '');
      setEditInstagram(user.instagram || '');
      setEditWebsite(user.website || '');
      setEditClabe(user.clabe || '');
      setMpCollectorId(user.payoutMpAcc || '');
      setWatermarkText(user.watermarkText || 'FOTOTIME • PREVIEW');
      if (typeof user.watermarkOpacity === 'number') setWatermarkOpacity(user.watermarkOpacity);
      setWatermarkMode(user.watermarkMode === 'CLASSIC' ? 'CLASSIC' : 'ANTI_AI_SCAN');
      loadDashboardData();
    }
  }, [user, loadDashboardData]);

  const loadEventPhotos = useCallback(async (eventId: string) => {
    if (!eventId) {
      setEventPhotos([]);
      return;
    }
    try {
      setLoadingPhotos(true);
      const res = await fetch(`/api/events/${eventId}/photos`, {
        credentials: 'include',
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        const photos: DashboardPhoto[] = data.photos || [];
        setEventPhotos(photos);
        const drafts: Record<string, string> = {};
        photos.forEach((p) => {
          drafts[p.id] = p.dorsal || '';
        });
        setDorsalDrafts(drafts);
      }
    } catch (error) {
      console.error('Error loading event photos:', error);
    } finally {
      setLoadingPhotos(false);
    }
  }, []);

  useEffect(() => {
    if (section === 'eventos' && selectedEventId) {
      loadEventPhotos(selectedEventId);
    }
  }, [section, selectedEventId, loadEventPhotos]);

  if (!user) return null;

  const displayUsername = user.username || editUsername || user.email.split('@')[0];
  const publicStoreHref = `/p/${displayUsername}`;
  const trialActive = Boolean(user.trialEndsAt);
  const mpConfigured = Boolean(
    user.payoutMpAcc ||
      (user.payoutStripe && user.stripeTransfersStatus === 'active') ||
      user.clabe
  );

  const handleActivateTrial = async () => {
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ activateTrial: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo activar la prueba.');
      updateUser(data.user);
      showToast('success', '¡Prueba gratuita de 7 días (50 fotos sin comisión) activada!');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al activar prueba.');
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          payoutMpAcc: mpCollectorId || 'MP-SANDBOX-CONNECTED',
          clabe: editClabe,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al guardar medios de cobro.');
      updateUser(data.user);
      setIsPaymentConfigOpen(false);
      await loadDashboardData();
      showToast('success', 'Medios de cobro y CLABE guardados en tu cuenta.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: editName,
          username: editUsername,
          bio: editBio,
          instagram: editInstagram,
          website: editWebsite,
          clabe: editClabe,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al actualizar el perfil.');
      updateUser(data.user);
      await refreshUser();
      await loadDashboardData();
      showToast('success', '¡Perfil y vitrina actualizados en la base de datos!');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al guardar perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('error', 'La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      showToast('error', 'Las contraseñas nuevas no coinciden.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar la contraseña.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      showToast('success', data.message || '¡Contraseña actualizada correctamente!');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar contraseña.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo subir la foto de perfil.');
      updateUser(data.user);
      await refreshUser();
      showToast('success', '¡Foto de perfil actualizada en DigitalOcean Spaces!');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al subir foto.');
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleSaveBrand = async () => {
    setSavingBrand(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ watermarkText, watermarkOpacity, watermarkMode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al guardar marca.');
      updateUser(data.user);
      await loadDashboardData();
      showToast('success', 'Configuración de marca de agua guardada.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al guardar marca.');
    } finally {
      setSavingBrand(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingEvent(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: newEventTitle,
          date: newEventDate,
          location: newEventLocation,
          category: newEventCategory,
          pricePerPhoto: Number(newEventPrice),
          fullAlbumPrice: Number(newEventAlbumPrice) || undefined,
          runnerPackPrice: Number(newEventRunnerPackPrice) || undefined,
          galleryStatus: newEventGalleryStatus,
          description: newEventDescription,
          isPublished: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo crear el álbum.');

      setEvents((prev) => [data.event, ...prev]);
      setSelectedEventId(data.event.id);
      setNewEventTitle('');
      setNewEventDate('');
      setNewEventLocation('');
      setNewEventDescription('');
      setIsCreateEventOpen(false);
      await loadDashboardData();
      showToast('success', `Álbum "${data.event.title}" creado y publicado en México.`);
      if (section !== 'eventos') router.push('/dashboard/eventos');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al crear álbum.');
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleToggleEventPublish = async (ev: DashboardEvent) => {
    try {
      const res = await fetch(`/api/events/${ev.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isPublished: !ev.isPublished }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al cambiar estado.');
      setEvents((prev) => prev.map((item) => (item.id === ev.id ? { ...item, ...data.event } : item)));
      await loadDashboardData();
      showToast(
        'success',
        data.event.isPublished ? 'Álbum publicado en tu vitrina.' : 'Álbum ocultado del catálogo público.'
      );
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar álbum.');
    }
  };

  const handleDeleteEvent = async (ev: DashboardEvent) => {
    try {
      const res = await fetch(`/api/events/${ev.id}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo eliminar el álbum.');
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      await loadDashboardData();
      showToast('success', `Álbum "${ev.title}" eliminado.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al eliminar.');
    }
  };

  const handleNotifyGalleryReady = async (ev: DashboardEvent) => {
    if (ev.photoCount === 0) {
      showToast('error', 'Primero sube al menos una foto antes de marcar la galería como lista.');
      return;
    }

    const pending = ev.pendingAlertsCount ?? 0;
    const confirmed = window.confirm(
      pending > 0
        ? `¿Marcar "${ev.title}" como galería lista y enviar aviso único a ${pending} corredor(es) en espera?`
        : `¿Marcar "${ev.title}" como galería lista y publicada?`
    );
    if (!confirmed) return;

    setNotifyingEventId(ev.id);
    try {
      const res = await fetch(`/api/events/${ev.id}/notify-ready`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al enviar avisos.');

      setEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                isPublished: data.event.isPublished,
                galleryStatus: data.event.galleryStatus,
                galleryReadyAt: data.event.galleryReadyAt,
                pendingAlertsCount: data.event.pendingAlertsCount,
                notifiedAlertsCount: data.event.notifiedAlertsCount,
              }
            : item
        )
      );

      const d = data.dispatch;
      if (d.totalPending === 0) {
        showToast('success', '¡Galería marcada como lista y publicada!');
      } else if (d.failedCount > 0 && d.notifiedCount === 0) {
        showToast(
          'error',
          `Galería lista, pero falló el envío a ${d.failedCount} suscriptor(es): ${d.errors?.[0] || 'Revisa Resend API Key en SuperAdmin'}`
        );
      } else {
        showToast(
          'success',
          `¡Galería lista! Avisos enviados: ${d.emailsSent} correo(s)${d.whatsappSent ? ` y ${d.whatsappSent} WhatsApp` : ''}${d.failedCount ? ` (${d.failedCount} con error)` : ''}.`
        );
      }
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al marcar galería lista.');
    } finally {
      setNotifyingEventId(null);
    }
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    if (!selectedEventId) {
      showToast('error', 'Primero crea o selecciona un álbum para subir tus fotos.');
      return;
    }

    const files = Array.from(fileList);
    setIsUploadingPhotos(true);
    setUploadStatus({ current: 0, total: files.length });

    let successCount = 0;
    let lastError = '';

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setUploadStatus({ current: i + 1, total: files.length });
      try {
        const formData = new FormData();
        formData.append('file', file);
        if (uploadBatchDorsal.trim()) formData.append('dorsal', uploadBatchDorsal.trim());

        const res = await fetch(`/api/events/${selectedEventId}/photos`, {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) lastError = data.error || `Error subiendo ${file.name}`;
        else successCount++;
      } catch (err: unknown) {
        lastError = err instanceof Error ? err.message : `Error subiendo ${file.name}`;
      }
    }

    setIsUploadingPhotos(false);
    if (fileInputRef.current) fileInputRef.current.value = '';

    await Promise.all([loadEventPhotos(selectedEventId), loadDashboardData()]);

    if (successCount > 0) {
      showToast(
        'success',
        `¡${successCount} foto(s) procesadas con marca de agua y guardadas en DigitalOcean Spaces!`
      );
    } else if (lastError) {
      showToast('error', lastError);
    }
  };

  const handleUpdatePhotoDorsal = async (photoId: string) => {
    try {
      const res = await fetch(`/api/photos/${photoId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ dorsal: dorsalDrafts[photoId] ?? '' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al actualizar dorsal.');
      setEventPhotos((prev) => prev.map((p) => (p.id === photoId ? data.photo : p)));
      showToast('success', 'Dorsal actualizado.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar dorsal.');
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    try {
      const res = await fetch(`/api/photos/${photoId}`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo eliminar la foto.');
      setEventPhotos((prev) => prev.filter((p) => p.id !== photoId));
      await loadDashboardData();
      showToast('success', 'Foto eliminada de PostgreSQL y DigitalOcean Spaces.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al eliminar foto.');
    }
  };

  const handleSetEventCover = async (previewUrl: string) => {
    if (!selectedEventId) return;
    try {
      const res = await fetch(`/api/events/${selectedEventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ coverImage: previewUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al actualizar la portada.');
      setEvents((prev) =>
        prev.map((ev) => (ev.id === selectedEventId ? { ...ev, coverImage: previewUrl } : ev))
      );
      showToast('success', '¡Portada del álbum actualizada!');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al cambiar portada.');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setCreatingCoupon(true);
    try {
      const res = await fetch('/api/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: couponCode, discountPct: Number(couponDiscount) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo crear el cupón.');
      setCoupons((prev) => [data.coupon, ...prev]);
      setCouponCode('');
      showToast('success', `Cupón ${data.coupon.code} (${data.coupon.discountPct}% OFF) creado.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al crear cupón.');
    } finally {
      setCreatingCoupon(false);
    }
  };

  const handleToggleCoupon = async (coupon: DashboardCoupon) => {
    try {
      const res = await fetch(`/api/coupons/${coupon.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al actualizar cupón.');
      setCoupons((prev) => prev.map((c) => (c.id === coupon.id ? data.coupon : c)));
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar cupón.');
    }
  };

  const handleDeleteCoupon = async (coupon: DashboardCoupon) => {
    try {
      const res = await fetch(`/api/coupons/${coupon.id}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) throw new Error('Error al eliminar cupón.');
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      showToast('success', `Cupón ${coupon.code} eliminado.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al eliminar cupón.');
    }
  };

  const checklistSteps = [
    {
      num: 1,
      done: summary?.checklist.step1Payout || mpConfigured,
      title: 'Elige cómo cobrar',
      desc: 'Mercado Pago México, Stripe o CLABE interbancaria. Configúralo para recibir tus pagos.',
      action: () => setIsPaymentConfigOpen(true),
    },
    {
      num: 2,
      done: summary?.checklist.step2Brand || false,
      title: 'Configura tu página y marca',
      desc: 'Bio, usuario de vitrina y tu marca de agua personalizada.',
      action: () => router.push('/dashboard/marca'),
    },
    {
      num: 3,
      done: summary?.checklist.step3FirstAlbum || events.length > 0,
      title: 'Crea tu primer álbum',
      desc: 'Uno por evento, con su fecha, lugar y precio en MXN.',
      action: () => setIsCreateEventOpen(true),
    },
    {
      num: 4,
      done: summary?.checklist.step4UploadPhotos || false,
      title: 'Sube fotos a DigitalOcean Spaces',
      desc: 'Se procesan con marca de agua real y lectura de hora EXIF.',
      action: () => router.push('/dashboard/eventos'),
    },
    {
      num: 5,
      done: summary?.checklist.step5Published || false,
      title: 'Publica y comparte tu vitrina',
      desc: `Comparte fototime.mx/p/${displayUsername} por WhatsApp o redes.`,
      action: () => router.push('/dashboard/eventos'),
    },
  ];
  const completedCount = checklistSteps.filter((s) => s.done).length;

  return (
    <>
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-xs font-semibold ${
            feedback.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 1: RESUMEN (/dashboard)                                   */}
      {/* ============================================================== */}
      {section === 'resumen' && (
        <>
          <div className="rounded-2xl border border-amber-500/30 bg-[#16140c]/80 p-4 sm:p-5 shadow-lg backdrop-blur-md">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Lock className="h-4 w-4 text-amber-400" />
              <span>
                {trialActive
                  ? `Prueba Free activa hasta el ${new Date(user.trialEndsAt!).toLocaleDateString('es-MX')} (50 fotos sin comisión).`
                  : 'Tienes disponible una prueba Free de 7 días (50 fotos).'}
              </span>
            </div>

            {!trialActive && (
              <div className="mt-3">
                <button
                  onClick={handleActivateTrial}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-xs sm:text-sm font-bold text-black shadow-md hover:bg-amber-300 active:scale-[0.99] transition"
                >
                  <Gift className="h-4 w-4 stroke-[2.5]" />
                  <span>Activar 7 días gratis</span>
                </button>
              </div>
            )}

            <p className="mt-2.5 text-[11px] text-gray-400">
              Plan actual: <strong className="text-amber-300">{user.plan || 'STARTER'}</strong> · 50 fotos sin comisión Fototime. Después puedes suscribirte a Pro o Agencias.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard/planes"
                className="flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-gray-200 hover:bg-white/[0.08] transition"
              >
                <Sparkles className="h-3 w-3 text-amber-400" />
                <span>Ver planes y suscribirme</span>
              </Link>
              <Link
                href="/dashboard/perfil"
                className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-gray-300 hover:bg-white/[0.08] transition"
              >
                Configurar cuenta
              </Link>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                {t.dashboardNav.summary}
              </span>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                {t.dashboardNav.hello}, @{displayUsername}
              </h1>
              <p className="text-xs text-gray-400">
                {t.dashboardNav.activitySubtitle} ·{' '}
                <span className="text-amber-400/90 font-mono">{user.email}</span>
              </p>
            </div>

            <Link
              href={publicStoreHref}
              target="_blank"
              className="inline-flex w-full sm:w-fit items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 sm:py-2 text-xs font-bold text-gray-200 hover:bg-white/[0.08] hover:text-white transition"
            >
              <span>{t.dashboardNav.viewPublicProfile}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

          {(user.stripeLastPayoutError ||
            (user.payoutStripe && user.stripeTransfersStatus !== 'active')) && (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-300">
                    {user.stripeLastPayoutError
                      ? 'Alerta de depósito en Stripe Connect (payout.failed)'
                      : 'Verificación de Stripe Connect pendiente'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-gray-200">
                    {user.stripeLastPayoutError ||
                      `Tu capacidad stripe_transfers está en "${user.stripeTransfersStatus || 'pending'}". Completa los requisitos para habilitar cobros con tarjeta.`}
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/perfil"
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-black hover:bg-amber-300 transition"
              >
                Completar en Stripe →
              </Link>
            </div>
          )}

          {showChecklist && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                <h2 className="text-sm font-bold text-white">{t.dashboardNav.firstSteps}</h2>
                <span className="text-xs text-gray-400 font-medium">
                  {completedCount} / {checklistSteps.length}
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {checklistSteps.map((step) => (
                  <div
                    key={step.num}
                    onClick={step.action}
                    className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition cursor-pointer ${
                      step.done
                        ? 'border-emerald-500/30 bg-emerald-500/5'
                        : 'border-white/[0.06] bg-white/[0.02] hover:border-white/[0.12] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          step.done
                            ? 'bg-emerald-500 text-black'
                            : 'border border-gray-600 text-gray-400'
                        }`}
                      >
                        {step.done ? '✓' : step.num}
                      </div>
                      <div>
                        <h3
                          className={`text-xs font-bold ${
                            step.done ? 'line-through text-gray-400' : 'text-gray-200'
                          }`}
                        >
                          {step.title}
                        </h3>
                        <p className="mt-0.5 text-[11px] text-gray-400 leading-relaxed">
                          {step.desc}
                        </p>
                      </div>
                    </div>

                    <ChevronRight className="h-4 w-4 text-gray-500 shrink-0 mt-1" />
                  </div>
                ))}
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setShowChecklist(false)}
                  className="text-xs font-medium text-gray-400 hover:text-white"
                >
                  {t.dashboardNav.skip}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {t.dashboardNav.albums}
              </span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {dataLoading ? '—' : summary?.stats.albumsCount ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {t.dashboardNav.uploadedFiles}
              </span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {dataLoading ? '—' : (summary?.stats.photosCount ?? 0).toLocaleString('es-MX')}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {t.dashboardNav.paidSales}
              </span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {dataLoading ? '—' : summary?.stats.salesCount ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-3.5 sm:p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {t.dashboardNav.netRevenue}
              </span>
              <p className="mt-2 font-display text-lg sm:text-2xl font-black text-white break-words">
                ${(summary?.stats.netRevenue ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}{' '}
                <span className="text-[11px] sm:text-xs font-normal text-gray-400">MXN</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Camera className="h-4 w-4 text-amber-400" />
                  <span>Venta de fotos y videos</span>
                </div>
                <p className="mt-3 text-xs text-gray-400">
                  {events.length > 0
                    ? `Tienes ${events.length} álbum(es) registrados en PostgreSQL (${summary?.stats.publishedCount ?? 0} publicados).`
                    : 'Todavía no creaste ningún álbum.'}
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsCreateEventOpen(true)}
                  className="flex items-center gap-2 rounded-xl bg-white/[0.08] px-4 py-2 text-xs font-bold text-white hover:bg-white/[0.15] transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Crear nuevo álbum</span>
                </button>
                {events.length > 0 && (
                  <Link
                    href="/dashboard/eventos"
                    className="rounded-xl border border-white/[0.1] px-3 py-2 text-xs font-semibold text-gray-300 hover:text-white"
                  >
                    Ver álbumes
                  </Link>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <CreditCard className="h-4 w-4 text-amber-400" />
                  <span>Cobros en México</span>
                </div>
                <p className="mt-3 text-xs text-gray-400">
                  {mpConfigured
                    ? 'Mercado Pago México / CLABE configurados. Tus álbumes están listos para recibir pagos en MXN.'
                    : 'Vincula Mercado Pago México o tu CLABE para empezar a cobrar tus álbumes.'}
                </p>
              </div>

              <div className="mt-5">
                {mpConfigured ? (
                  <button
                    onClick={() => setIsPaymentConfigOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-400 hover:bg-emerald-500/30 transition"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Configurado correctamente</span>
                  </button>
                ) : (
                  <button
                    onClick={() => setIsPaymentConfigOpen(true)}
                    className="flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-black hover:bg-amber-300 transition"
                  >
                    <span>Pendiente de configurar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ============================================================== */}
      {/* VIEW 2: EVENTOS (/dashboard/eventos)                           */}
      {/* ============================================================== */}
      {section === 'eventos' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-white">
                Mis Álbumes y Eventos
              </h1>
              <p className="text-xs text-gray-400">
                Administra tus galerías reales en PostgreSQL y define precios en Pesos Mexicanos (MXN).
              </p>
            </div>

            <button
              onClick={() => setIsCreateEventOpen(true)}
              className="flex w-full sm:w-fit items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-black hover:bg-amber-300 transition"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>Nuevo Álbum</span>
            </button>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 shadow-xl space-y-4">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Upload className="h-4 w-4 text-amber-400" /> Subida Masiva a DigitalOcean Spaces
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                El original se cifra de forma privada (ACL private) y se genera automáticamente la vista previa WebP con tu marca de agua + hora EXIF.
              </p>
            </div>

            {events.length > 0 ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Álbum Destino</label>
                    <select
                      value={selectedEventId}
                      onChange={(e) => setSelectedEventId(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                    >
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.title} ({ev.photoCount} fotos)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">
                      Dorsal para todo el lote (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. 104 (o déjalo vacío para detectar del nombre)"
                      value={uploadBatchDorsal}
                      onChange={(e) => setUploadBatchDorsal(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                    />
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handleUploadFiles(e.target.files)}
                  className="hidden"
                />

                <div
                  onClick={() => !isUploadingPhotos && fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!isUploadingPhotos) handleUploadFiles(e.dataTransfer.files);
                  }}
                  className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/[0.15] bg-white/[0.02] p-5 sm:p-8 text-center cursor-pointer hover:border-amber-400/50 hover:bg-amber-400/[0.03] transition"
                >
                  {isUploadingPhotos ? (
                    <div className="w-full max-w-sm space-y-3">
                      <div className="flex justify-between text-xs text-gray-300 font-semibold">
                        <span>
                          Procesando y subiendo foto {uploadStatus.current} de {uploadStatus.total}...
                        </span>
                        <span>
                          {uploadStatus.total > 0
                            ? Math.round((uploadStatus.current / uploadStatus.total) * 100)
                            : 0}
                          %
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-200"
                          style={{
                            width: `${
                              uploadStatus.total > 0
                                ? (uploadStatus.current / uploadStatus.total) * 100
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-gray-400">
                        Aplicando marca de agua &quot;{watermarkText}&quot; y subiendo original privado...
                      </p>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-amber-400 mb-2" />
                      <p className="text-xs font-bold text-white">
                        Arrastra tus fotos aquí o haz clic para seleccionar archivos
                      </p>
                      <p className="mt-1 text-[11px] text-gray-400">
                        JPG, PNG o WEBP (hasta 25 MB c/u). Soporta nombres como dorsal-104.jpg.
                      </p>
                    </>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-amber-300">
                Crea tu primer álbum para habilitar la subida directa a DigitalOcean Spaces.
              </p>
            )}
          </div>

          {events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.12] bg-[#11131a] p-12 text-center">
              <Camera className="mx-auto h-10 w-10 text-gray-600 mb-3" />
              <h3 className="text-sm font-bold text-white">Aún no tienes álbumes</h3>
              <p className="mt-1 text-xs text-gray-400 max-w-md mx-auto">
                Crea tu primer evento deportivo, boda o graduación para generar tu enlace público de venta.
              </p>
              <button
                onClick={() => setIsCreateEventOpen(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-black hover:bg-amber-300"
              >
                <Plus className="h-4 w-4" /> Crear Primer Álbum
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#11131a] transition hover:border-white/[0.15]"
                >
                  <div className="relative aspect-[16/9] w-full bg-black">
                    <Image src={ev.coverImage} alt={ev.title} fill className="object-cover" />
                    <span className="absolute top-2 left-2 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black">
                      {ev.category}
                    </span>
                    <span
                      className={`absolute top-2 right-2 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        ev.isPublished
                          ? 'bg-emerald-500/90 text-black'
                          : 'bg-zinc-800/90 text-gray-300'
                      }`}
                    >
                      {ev.isPublished ? 'Publicado' : 'Oculto'}
                    </span>
                    <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-[11px] font-medium text-white">
                      {ev.photoCount} fotos
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="font-bold text-white text-sm line-clamp-1">{ev.title}</h3>
                      <p className="text-[11px] text-gray-400 mt-1 line-clamp-1">
                        {ev.location} · {new Date(ev.date).toLocaleDateString('es-MX')}
                      </p>
                      <p className="mt-2 text-xs font-extrabold text-amber-400">
                        ${ev.pricePerPhoto} MXN / foto
                        {ev.runnerPackPrice ? (
                          <span className="ml-2 text-[11px] font-semibold text-emerald-400">
                            · Paquete corredor: ${ev.runnerPackPrice} MXN
                          </span>
                        ) : null}
                      </p>

                      {/* Gallery Ready & Alerts Strip */}
                      <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/35 p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              ev.galleryStatus === 'COMING_SOON'
                                ? 'bg-sky-500/20 text-sky-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {ev.galleryStatus === 'COMING_SOON' ? '⏳ Próximamente' : '✓ Galería lista'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-gray-300 font-medium">
                            <BellRing className="h-3 w-3 text-amber-400" />
                            <span>
                              {ev.pendingAlertsCount ?? 0} en espera
                              {(ev.notifiedAlertsCount ?? 0) > 0
                                ? ` · ${ev.notifiedAlertsCount} avisados`
                                : ''}
                            </span>
                          </span>
                        </div>

                        {(ev.galleryStatus === 'COMING_SOON' || (ev.pendingAlertsCount ?? 0) > 0) && (
                          <button
                            type="button"
                            disabled={notifyingEventId === ev.id || ev.photoCount === 0}
                            onClick={() => handleNotifyGalleryReady(ev)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-[11px] font-bold text-black hover:bg-amber-300 transition disabled:opacity-45"
                            title={
                              ev.photoCount === 0
                                ? 'Sube al menos 1 foto para marcar la galería como lista'
                                : 'Publicar galería lista y enviar aviso único a los registrados'
                            }
                          >
                            <Send className="h-3 w-3" />
                            <span>
                              {notifyingEventId === ev.id
                                ? 'Enviando avisos...'
                                : ev.galleryStatus === 'COMING_SOON'
                                ? `Marcar lista y avisar (${ev.pendingAlertsCount ?? 0})`
                                : `Avisar a ${ev.pendingAlertsCount ?? 0} pendiente(s)`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs">
                      <Link
                        href={`/evento/${ev.slug}`}
                        target="_blank"
                        className="flex items-center gap-1 text-amber-400 hover:underline"
                      >
                        <span>Ver galería</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSelectedEventId(ev.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            selectedEventId === ev.id
                              ? 'bg-amber-400 text-black'
                              : 'bg-white/[0.06] text-gray-200 hover:bg-white/[0.12]'
                          }`}
                        >
                          Fotos ({ev.photoCount})
                        </button>
                        <button
                          onClick={() => handleToggleEventPublish(ev)}
                          title={ev.isPublished ? 'Ocultar del catálogo' : 'Publicar'}
                          className="rounded-lg bg-white/[0.06] p-1.5 text-gray-300 hover:bg-white/[0.12] hover:text-white"
                        >
                          {ev.isPublished ? (
                            <Eye className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-gray-400" />
                          )}
                        </button>
                        <button
                          onClick={() => handleDeleteEvent(ev)}
                          title="Eliminar álbum"
                          className="rounded-lg bg-white/[0.06] p-1.5 text-gray-400 hover:bg-red-500/20 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedEventId && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Fotos del álbum:{' '}
                    <span className="text-amber-400">
                      {events.find((e) => e.id === selectedEventId)?.title || ''}
                    </span>
                  </h2>
                  <p className="text-[11px] text-gray-400">
                    Vistas previas protegidas con marca de agua. Los originales permanecen cifrados en DigitalOcean Spaces.
                  </p>
                </div>
                <span className="text-xs font-bold text-gray-300">{eventPhotos.length} foto(s)</span>
              </div>

              {loadingPhotos ? (
                <div className="py-8 text-center text-xs text-gray-400">
                  Cargando fotografías del álbum...
                </div>
              ) : eventPhotos.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-400">
                  Este álbum aún no tiene fotos subidas. Usa la zona de subida superior para agregar las primeras.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 sm:gap-4">
                  {eventPhotos.map((photo) => (
                    <div
                      key={photo.id}
                      className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/40"
                    >
                      <div className="relative aspect-[4/3] w-full bg-black">
                        <Image
                          src={photo.previewUrl}
                          alt={photo.dorsal ? `Dorsal ${photo.dorsal}` : 'Foto'}
                          fill
                          className="object-cover"
                        />
                        {events.find((e) => e.id === selectedEventId)?.coverImage === photo.previewUrl ? (
                          <span className="absolute top-1.5 left-1.5 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-black shadow">
                            ✓ Portada
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetEventCover(photo.previewUrl)}
                            className="absolute top-1.5 left-1.5 rounded bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-gray-200 hover:bg-amber-400 hover:text-black transition"
                          >
                            Usar de portada
                          </button>
                        )}
                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] text-gray-200">
                          {photo.width}×{photo.height}
                        </span>
                      </div>

                      <div className="p-2.5 space-y-2 text-xs">
                        <div className="flex items-center gap-1.5">
                          <Hash className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                          <input
                            type="text"
                            placeholder="Dorsal"
                            value={dorsalDrafts[photo.id] ?? ''}
                            onChange={(e) =>
                              setDorsalDrafts((prev) => ({
                                ...prev,
                                [photo.id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-white/[0.1] bg-black/50 px-2 py-1 text-[11px] text-white"
                          />
                          <button
                            onClick={() => handleUpdatePhotoDorsal(photo.id)}
                            className="rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-bold text-black hover:bg-amber-300"
                          >
                            OK
                          </button>
                          <button
                            onClick={() => handleDeletePhoto(photo.id)}
                            title="Eliminar foto"
                            className="rounded-lg bg-white/[0.06] p-1 text-gray-400 hover:bg-red-500/20 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {photo.capturedAt && (
                          <p className="text-[10px] text-gray-500">
                            EXIF: {new Date(photo.capturedAt).toLocaleString('es-MX')}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 3: VENTAS (/dashboard/ventas)                             */}
      {/* ============================================================== */}
      {section === 'ventas' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Historial de Ventas</h1>
            <p className="text-xs text-gray-400">
              Control en tiempo real de tus órdenes, comisiones y liquidaciones en Pesos Mexicanos (MXN).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-5">
              <span className="text-xs text-gray-400 font-medium">Ingresos Brutos</span>
              <p className="mt-1.5 sm:mt-2 font-display text-xl sm:text-2xl font-black text-white">
                ${(summary?.stats.grossRevenue ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-5">
              <span className="text-xs text-gray-400 font-medium">Comisión Plataforma</span>
              <p className="mt-1.5 sm:mt-2 font-display text-xl sm:text-2xl font-black text-gray-400">
                -${(summary?.stats.platformFeeTotal ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:p-5">
              <span className="text-xs text-emerald-300 font-medium">Neto Liquidado</span>
              <p className="mt-1.5 sm:mt-2 font-display text-xl sm:text-2xl font-black text-emerald-400">
                ${(summary?.stats.netRevenue ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
              </p>
            </div>
          </div>

          {/* Mobile Sales Card List */}
          <div className="md:hidden space-y-3">
            {!summary?.recentOrders.length ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-8 text-center text-xs text-gray-400">
                Aún no tienes órdenes registradas en tu cuenta.
              </div>
            ) : (
              summary.recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-white truncate">{order.eventTitle}</p>
                      <p className="text-[11px] text-gray-400 break-all">{order.customerEmail}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        order.status === 'PAID'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : order.status === 'PENDING'
                          ? 'bg-amber-500/20 text-amber-300'
                          : order.status === 'DISPUTED'
                          ? 'bg-fuchsia-500/20 text-fuchsia-300'
                          : 'bg-red-500/20 text-red-400'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      {order.orderType === 'RUNNER_PACK' && (
                        <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          Paquete {order.runnerDorsal ? `#${order.runnerDorsal}` : 'Corredor'}
                        </span>
                      )}
                      <span className="font-bold text-amber-400">
                        {order.dorsals.length > 0
                          ? order.dorsals.map((d) => `#${d}`).join(', ')
                          : `${order.itemsCount} foto(s)`}
                      </span>
                      <span className="text-gray-500">•</span>
                      <span className="uppercase text-gray-400">{order.gateway}</span>
                    </div>
                    <span className="text-sm font-black text-white">
                      ${order.totalAmount.toLocaleString('es-MX')} MXN
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Sales Table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#11131a]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-white/[0.02] text-gray-400">
                <tr>
                  <th className="p-3.5 font-semibold">Comprador</th>
                  <th className="p-3.5 font-semibold">Evento</th>
                  <th className="p-3.5 font-semibold">Fotos / Dorsal</th>
                  <th className="p-3.5 font-semibold">Método</th>
                  <th className="p-3.5 font-semibold">Monto</th>
                  <th className="p-3.5 font-semibold">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-gray-300">
                {!summary?.recentOrders.length ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-gray-400">
                      Aún no tienes órdenes registradas en tu cuenta.
                    </td>
                  </tr>
                ) : (
                  summary.recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-white/[0.02]">
                      <td className="p-3.5 font-medium text-white">{order.customerEmail}</td>
                      <td className="p-3.5">{order.eventTitle}</td>
                      <td className="p-3.5 font-bold text-amber-400">
                        {order.orderType === 'RUNNER_PACK' && (
                          <span className="mr-1.5 inline-block rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            Paquete {order.runnerDorsal ? `#${order.runnerDorsal}` : 'Corredor'}
                          </span>
                        )}
                        {order.dorsals.length > 0
                          ? order.dorsals.map((d) => `#${d}`).join(', ')
                          : `${order.itemsCount} foto(s)`}
                      </td>
                      <td className="p-3.5 uppercase">{order.gateway}</td>
                      <td className="p-3.5 font-bold text-white">
                        ${order.totalAmount.toLocaleString('es-MX')} MXN
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            order.status === 'PAID'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : order.status === 'PENDING'
                              ? 'bg-amber-500/20 text-amber-300'
                              : order.status === 'DISPUTED'
                              ? 'bg-fuchsia-500/20 text-fuchsia-300'
                              : 'bg-red-500/20 text-red-400'
                          }`}
                        >
                          {order.status}
                        </span>
                        {order.stripeDisputeReason && (
                          <p className="text-[10px] text-fuchsia-300 mt-0.5">
                            Disputa: {order.stripeDisputeReason}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 4: CUPONES (/dashboard/cupones)                           */}
      {/* ============================================================== */}
      {section === 'cupones' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Cupones de Descuento</h1>
            <p className="text-xs text-gray-400">
              Crea códigos promocionales reales en PostgreSQL para clubes de running, bodas o amigos.
            </p>
          </div>

          <form
            onSubmit={handleCreateCoupon}
            className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Tag className="h-4 w-4 text-amber-400" /> Crear Nuevo Cupón
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-gray-300 font-semibold mb-1">Código del Cupón</label>
                <input
                  type="text"
                  required
                  placeholder="EJ. MARATON15"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-gray-300 font-semibold mb-1">Porcentaje de Descuento</label>
                <select
                  value={couponDiscount}
                  onChange={(e) => setCouponDiscount(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                >
                  <option value="10">10% de Descuento</option>
                  <option value="15">15% de Descuento</option>
                  <option value="20">20% de Descuento</option>
                  <option value="30">30% de Descuento</option>
                  <option value="50">50% de Descuento</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={creatingCoupon}
                  className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-black hover:bg-amber-300 transition disabled:opacity-50"
                >
                  {creatingCoupon ? 'Creando...' : 'Generar Cupón'}
                </button>
              </div>
            </div>
          </form>

          {coupons.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-8 text-center text-xs text-gray-400">
              Aún no has creado cupones de descuento.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#11131a] p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400">
                      <Tag className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-mono text-sm font-bold text-white tracking-wider">{c.code}</p>
                      <p className="text-[11px] text-gray-400">
                        {c.discountPct}% OFF • {c.uses} compras aplicadas
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleCoupon(c)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                        c.isActive
                          ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                          : 'bg-zinc-800 text-gray-400 hover:text-white'
                      }`}
                    >
                      {c.isActive ? 'Activo' : 'Pausado'}
                    </button>
                    <button
                      onClick={() => handleDeleteCoupon(c)}
                      className="rounded-lg p-1.5 text-gray-500 hover:bg-red-500/15 hover:text-red-400"
                      title="Eliminar cupón"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 5: PLANES (/dashboard/planes)                             */}
      {/* ============================================================== */}
      {section === 'planes' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">Planes y Suscripción</h1>
            <p className="text-xs text-gray-400">
              Elige el plan que mejor se adapte a tu volumen de carreras, eventos y almacenamiento en México.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-white text-base">Starter</h3>
                <p className="text-xs text-gray-400 mt-1">Para fotógrafos que inician</p>
                <p className="mt-4 font-display text-3xl font-black text-white">
                  $0 <span className="text-xs font-normal text-gray-400">MXN/mes</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-xs text-gray-300">
                  <li className="flex items-center gap-2">✓ 5 GB en DigitalOcean Spaces</li>
                  <li className="flex items-center gap-2">✓ Hasta 3 eventos activos</li>
                  <li className="flex items-center gap-2">✓ 1,500 fotos por evento</li>
                  <li className="flex items-center gap-2">✓ Fee de plataforma 12%</li>
                </ul>
              </div>
              <button className="mt-6 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] py-2 text-xs font-semibold text-gray-300">
                {user.plan === 'STARTER' ? 'Plan Actual' : 'Incluido'}
              </button>
            </div>

            <div className="rounded-2xl border-2 border-amber-400 bg-zinc-900/90 p-6 flex flex-col justify-between shadow-2xl relative">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-amber-400 px-3 py-0.5 text-[10px] font-bold text-black uppercase">
                Recomendado
              </span>
              <div>
                <h3 className="font-bold text-white text-base">Pro Eventos</h3>
                <p className="text-xs text-gray-400 mt-1">Para fotógrafos profesionales</p>
                <p className="mt-4 font-display text-3xl font-black text-amber-400">
                  $399 <span className="text-xs font-normal text-gray-400">MXN/mes</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-xs text-gray-300">
                  <li className="flex items-center gap-2">✓ 100 GB en DigitalOcean Spaces</li>
                  <li className="flex items-center gap-2">✓ Eventos ilimitados</li>
                  <li className="flex items-center gap-2">✓ Fee reducido al 6%</li>
                  <li className="flex items-center gap-2">✓ Marca de agua personalizada</li>
                </ul>
              </div>
              <button
                onClick={() => showToast('success', 'Suscripción Pro disponible con Mercado Pago.')}
                className="mt-6 w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-black hover:bg-amber-300 transition"
              >
                {user.plan === 'PRO' ? 'Plan Actual' : 'Activar Plan Pro'}
              </button>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-6 flex flex-col justify-between">
              <div>
                <h3 className="font-bold text-white text-base">Agencias</h3>
                <p className="text-xs text-gray-400 mt-1">Torneos y equipos de fotógrafos</p>
                <p className="mt-4 font-display text-3xl font-black text-white">
                  $899 <span className="text-xs font-normal text-gray-400">MXN/mes</span>
                </p>
                <ul className="mt-5 space-y-2.5 text-xs text-gray-300">
                  <li className="flex items-center gap-2">✓ 500 GB en DigitalOcean Spaces</li>
                  <li className="flex items-center gap-2">✓ Multi-fotógrafo simultáneo</li>
                  <li className="flex items-center gap-2">✓ Fee ultra bajo (3.5%)</li>
                  <li className="flex items-center gap-2">✓ Marca blanca total</li>
                </ul>
              </div>
              <button
                onClick={() => showToast('success', 'Contáctanos para activar cuentas multi-fotógrafo.')}
                className="mt-6 w-full rounded-xl border border-white/[0.1] bg-white/[0.04] py-2 text-xs font-semibold text-gray-300 hover:bg-white/[0.08]"
              >
                Contactar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 6: MARCA (/dashboard/marca)                               */}
      {/* ============================================================== */}
      {section === 'marca' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Personalización de Marca y Watermark
            </h1>
            <p className="text-xs text-gray-400">
              Configura la marca de agua que protege tus fotos en DigitalOcean Spaces antes de la compra.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4">
              {/* Protection Mode Selector */}
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-2">
                  Nivel de Protección en Galerías Públicas
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setWatermarkMode('ANTI_AI_SCAN')}
                    className={`rounded-xl border p-3 text-left transition ${
                      watermarkMode === 'ANTI_AI_SCAN'
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-white/[0.08] bg-black/30 hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        <Shield className="h-3.5 w-3.5 text-amber-400" /> Escáner Anti-IA
                      </span>
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                        RECOMENDADO
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-gray-300 leading-relaxed">
                      Desenfoque fuerte con franja nítida en movimiento continuo + bloqueo en capturas. Imposible de limpiar con IA.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setWatermarkMode('CLASSIC')}
                    className={`rounded-xl border p-3 text-left transition ${
                      watermarkMode === 'CLASSIC'
                        ? 'border-amber-400 bg-amber-400/15'
                        : 'border-white/[0.08] bg-black/30 hover:border-white/[0.18]'
                    }`}
                  >
                    <span className="text-xs font-bold text-white block">Marca de agua clásica</span>
                    <p className="mt-1.5 text-[11px] text-gray-400 leading-relaxed">
                      Muestra la foto completa con tu marca de agua diagonal tradicional (sin barrido de desenfoque).
                    </p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1">
                  Texto de tu Marca de Agua
                </label>
                <input
                  type="text"
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold text-gray-300 mb-1">
                  <span>Opacidad del Sello</span>
                  <span className="text-amber-400">{watermarkOpacity}%</span>
                </div>
                <input
                  type="range"
                  min="15"
                  max="75"
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-amber-400"
                />
              </div>

              <div className="rounded-xl bg-white/[0.03] p-3 text-[11px] text-gray-400 space-y-1">
                <p>
                  🛡️ <strong className="text-gray-200">Doble protección real:</strong> el archivo WebP en DigitalOcean Spaces lleva tu sello diagonal quemado en píxeles, y en pantalla se activa el escudo dinámico seleccionado.
                </p>
              </div>

              <button
                onClick={handleSaveBrand}
                disabled={savingBrand}
                className="w-full sm:w-auto rounded-xl bg-amber-400 px-5 py-2.5 sm:py-2 text-xs font-bold text-black hover:bg-amber-300 transition disabled:opacity-50"
              >
                {savingBrand ? 'Guardando...' : 'Guardar Cambios'}
              </button>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  Vista Previa en Vivo
                </h2>
                <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {watermarkMode === 'ANTI_AI_SCAN' ? 'Escáner Anti-IA activo' : 'Modo Clásico'}
                </span>
              </div>
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black border border-white/[0.08]">
                <AntiAiPhotoShield
                  src="https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?w=900&auto=format&fit=crop&q=80"
                  alt="Preview Anti-IA"
                  seedId="brand-live-preview"
                  mode={watermarkMode}
                  watermarkText={watermarkText}
                  watermarkOpacity={watermarkOpacity}
                  variant="card"
                />
              </div>
              <p className="mt-2.5 text-[11px] text-gray-400">
                Así verán tus compradores las fotos en la galería y al ampliarlas en el Lightbox (tanto en iPhone como en computadora).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 7: PERFIL (/dashboard/perfil)                             */}
      {/* ============================================================== */}
      {section === 'perfil' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Perfil, Vitrina y Medios de Cobro
            </h1>
            <p className="text-xs text-gray-400">
              Actualiza tu foto de perfil, datos públicos, enlace de vitrina y cuenta CLABE en México.
            </p>
          </div>

          {/* Avatar Upload Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400/40 bg-zinc-900">
                {user.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={user.name}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-amber-400 text-2xl font-black text-black">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div>
                <h2 className="text-sm font-bold text-white">Foto de Perfil</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  Se muestra en tu vitrina pública, tarjetas de eventos y menú superior.
                </p>
                <p className="text-[11px] text-gray-500 mt-1">
                  JPG, PNG o WEBP (se optimiza automáticamente a 400×400 px en DigitalOcean Spaces).
                </p>
              </div>
            </div>

            <div>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingAvatar}
                onClick={() => avatarInputRef.current?.click()}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-white/[0.08] border border-white/[0.12] px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-400 hover:text-black hover:border-amber-400 transition disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{uploadingAvatar ? 'Subiendo foto...' : 'Cambiar foto de perfil'}</span>
              </button>
            </div>
          </div>

          {/* Embedded Stripe Connect Onboarding & Readiness (Accounts v2 + Connect.js) */}
          <StripeConnectOnboarding onStatusSynced={() => refreshUser()} />

          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 space-y-5"
          >
            <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-white">Mercado Pago México</p>
                <p className="text-[11px] text-gray-400">
                  Recibe pagos con Tarjeta, Débito, SPEI y OXXO Pay
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPaymentConfigOpen(true)}
                className={`w-full sm:w-auto rounded-full px-3.5 py-2 sm:py-1 text-[11px] font-bold transition ${
                  mpConfigured
                    ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                    : 'bg-amber-400 text-black hover:bg-amber-300'
                }`}
              >
                {mpConfigured ? 'Configurado ✓' : 'Configurar ahora'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-gray-300 font-medium mb-1">Nombre Público de Fotógrafo</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-medium mb-1">Usuario de Vitrina (URL)</label>
                <div className="flex">
                  <span className="inline-flex shrink-0 items-center rounded-l-xl border border-r-0 border-white/[0.1] bg-white/[0.04] px-2.5 sm:px-3 text-[11px] text-gray-400">
                    fototime.mx/p/
                  </span>
                  <input
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="min-w-0 w-full rounded-r-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono text-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 font-medium mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-gray-400 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-medium mb-1">CLABE Interbancaria (18 dígitos)</label>
                <input
                  type="text"
                  maxLength={18}
                  placeholder="012180001234567890"
                  value={editClabe}
                  onChange={(e) => setEditClabe(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-medium mb-1">Instagram</label>
                <input
                  type="text"
                  placeholder="@tucuenta"
                  value={editInstagram}
                  onChange={(e) => setEditInstagram(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-medium mb-1">Sitio Web</label>
                <input
                  type="url"
                  placeholder="https://tusitio.mx"
                  value={editWebsite}
                  onChange={(e) => setEditWebsite(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-gray-300 font-medium mb-1">Biografía corta</label>
              <textarea
                rows={3}
                placeholder="Especialista en maratones, ciclismo y eventos en México..."
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full sm:w-auto rounded-xl bg-amber-400 px-5 py-3 sm:py-2.5 text-xs font-bold text-black hover:bg-amber-300 transition disabled:opacity-50"
            >
              {savingProfile ? 'Guardando...' : 'Guardar Perfil'}
            </button>
          </form>

          {/* Security / Change Password Card */}
          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Lock className="h-4 w-4 text-amber-400" /> Seguridad y Contraseña
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Cambia tu contraseña de acceso en cualquier momento (mínimo 8 caracteres).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasswords((prev) => !prev)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-gray-300 hover:text-white"
              >
                {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                <span>{showPasswords ? 'Ocultar' : 'Mostrar'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-gray-300 font-medium mb-1">Contraseña Actual *</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-medium mb-1">Nueva Contraseña *</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-medium mb-1">Confirmar Nueva *</label>
                <input
                  type={showPasswords ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Repite la contraseña"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full sm:w-auto rounded-xl border border-amber-400/40 bg-amber-400/15 px-5 py-3 sm:py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-400 hover:text-black transition disabled:opacity-50"
            >
              {savingPassword ? 'Actualizando...' : 'Actualizar Contraseña'}
            </button>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* VIEW 8: ALMACENAMIENTO (/dashboard/almacenamiento)             */}
      {/* ============================================================== */}
      {section === 'almacenamiento' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                DigitalOcean Spaces • Cifrado Privado
              </span>
              <h1 className="mt-1 font-display text-2xl font-bold text-white">
                {t.dashboardNav.storageTitle}
              </h1>
              <p className="text-xs text-gray-400">{t.dashboardNav.storageSubtitle}</p>
            </div>

            <Link
              href="/dashboard/planes"
              className="inline-flex w-full sm:w-fit items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 sm:py-2 text-xs font-bold text-black hover:bg-amber-300 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.dashboardNav.expandCapacity}</span>
            </Link>
          </div>

          {/* Main Usage Progress Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400">
                  <HardDrive className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    Plan {storage?.plan || user.plan || 'STARTER'} ({storage?.storageGbLimit ?? 5} GB)
                  </p>
                  <p className="text-xs text-gray-400">
                    {t.dashboardNav.used}: <strong className="text-white">{formatBytes(storage?.usedBytes ?? 0)}</strong> /{' '}
                    <strong className="text-amber-400">{storage?.storageGbLimit ?? 5} GB</strong> · {t.dashboardNav.remaining}:{' '}
                    <strong className="text-emerald-400">{formatBytes(storage?.remainingBytes ?? 0)}</strong>
                  </p>
                </div>
              </div>

              <span className="text-sm font-black text-amber-400">
                {dataLoading ? '—' : `${storage?.usagePercent ?? 0}%`}
              </span>
            </div>

            <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500 transition-all duration-500"
                style={{ width: `${Math.max(storage?.usedBytes ? 2 : 0, storage?.usagePercent ?? 0)}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4 text-xs">
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <span className="text-[10px] font-bold uppercase text-gray-400">{t.dashboardNav.originalsHd}</span>
                <p className="mt-1 font-bold text-white text-base">
                  {dataLoading ? '—' : formatBytes(storage?.originalsBytes ?? 0)}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <span className="text-[10px] font-bold uppercase text-gray-400">{t.dashboardNav.webpPreviews}</span>
                <p className="mt-1 font-bold text-white text-base">
                  {dataLoading ? '—' : formatBytes(storage?.previewsBytes ?? 0)}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <span className="text-[10px] font-bold uppercase text-gray-400">{t.dashboardNav.activeAlbums}</span>
                <p className="mt-1 font-bold text-white text-base">
                  {dataLoading
                    ? '—'
                    : `${storage?.albumsCount ?? 0} / ${storage?.maxEvents ?? '∞'}`}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                <span className="text-[10px] font-bold uppercase text-gray-400">{t.dashboardNav.photoLimit}</span>
                <p className="mt-1 font-bold text-amber-300 text-xs">
                  {storage?.maxPhotosLabel || '1,500 por evento'}
                </p>
              </div>
            </div>
          </div>

          {/* Per-album Storage Breakdown */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] overflow-hidden">
            <div className="border-b border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Shield className="h-4 w-4 shrink-0 text-emerald-400" /> Desglose por Álbum en DigitalOcean Spaces
              </h2>
              <span className="text-xs text-gray-400">{storage?.totalPhotos ?? 0} foto(s) totales</span>
            </div>

            {/* Mobile Album Storage Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {!storage?.albums.length ? (
                <div className="p-8 text-center text-xs text-gray-400">
                  Todavía no tienes álbumes con archivos en almacenamiento.
                </div>
              ) : (
                storage.albums.map((alb) => (
                  <div key={alb.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate">{alb.title}</p>
                        <p className="text-[11px] text-gray-400">{alb.photosCount} foto(s)</p>
                      </div>
                      <span className="shrink-0 text-sm font-black text-amber-400">
                        {formatBytes(alb.totalBytes)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                        <span className="text-gray-400 block">Originales HD</span>
                        <span className="font-bold text-gray-200">{formatBytes(alb.originalsBytes)}</span>
                      </div>
                      <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                        <span className="text-gray-400 block">Previews WebP</span>
                        <span className="font-bold text-gray-200">{formatBytes(alb.previewsBytes)}</span>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <Link
                        href="/dashboard/eventos"
                        className="text-amber-400 hover:underline font-bold"
                      >
                        Gestionar →
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Album Storage Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] bg-white/[0.02] text-gray-400">
                  <tr>
                    <th className="p-3.5 font-semibold">Álbum</th>
                    <th className="p-3.5 font-semibold">Fotos</th>
                    <th className="p-3.5 font-semibold">Originales (AES256)</th>
                    <th className="p-3.5 font-semibold">Previews WebP</th>
                    <th className="p-3.5 font-semibold">Total Usado</th>
                    <th className="p-3.5 font-semibold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-gray-300">
                  {!storage?.albums.length ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-400">
                        Todavía no tienes álbumes con archivos en almacenamiento.
                      </td>
                    </tr>
                  ) : (
                    storage.albums.map((alb) => (
                      <tr key={alb.id} className="hover:bg-white/[0.02]">
                        <td className="p-3.5 font-medium text-white">{alb.title}</td>
                        <td className="p-3.5">{alb.photosCount}</td>
                        <td className="p-3.5">{formatBytes(alb.originalsBytes)}</td>
                        <td className="p-3.5">{formatBytes(alb.previewsBytes)}</td>
                        <td className="p-3.5 font-bold text-amber-400">{formatBytes(alb.totalBytes)}</td>
                        <td className="p-3.5">
                          <Link
                            href="/dashboard/eventos"
                            className="text-amber-400 hover:underline font-semibold"
                          >
                            Gestionar →
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Crear Nuevo Álbum */}
      {isCreateEventOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
          <form
            onSubmit={handleCreateEvent}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#11131a] p-5 sm:p-6 shadow-2xl"
          >
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-amber-400" /> Crear Nuevo Álbum en México
            </h3>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block text-gray-300 font-semibold mb-1">Título del Evento *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Medio Maratón Monterrey 21K"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Categoría *</label>
                  <select
                    value={newEventCategory}
                    onChange={(e) => setNewEventCategory(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  >
                    <option value="RUNNING">Running / Maratón</option>
                    <option value="CYCLING">Ciclismo</option>
                    <option value="SPORTS">Deportes</option>
                    <option value="WEDDING">Bodas</option>
                    <option value="GRADUATION">Graduaciones</option>
                    <option value="CORPORATE">Corporativo</option>
                    <option value="OTHER">Otros</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Fecha del Evento *</label>
                  <input
                    type="date"
                    required
                    value={newEventDate}
                    onChange={(e) => setNewEventDate(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 font-semibold mb-1">Ubicación / Ciudad *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Parque Fundidora, Monterrey, N.L."
                  value={newEventLocation}
                  onChange={(e) => setNewEventLocation(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Precio / Foto (MXN) *</label>
                  <input
                    type="number"
                    required
                    min="10"
                    value={newEventPrice}
                    onChange={(e) => setNewEventPrice(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">
                    Paquete “Todas mis fotos” (MXN) *
                  </label>
                  <input
                    type="number"
                    required
                    min="10"
                    value={newEventRunnerPackPrice}
                    onChange={(e) => setNewEventRunnerPackPrice(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Estado inicial de galería</label>
                  <select
                    value={newEventGalleryStatus}
                    onChange={(e) =>
                      setNewEventGalleryStatus(e.target.value as 'COMING_SOON' | 'READY')
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  >
                    <option value="COMING_SOON">Próximamente (captar avisos)</option>
                    <option value="READY">Galería lista</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Álbum Completo (MXN)</label>
                  <input
                    type="number"
                    min="10"
                    value={newEventAlbumPrice}
                    onChange={(e) => setNewEventAlbumPrice(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 font-semibold mb-1">Descripción (opcional)</label>
                <textarea
                  rows={2}
                  placeholder="Kilómetros cubiertos, puntos de ruta o detalles..."
                  value={newEventDescription}
                  onChange={(e) => setNewEventDescription(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCreateEventOpen(false)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-semibold text-gray-300 hover:bg-white/[0.05]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creatingEvent}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-black hover:bg-amber-300 disabled:opacity-50"
              >
                {creatingEvent ? 'Creando...' : 'Crear Álbum'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Configurar Cobros */}
      {isPaymentConfigOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
          <form
            onSubmit={handleSavePaymentConfig}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#11131a] p-5 sm:p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-amber-400" />
                <h3 className="text-base font-bold text-white">Vincular Medios de Cobro</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPaymentConfigOpen(false)}
                className="rounded-lg p-1 text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-amber-300">
                <p className="font-bold">Mercado Pago México & SPEI</p>
                <p className="mt-1 text-[11px] text-gray-300">
                  Permite a tus clientes pagar en Pesos Mexicanos (MXN) con tarjeta, transferencia SPEI o OXXO Pay.
                </p>
              </div>

              <div>
                <label className="block text-gray-300 font-semibold mb-1">
                  Collector ID / Referencia Mercado Pago México
                </label>
                <input
                  type="text"
                  placeholder="Ej. MP-COLLECTOR-123456"
                  value={mpCollectorId}
                  onChange={(e) => setMpCollectorId(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-semibold mb-1">
                  CLABE Interbancaria en México (18 dígitos)
                </label>
                <input
                  type="text"
                  maxLength={18}
                  placeholder="012180001234567890"
                  value={editClabe}
                  onChange={(e) => setEditClabe(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-white/[0.08] pt-4">
              <button
                type="button"
                onClick={() => setIsPaymentConfigOpen(false)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 text-xs font-semibold text-gray-300 hover:bg-white/[0.05]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingPayment}
                className="rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-black hover:bg-amber-300 transition disabled:opacity-50"
              >
                {savingPayment ? 'Guardando...' : 'Guardar y Conectar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

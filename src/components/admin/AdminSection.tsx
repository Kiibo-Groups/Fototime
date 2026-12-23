'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Users,
  HardDrive,
  KeyRound,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
  Search,
  Ban,
  ShieldCheck,
  Key,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Camera,
  BellRing,
  Send,
  MessageSquare,
  Sliders,
} from 'lucide-react';
import AntiAiPhotoShield from '@/components/AntiAiPhotoShield';

export type AdminSectionType =
  | 'kpis'
  | 'usuarios'
  | 'almacenamiento'
  | 'configuracion'
  | 'ventas';

interface AdminKPIs {
  totalUsers: number;
  photographersCount: number;
  bannedUsersCount: number;
  eventsCount: number;
  publishedEventsCount: number;
  photosCount: number;
  paidOrdersCount: number;
  pendingOrdersCount: number;
  refundedOrdersCount: number;
  gmvTotal: number;
  platformFeeTotal: number;
  netPayoutsTotal: number;
}

interface AdminOrder {
  id: string;
  customerName: string;
  customerEmail: string;
  eventTitle: string;
  eventSlug: string;
  photographerName: string;
  itemsCount: number;
  totalAmount: number;
  platformFee: number;
  netAmount: number;
  gateway: string;
  stripePaymentIntentId?: string | null;
  stripeRefundId?: string | null;
  stripeDisputeId?: string | null;
  stripeDisputeStatus?: string | null;
  stripeDisputeReason?: string | null;
  paymentFailureMessage?: string | null;
  orderType?: string;
  runnerDorsal?: string | null;
  status: string;
  downloadToken: string;
  createdAt: string;
}

interface AdminEvent {
  id: string;
  slug: string;
  title: string;
  category: string;
  location: string;
  isPublished: boolean;
  galleryStatus?: 'COMING_SOON' | 'READY';
  pricePerPhoto: number;
  runnerPackPrice?: number | null;
  photographerName: string;
  photographerUsername: string | null;
  photosCount: number;
  ordersCount: number;
  pendingAlertsCount?: number;
  notifiedAlertsCount?: number;
}

interface AdminUser {
  id: string;
  name: string;
  email: string;
  username: string | null;
  role: 'PHOTOGRAPHER' | 'CUSTOMER' | 'ADMIN';
  plan: 'STARTER' | 'PRO' | 'AGENCY';
  isBanned: boolean;
  bannedReason: string | null;
  customStorageGb: number | null;
  eventsCount: number;
  couponsCount: number;
  createdAt: string;
}

interface AdminStorageData {
  global: {
    originalsCount: number;
    originalsBytes: number;
    previewsCount: number;
    previewsBytes: number;
    avatarsCount: number;
    avatarsBytes: number;
    totalBytes: number;
  };
  users: {
    id: string;
    name: string;
    email: string;
    username: string | null;
    plan: string;
    customStorageGb: number | null;
    limitGb: number;
    eventsCount: number;
    photosCount: number;
    originalsBytes: number;
    previewsBytes: number;
    totalBytes: number;
    usagePercent: number;
  }[];
}

interface SettingItem {
  value: string;
  maskedValue?: string;
  isSecret: boolean;
  configured: boolean;
  needsReentry?: boolean;
  source: string;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const k = 1024;
  if (bytes < k * k) return `${(bytes / k).toFixed(1)} KB`;
  if (bytes < k * k * k) return `${(bytes / (k * k)).toFixed(2)} MB`;
  return `${(bytes / (k * k * k)).toFixed(2)} GB`;
}

export default function AdminSection({ section }: { section: AdminSectionType }) {
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Data states
  const [kpis, setKpis] = useState<AdminKPIs | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [storage, setStorage] = useState<AdminStorageData | null>(null);
  const [settings, setSettings] = useState<Record<string, SettingItem>>({});
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>({});

  // Users filters & edit modal
  const [userQuery, setUserQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserRole, setEditUserRole] = useState<'PHOTOGRAPHER' | 'CUSTOMER' | 'ADMIN'>('PHOTOGRAPHER');
  const [editUserPlan, setEditUserPlan] = useState<'STARTER' | 'PRO' | 'AGENCY'>('STARTER');
  const [editUserQuota, setEditUserQuota] = useState('');
  const [tempPasswordBanner, setTempPasswordBanner] = useState<{ email: string; password: string } | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testingStorage, setTestingStorage] = useState(false);
  const [notifyingEventId, setNotifyingEventId] = useState<string | null>(null);
  const [refundingOrderId, setRefundingOrderId] = useState<string | null>(null);
  const [adminCurrentPw, setAdminCurrentPw] = useState('');
  const [adminNewPw, setAdminNewPw] = useState('');
  const [adminConfirmPw, setAdminConfirmPw] = useState('');
  const [savingAdminPw, setSavingAdminPw] = useState(false);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (section === 'kpis' || section === 'ventas') {
        const res = await fetch('/api/admin/summary', { credentials: 'include', cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setKpis(data.kpis);
          setOrders(data.recentOrders || []);
          setEvents(data.recentEvents || []);
        }
      } else if (section === 'usuarios') {
        const res = await fetch('/api/admin/users', { credentials: 'include', cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setUsers(data.users || []);
        }
      } else if (section === 'almacenamiento') {
        const res = await fetch('/api/admin/storage', { credentials: 'include', cache: 'no-store' });
        if (res.ok) {
          setStorage(await res.json());
        }
      } else if (section === 'configuracion') {
        const res = await fetch('/api/admin/settings', { credentials: 'include', cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setSettings(data.settings || {});
          const initialForm: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.settings || {}) as [string, SettingItem][]) {
            // Keep secret inputs empty so users never accidentally submit masked bullets (••••)
            initialForm[k] = v.isSecret ? '' : v.value;
          }
          setSettingsForm(initialForm);
        } else {
          const errData = await res.json().catch(() => ({}));
          showToast('error', errData.error || 'No se pudieron cargar las configuraciones.');
        }
      }
    } catch (e) {
      console.error('Error loading admin data:', e);
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openEditUser = (u: AdminUser) => {
    setEditingUser(u);
    setEditUserName(u.name);
    setEditUserRole(u.role);
    setEditUserPlan(u.plan);
    setEditUserQuota(u.customStorageGb ? String(u.customStorageGb) : '');
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      const res = await fetch(`/api/admin/users/${editingUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          name: editUserName,
          role: editUserRole,
          plan: editUserPlan,
          customStorageGb: editUserQuota ? Number(editUserQuota) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al actualizar usuario.');
      setUsers((prev) => prev.map((u) => (u.id === editingUser.id ? { ...u, ...data.user } : u)));
      setEditingUser(null);
      showToast('success', `Usuario ${data.user.email} actualizado.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar.');
    }
  };

  const handleToggleBan = async (u: AdminUser) => {
    const nextBan = !u.isBanned;
    const reason = nextBan
      ? window.prompt(`Motivo de suspensión para ${u.email}:`, 'Incumplimiento de términos') || 'Suspendido por administración'
      : null;

    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isBanned: nextBan, bannedReason: reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al cambiar estado de baneo.');
      setUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, ...data.user } : item)));
      showToast('success', nextBan ? `Cuenta ${u.email} suspendida.` : `Cuenta ${u.email} reactivada.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar baneo.');
    }
  };

  const handleResetUserPassword = async (u: AdminUser) => {
    try {
      const res = await fetch(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ generateTempPassword: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al generar contraseña.');
      setTempPasswordBanner({ email: u.email, password: data.tempPassword });
      showToast('success', `Contraseña temporal generada para ${u.email}.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al restablecer clave.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al guardar configuración.');
      await loadData();
      const count = Array.isArray(data.savedKeys) ? data.savedKeys.length : 0;
      showToast(
        'success',
        `¡Configuración guardada y cifrada en PostgreSQL (${count} parámetro${count === 1 ? '' : 's'} actualizado${count === 1 ? '' : 's'})!`
      );
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleEventModeration = async (ev: AdminEvent) => {
    try {
      const res = await fetch(`/api/admin/events/${ev.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isPublished: !ev.isPublished }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al moderar.');
      setEvents((prev) =>
        prev.map((item) => (item.id === ev.id ? { ...item, isPublished: data.event.isPublished } : item))
      );
      showToast('success', data.event.isPublished ? 'Álbum publicado.' : 'Álbum ocultado.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al moderar evento.');
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: string) => {
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Error al actualizar orden.');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      showToast('success', `Orden actualizada a ${status}.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar orden.');
    }
  };

  const handleRefundStripeOrder = async (o: AdminOrder) => {
    const confirmed = window.confirm(
      `¿Reembolsar $${o.totalAmount} MXN en Stripe con reverse_transfer=true (recuperando la transferencia del vendedor y reembolsando la comisión)?`
    );
    if (!confirmed) return;
    setRefundingOrderId(o.id);
    try {
      const res = await fetch(`/api/admin/orders/${o.id}/refund`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ refundApplicationFee: true, reason: 'requested_by_customer' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo reembolsar en Stripe.');
      setOrders((prev) =>
        prev.map((item) =>
          item.id === o.id
            ? { ...item, status: 'REFUNDED', stripeRefundId: data.refundId }
            : item
        )
      );
      showToast('success', `Reembolso Stripe procesado (${data.refundId}) con reverse_transfer.`);
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al reembolsar en Stripe.');
    } finally {
      setRefundingOrderId(null);
    }
  };

  const handleAdminChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (adminNewPw.length < 8) {
      showToast('error', 'La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (adminNewPw !== adminConfirmPw) {
      showToast('error', 'Las contraseñas nuevas no coinciden.');
      return;
    }
    setSavingAdminPw(true);
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: adminCurrentPw,
          newPassword: adminNewPw,
          confirmPassword: adminConfirmPw,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo actualizar la contraseña.');
      setAdminCurrentPw('');
      setAdminNewPw('');
      setAdminConfirmPw('');
      showToast('success', data.message || 'Contraseña SuperAdmin actualizada.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al actualizar contraseña.');
    } finally {
      setSavingAdminPw(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    try {
      const res = await fetch('/api/admin/settings/test-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ to: testEmailTo.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error enviando correo de prueba.');
      showToast('success', data.message || 'Correo de prueba enviado.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error enviando correo de prueba.');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleTestStorage = async () => {
    setTestingStorage(true);
    try {
      const res = await fetch('/api/admin/settings/test-storage', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error conectando con DigitalOcean Spaces.');
      showToast('success', data.message || 'Conexión al bucket verificada.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error al probar el bucket.');
    } finally {
      setTestingStorage(false);
    }
  };

  const renderSecretBadge = (key: string) => {
    const item = settings[key];
    if (!item) return null;
    if (item.needsReentry) {
      return (
        <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
          ⚠ Reingresar llave
        </span>
      );
    }
    if (item.configured) {
      return (
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 font-mono">
          ✓ {item.maskedValue || item.value} ({item.source === 'database' ? 'BD' : '.env'})
        </span>
      );
    }
    return (
      <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-semibold text-gray-400">
        Sin configurar
      </span>
    );
  };

  const handleAdminNotifyEvent = async (ev: AdminEvent) => {
    if (ev.photosCount === 0) {
      showToast('error', 'Este evento aún no tiene fotos subidas.');
      return;
    }
    const pending = ev.pendingAlertsCount ?? 0;
    if (!window.confirm(`¿Marcar "${ev.title}" como lista y enviar aviso a ${pending} corredor(es) pendientes?`)) {
      return;
    }
    setNotifyingEventId(ev.id);
    try {
      const res = await fetch(`/api/events/${ev.id}/notify-ready`, {
        method: 'POST',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error enviando avisos.');
      setEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id
            ? {
                ...item,
                galleryStatus: data.event.galleryStatus,
                isPublished: data.event.isPublished,
                pendingAlertsCount: data.event.pendingAlertsCount,
                notifiedAlertsCount: data.event.notifiedAlertsCount,
              }
            : item
        )
      );
      showToast(
        'success',
        `Avisos procesados: ${data.dispatch.emailsSent} correo(s)${data.dispatch.whatsappSent ? ` · ${data.dispatch.whatsappSent} WA` : ''}${data.dispatch.failedCount ? ` · ${data.dispatch.failedCount} fallidos` : ''}.`
      );
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Error enviando avisos.');
    } finally {
      setNotifyingEventId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    const q = userQuery.toLowerCase().trim();
    const matchQuery =
      !q ||
      u.email.toLowerCase().includes(q) ||
      u.name.toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q);
    return matchRole && matchQuery;
  });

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
      {/* 1. RESUMEN Y KPIS                                              */}
      {/* ============================================================== */}
      {section === 'kpis' && (
        <div className="space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
              Control Ejecutivo
            </span>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
              KPIs Globales de Fototime MX
            </h1>
            <p className="text-xs text-gray-400">
              Métricas en tiempo real de ingresos, comisiones netas, usuarios y volumen de fotos.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-5">
              <span className="text-xs text-gray-400 font-medium">Volumen Bruto (GMV)</span>
              <p className="mt-1.5 sm:mt-2 font-display text-2xl sm:text-3xl font-black text-white">
                {loading ? '—' : `$${(kpis?.gmvTotal ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`}{' '}
                <span className="text-xs font-normal text-gray-400">MXN</span>
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 sm:p-5">
              <span className="text-xs text-emerald-300 font-medium">Ganancia Neta Plataforma (Fees)</span>
              <p className="mt-1.5 sm:mt-2 font-display text-2xl sm:text-3xl font-black text-emerald-400">
                {loading ? '—' : `$${(kpis?.platformFeeTotal ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`}{' '}
                <span className="text-xs font-normal text-emerald-300/80">MXN</span>
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 sm:p-5">
              <span className="text-xs text-gray-400 font-medium">Neto a Fotógrafos</span>
              <p className="mt-1.5 sm:mt-2 font-display text-2xl sm:text-3xl font-black text-amber-400">
                {loading ? '—' : `$${(kpis?.netPayoutsTotal ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`}{' '}
                <span className="text-xs font-normal text-gray-400">MXN</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase text-gray-400">Usuarios Totales</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : kpis?.totalUsers ?? 0}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">
                {kpis?.photographersCount ?? 0} fotógrafos · {kpis?.bannedUsersCount ?? 0} baneados
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase text-gray-400">Álbumes</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : kpis?.eventsCount ?? 0}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">
                {kpis?.publishedEventsCount ?? 0} publicados
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase text-gray-400">Fotos Alojadas</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : (kpis?.photosCount ?? 0).toLocaleString('es-MX')}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">DigitalOcean Spaces</p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase text-gray-400">Órdenes Pagadas</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : kpis?.paidOrdersCount ?? 0}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">
                {kpis?.pendingOrdersCount ?? 0} pendientes · {kpis?.refundedOrdersCount ?? 0} reembolsadas
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Link
              href="/portal-control-ft/usuarios"
              className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 hover:border-amber-400/40 transition"
            >
              <Users className="h-5 w-5 text-amber-400" />
              <h3 className="mt-3 text-sm font-bold text-white">Gestionar Usuarios</h3>
              <p className="mt-1 text-xs text-gray-400">Baneos, planes y claves temporales</p>
            </Link>
            <Link
              href="/portal-control-ft/almacenamiento"
              className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 hover:border-amber-400/40 transition"
            >
              <HardDrive className="h-5 w-5 text-amber-400" />
              <h3 className="mt-3 text-sm font-bold text-white">Almacenamiento Global</h3>
              <p className="mt-1 text-xs text-gray-400">Consumo del bucket y por fotógrafo</p>
            </Link>
            <Link
              href="/portal-control-ft/configuracion"
              className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 hover:border-amber-400/40 transition"
            >
              <KeyRound className="h-5 w-5 text-amber-400" />
              <h3 className="mt-3 text-sm font-bold text-white">API Keys y Fees</h3>
              <p className="mt-1 text-xs text-gray-400">Mercado Pago, Stripe y comisiones</p>
            </Link>
            <Link
              href="/portal-control-ft/ventas"
              className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 hover:border-amber-400/40 transition"
            >
              <ShoppingBag className="h-5 w-5 text-amber-400" />
              <h3 className="mt-3 text-sm font-bold text-white">Órdenes y Eventos</h3>
              <p className="mt-1 text-xs text-gray-400">Auditoría y moderación</p>
            </Link>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. USUARIOS, BANEOS Y RECUPERACIÓN                             */}
      {/* ============================================================== */}
      {section === 'usuarios' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Gestión de Usuarios, Baneos y Recuperación
            </h1>
            <p className="text-xs text-gray-400">
              Administra fotógrafos, clientes, asigna planes, suspende cuentas o genera contraseñas temporales.
            </p>
          </div>

          {tempPasswordBanner && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-xs">
              <div className="min-w-0">
                <p className="font-bold text-amber-300 break-all">
                  Contraseña temporal generada para {tempPasswordBanner.email}:
                </p>
                <p className="mt-1 font-mono text-sm font-black text-white select-all">
                  {tempPasswordBanner.password}
                </p>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(tempPasswordBanner.password);
                  showToast('success', 'Contraseña copiada al portapapeles.');
                }}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 font-bold text-black hover:bg-amber-300 shrink-0"
              >
                <Copy className="h-3.5 w-3.5" /> Copiar
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Buscar por nombre, correo o @usuario..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#11131a] pl-10 pr-4 py-2.5 text-xs text-white"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-white/[0.1] bg-[#11131a] px-3 py-2.5 text-xs text-white"
            >
              <option value="ALL">Todos los roles</option>
              <option value="PHOTOGRAPHER">Fotógrafos</option>
              <option value="CUSTOMER">Compradores</option>
            </select>
          </div>

          {/* Mobile Users Cards */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-8 text-center text-xs text-gray-400">
                Cargando usuarios...
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-8 text-center text-xs text-gray-400">
                No se encontraron usuarios con esos filtros.
              </div>
            ) : (
              filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-white truncate">{u.name}</p>
                      <p className="text-[11px] text-gray-400 break-all">{u.email}</p>
                      {u.username && (
                        <p className="text-[10px] font-mono text-amber-400">@{u.username}</p>
                      )}
                    </div>
                    {u.isBanned ? (
                      <span className="shrink-0 rounded-full bg-red-500/20 px-2.5 py-0.5 text-[10px] font-bold text-red-400">
                        Baneado
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400">
                        Activo
                      </span>
                    )}
                  </div>

                  {u.isBanned && u.bannedReason && (
                    <p className="rounded-lg bg-red-500/10 border border-red-500/20 px-2.5 py-1.5 text-[11px] text-red-300">
                      Motivo: {u.bannedReason}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded bg-white/[0.06] px-2 py-0.5 font-bold text-white">
                      {u.role}
                    </span>
                    <span className="rounded bg-amber-400/15 px-2 py-0.5 font-bold text-amber-300">
                      {u.plan}
                    </span>
                    <span className="rounded bg-white/[0.04] px-2 py-0.5 text-gray-300">
                      {u.eventsCount} álbum(es)
                    </span>
                    {u.customStorageGb && (
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
                        Cuota: {u.customStorageGb} GB
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-white/[0.06] pt-3">
                    <button
                      onClick={() => openEditUser(u)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-white/[0.06] py-2 text-[11px] font-semibold text-gray-200 active:scale-95 transition"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Editar
                    </button>
                    <button
                      onClick={() => handleResetUserPassword(u)}
                      className="flex items-center justify-center gap-1 rounded-xl bg-amber-400/15 py-2 text-[11px] font-semibold text-amber-300 active:scale-95 transition"
                    >
                      <Key className="h-3.5 w-3.5" /> Clave
                    </button>
                    <button
                      onClick={() => handleToggleBan(u)}
                      className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold active:scale-95 transition ${
                        u.isBanned
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-red-500/15 text-red-300'
                      }`}
                    >
                      {u.isBanned ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" /> Activar
                        </>
                      ) : (
                        <>
                          <Ban className="h-3.5 w-3.5" /> Banear
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Users Table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#11131a]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-white/[0.02] text-gray-400">
                <tr>
                  <th className="p-3.5 font-semibold">Usuario</th>
                  <th className="p-3.5 font-semibold">Rol / Plan</th>
                  <th className="p-3.5 font-semibold">Álbumes</th>
                  <th className="p-3.5 font-semibold">Estado</th>
                  <th className="p-3.5 font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-gray-300">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-gray-400">Cargando usuarios...</td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.02]">
                      <td className="p-3.5">
                        <p className="font-bold text-white">{u.name}</p>
                        <p className="text-[11px] text-gray-400">{u.email}</p>
                        {u.username && (
                          <p className="text-[10px] font-mono text-amber-400">@{u.username}</p>
                        )}
                      </td>
                      <td className="p-3.5">
                        <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[10px] font-bold text-white">
                          {u.role}
                        </span>
                        <span className="ml-1.5 rounded bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          {u.plan}
                        </span>
                        {u.customStorageGb && (
                          <p className="text-[10px] text-emerald-400 mt-1">Cuota: {u.customStorageGb} GB</p>
                        )}
                      </td>
                      <td className="p-3.5">{u.eventsCount}</td>
                      <td className="p-3.5">
                        {u.isBanned ? (
                          <div>
                            <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-400">
                              Baneado
                            </span>
                            {u.bannedReason && (
                              <p className="text-[10px] text-red-300/80 mt-1 max-w-[160px] truncate">
                                {u.bannedReason}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                            Activo
                          </span>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => openEditUser(u)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-gray-200 hover:bg-white/[0.12]"
                          >
                            <Edit3 className="h-3 w-3" /> Editar
                          </button>
                          <button
                            onClick={() => handleResetUserPassword(u)}
                            title="Generar contraseña temporal"
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/25"
                          >
                            <Key className="h-3 w-3" /> Clave Temp
                          </button>
                          <button
                            onClick={() => handleToggleBan(u)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                              u.isBanned
                                ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                                : 'bg-red-500/15 text-red-300 hover:bg-red-500/25'
                            }`}
                          >
                            {u.isBanned ? (
                              <>
                                <ShieldCheck className="h-3 w-3" /> Desbanear
                              </>
                            ) : (
                              <>
                                <Ban className="h-3 w-3" /> Banear
                              </>
                            )}
                          </button>
                        </div>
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
      {/* 3. ALMACENAMIENTO GLOBAL SPACES                                */}
      {/* ============================================================== */}
      {section === 'almacenamiento' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Gestor Global de Almacenamiento (DigitalOcean Spaces)
            </h1>
            <p className="text-xs text-gray-400">
              Consumo real del bucket completo y desglose por fotógrafo.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
              <span className="text-[10px] font-bold uppercase text-amber-300">Total Bucket Spaces</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : formatBytes(storage?.global.totalBytes ?? 0)}
              </p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase text-gray-400">Originales Privados</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : formatBytes(storage?.global.originalsBytes ?? 0)}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">{storage?.global.originalsCount ?? 0} archivos</p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase text-gray-400">Previews WebP</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : formatBytes(storage?.global.previewsBytes ?? 0)}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">{storage?.global.previewsCount ?? 0} archivos</p>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4">
              <span className="text-[10px] font-bold uppercase text-gray-400">Avatares</span>
              <p className="mt-2 font-display text-2xl font-black text-white">
                {loading ? '—' : formatBytes(storage?.global.avatarsBytes ?? 0)}
              </p>
              <p className="text-[11px] text-gray-500 mt-1">{storage?.global.avatarsCount ?? 0} archivos</p>
            </div>
          </div>

          {/* Mobile Storage Per Photographer Cards */}
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-8 text-center text-xs text-gray-400">
                Escaneando bucket...
              </div>
            ) : (
              (storage?.users || []).map((u) => (
                <div
                  key={u.id}
                  className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-4 space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-white truncate">{u.name}</p>
                      <p className="text-[11px] text-gray-400 break-all">{u.email}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                      {u.usagePercent}%
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-amber-500"
                      style={{ width: `${Math.min(100, Math.max(u.totalBytes > 0 ? 3 : 0, u.usagePercent))}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                      <span className="text-gray-400 block">Plan</span>
                      <span className="font-bold text-amber-400">
                        {u.plan} ({u.limitGb}G)
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                      <span className="text-gray-400 block">Fotos</span>
                      <span className="font-bold text-white">{u.photosCount}</span>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
                      <span className="text-gray-400 block">Usado</span>
                      <span className="font-bold text-white">{formatBytes(u.totalBytes)}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Desktop Storage Table */}
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#11131a]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/[0.08] bg-white/[0.02] text-gray-400">
                <tr>
                  <th className="p-3.5 font-semibold">Fotógrafo</th>
                  <th className="p-3.5 font-semibold">Plan / Cuota</th>
                  <th className="p-3.5 font-semibold">Fotos</th>
                  <th className="p-3.5 font-semibold">Originales</th>
                  <th className="p-3.5 font-semibold">Total Usado</th>
                  <th className="p-3.5 font-semibold">% Uso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-gray-300">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-gray-400">Escaneando bucket...</td>
                  </tr>
                ) : (
                  (storage?.users || []).map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.02]">
                      <td className="p-3.5">
                        <p className="font-bold text-white">{u.name}</p>
                        <p className="text-[11px] text-gray-400">{u.email}</p>
                      </td>
                      <td className="p-3.5">
                        <span className="font-bold text-amber-400">{u.plan}</span> ({u.limitGb} GB)
                      </td>
                      <td className="p-3.5">{u.photosCount}</td>
                      <td className="p-3.5">{formatBytes(u.originalsBytes)}</td>
                      <td className="p-3.5 font-bold text-white">{formatBytes(u.totalBytes)}</td>
                      <td className="p-3.5 text-amber-300 font-bold">{u.usagePercent}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. CONFIGURACIÓN DE API KEYS Y COMISIONES                      */}
      {/* ============================================================== */}
      {section === 'configuracion' && (
        <div className="space-y-8">
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              API Keys, Bucket, Escudo Anti-IA y Comisiones
            </h1>
            <p className="text-xs text-gray-400">
              Todas las llaves secretas se cifran con AES-256-GCM en PostgreSQL. Deja un campo secreto vacío para conservar la llave actual o pega una nueva para reemplazarla.
            </p>
          </div>

          {Object.values(settings).some((s) => s.needsReentry) && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-xs text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
              <div>
                <p className="font-bold text-amber-300">
                  Algunas llaves fueron cifradas con un JWT_SECRET distinto (ej. entre local y VPS)
                </p>
                <p className="mt-1 text-[11px] text-gray-300">
                  Asegúrate de usar el mismo <code className="text-amber-300">JWT_SECRET</code> en tu servidor y vuelve a pegar las llaves marcadas con <strong>⚠ Reingresar llave</strong> abajo y presiona Guardar.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Left Column: Mercado Pago + DigitalOcean Spaces */}
            <div className="space-y-6">
              {/* Mercado Pago */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                  <h2 className="text-sm font-bold text-white">Mercado Pago México</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      settings.MERCADOPAGO_ACCESS_TOKEN?.configured
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {settings.MERCADOPAGO_ACCESS_TOKEN?.configured ? 'Configurado ✓' : 'Sin token'}
                  </span>
                </div>

                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Entorno</label>
                  <select
                    value={settingsForm.MERCADOPAGO_MODE || 'sandbox'}
                    onChange={(e) => setSettingsForm({ ...settingsForm, MERCADOPAGO_MODE: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  >
                    <option value="sandbox">Sandbox (Pruebas)</option>
                    <option value="production">Producción (Real MXN)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Public Key</label>
                  <input
                    type="text"
                    placeholder="APP_USR-..."
                    value={settingsForm.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY || ''}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-gray-300 font-semibold">Access Token (Cifrado)</label>
                    {renderSecretBadge('MERCADOPAGO_ACCESS_TOKEN')}
                  </div>
                  <input
                    type="text"
                    placeholder="Pega nuevo Access Token (vacío = conservar actual)"
                    value={settingsForm.MERCADOPAGO_ACCESS_TOKEN || ''}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, MERCADOPAGO_ACCESS_TOKEN: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-gray-300 font-semibold">Webhook Secret (Opcional)</label>
                    {renderSecretBadge('MERCADOPAGO_WEBHOOK_SECRET')}
                  </div>
                  <input
                    type="text"
                    placeholder="Pega firma webhook (vacío = conservar actual)"
                    value={settingsForm.MERCADOPAGO_WEBHOOK_SECRET || ''}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, MERCADOPAGO_WEBHOOK_SECRET: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              {/* DigitalOcean Spaces (Bucket S3) */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3 gap-2">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <HardDrive className="h-4 w-4 text-amber-400" /> DigitalOcean Spaces (Bucket S3)
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      settings.S3_ACCESS_KEY_ID?.configured && settings.S3_SECRET_ACCESS_KEY?.configured
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-red-500/20 text-red-300'
                    }`}
                  >
                    {settings.S3_ACCESS_KEY_ID?.configured && settings.S3_SECRET_ACCESS_KEY?.configured
                      ? 'Configurado ✓'
                      : 'Pendiente'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Endpoint</label>
                    <input
                      type="text"
                      placeholder="https://sfo3.digitaloceanspaces.com"
                      value={settingsForm.S3_ENDPOINT || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, S3_ENDPOINT: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Región</label>
                    <input
                      type="text"
                      placeholder="sfo3"
                      value={settingsForm.S3_REGION || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, S3_REGION: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Nombre del Bucket</label>
                  <input
                    type="text"
                    placeholder="fototime-storage"
                    value={settingsForm.S3_BUCKET_NAME || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, S3_BUCKET_NAME: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-gray-300 font-semibold">Spaces Access Key ID (Cifrado)</label>
                    {renderSecretBadge('S3_ACCESS_KEY_ID')}
                  </div>
                  <input
                    type="text"
                    placeholder="DO00... (vacío = conservar actual)"
                    value={settingsForm.S3_ACCESS_KEY_ID || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, S3_ACCESS_KEY_ID: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-gray-300 font-semibold">Spaces Secret Key (Cifrado)</label>
                    {renderSecretBadge('S3_SECRET_ACCESS_KEY')}
                  </div>
                  <input
                    type="text"
                    placeholder="Secret Access Key (vacío = conservar actual)"
                    value={settingsForm.S3_SECRET_ACCESS_KEY || ''}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, S3_SECRET_ACCESS_KEY: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>

                <div className="border-t border-white/[0.06] pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-[11px] text-gray-400">
                    Guarda primero si editaste llaves arriba, luego verifica la conexión:
                  </span>
                  <button
                    type="button"
                    disabled={testingStorage}
                    onClick={handleTestStorage}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/25 disabled:opacity-50"
                  >
                    <HardDrive className="h-3.5 w-3.5" />
                    <span>{testingStorage ? 'Probando...' : 'Probar Bucket'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Fees, Stripe/Resend, WhatsApp */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4 text-xs">
                <h2 className="text-sm font-bold text-white border-b border-white/[0.06] pb-3">
                  Comisiones de Plataforma (%)
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Starter %</label>
                    <input
                      type="number"
                      step="0.5"
                      value={settingsForm.FEE_STARTER_PCT || '12'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, FEE_STARTER_PCT: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Pro %</label>
                    <input
                      type="number"
                      step="0.5"
                      value={settingsForm.FEE_PRO_PCT || '6'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, FEE_PRO_PCT: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 font-semibold mb-1">Agencia %</label>
                    <input
                      type="number"
                      step="0.5"
                      value={settingsForm.FEE_AGENCY_PCT || '3.5'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, FEE_AGENCY_PCT: e.target.value })}
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3 gap-2">
                  <h2 className="text-sm font-bold text-white">
                    Stripe Connect (Sandbox) & Correo (Resend)
                  </h2>
                  <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[10px] font-bold text-indigo-300">
                    Solo sk_test_ / pk_test_
                  </span>
                </div>
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">
                    Stripe Publishable Key (Sandbox pk_test_...)
                  </label>
                  <input
                    type="text"
                    placeholder="pk_test_..."
                    value={settingsForm.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ''}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-gray-300 font-semibold">Stripe Secret Key (Sandbox, Cifrado)</label>
                    {renderSecretBadge('STRIPE_SECRET_KEY')}
                  </div>
                  <input
                    type="text"
                    placeholder="sk_test_... (vacío = conservar actual)"
                    value={settingsForm.STRIPE_SECRET_KEY || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, STRIPE_SECRET_KEY: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                      <label className="text-gray-300 font-semibold">Webhook Secret (v1/CLI)</label>
                      {renderSecretBadge('STRIPE_WEBHOOK_SECRET')}
                    </div>
                    <input
                      type="text"
                      placeholder="whsec_... (vacío = conservar)"
                      value={settingsForm.STRIPE_WEBHOOK_SECRET || ''}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, STRIPE_WEBHOOK_SECRET: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                    />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                      <label className="text-gray-300 font-semibold">Thin Webhook Secret (v2 opc.)</label>
                      {renderSecretBadge('STRIPE_THIN_WEBHOOK_SECRET')}
                    </div>
                    <input
                      type="text"
                      placeholder="whsec_... (vacío = usa v1)"
                      value={settingsForm.STRIPE_THIN_WEBHOOK_SECRET || ''}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, STRIPE_THIN_WEBHOOK_SECRET: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                    />
                  </div>
                </div>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                    <label className="text-gray-300 font-semibold">Resend API Key (Cifrado)</label>
                    {renderSecretBadge('RESEND_API_KEY')}
                  </div>
                  <input
                    type="text"
                    placeholder="re_... (vacío = conservar actual)"
                    value={settingsForm.RESEND_API_KEY || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, RESEND_API_KEY: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Correo Remitente</label>
                  <input
                    type="email"
                    value={settingsForm.EMAIL_FROM || 'hola@fototime.mx'}
                    onChange={(e) => setSettingsForm({ ...settingsForm, EMAIL_FROM: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  />
                </div>

                {/* Test Email Box */}
                <div className="border-t border-white/[0.06] pt-3 space-y-2">
                  <label className="block text-[11px] font-semibold text-gray-300">
                    Probar plantilla de aviso por correo (guarda primero tu Resend API Key)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      placeholder="correo-prueba@dominio.com (vacío = tu correo admin)"
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                    />
                    <button
                      type="button"
                      disabled={sendingTestEmail}
                      onClick={handleSendTestEmail}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/25 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>{sendingTestEmail ? 'Enviando...' : 'Probar correo'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* WhatsApp Business API (Standby / Optional) */}
              <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-3 gap-2">
                  <h2 className="text-sm font-bold text-white flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-emerald-400" />
                    WhatsApp Business API (Opcional)
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      (settingsForm.WHATSAPP_PROVIDER || 'none') === 'none'
                        ? 'bg-zinc-800 text-gray-400'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {(settingsForm.WHATSAPP_PROVIDER || 'none') === 'none' ? 'En Standby' : 'Activo'}
                  </span>
                </div>

                <p className="text-[11px] text-gray-400 leading-relaxed">
                  Conector listo para activar cuando Fototime cuente con cuenta verificada ante Meta Cloud API o proveedor webhook. Mientras permanezca en standby, los avisos salen únicamente por correo sin afectar el flujo.
                </p>

                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Proveedor WhatsApp</label>
                  <select
                    value={settingsForm.WHATSAPP_PROVIDER || 'none'}
                    onChange={(e) => setSettingsForm({ ...settingsForm, WHATSAPP_PROVIDER: e.target.value })}
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  >
                    <option value="none">Desactivado / Standby (Solo Correo)</option>
                    <option value="meta_cloud">Meta WhatsApp Cloud API</option>
                    <option value="webhook">Proveedor Externo (Webhook HTTP)</option>
                  </select>
                </div>

                {settingsForm.WHATSAPP_PROVIDER === 'meta_cloud' && (
                  <>
                    <div>
                      <label className="block text-gray-300 font-semibold mb-1">Phone Number ID</label>
                      <input
                        type="text"
                        placeholder="Ej. 102938475610293"
                        value={settingsForm.WHATSAPP_PHONE_NUMBER_ID || ''}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, WHATSAPP_PHONE_NUMBER_ID: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                        <label className="text-gray-300 font-semibold">Access Token (Cifrado)</label>
                        {renderSecretBadge('WHATSAPP_ACCESS_TOKEN')}
                      </div>
                      <input
                        type="text"
                        placeholder="EAA... (vacío = conservar actual)"
                        value={settingsForm.WHATSAPP_ACCESS_TOKEN || ''}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, WHATSAPP_ACCESS_TOKEN: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-gray-300 font-semibold mb-1">Nombre de Plantilla Meta</label>
                      <input
                        type="text"
                        placeholder="fototime_galeria_lista"
                        value={settingsForm.WHATSAPP_TEMPLATE_NAME || 'fototime_galeria_lista'}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, WHATSAPP_TEMPLATE_NAME: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                      />
                    </div>
                  </>
                )}

                {settingsForm.WHATSAPP_PROVIDER === 'webhook' && (
                  <>
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                        <label className="text-gray-300 font-semibold">URL del Webhook (Cifrado)</label>
                        {renderSecretBadge('WHATSAPP_WEBHOOK_URL')}
                      </div>
                      <input
                        type="text"
                        placeholder="https://tu-proveedor.com/send (vacío = conservar actual)"
                        value={settingsForm.WHATSAPP_WEBHOOK_URL || ''}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, WHATSAPP_WEBHOOK_URL: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                      />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                        <label className="text-gray-300 font-semibold">Bearer Token (Opcional, Cifrado)</label>
                        {renderSecretBadge('WHATSAPP_ACCESS_TOKEN')}
                      </div>
                      <input
                        type="text"
                        placeholder="Token opcional (vacío = conservar actual)"
                        value={settingsForm.WHATSAPP_ACCESS_TOKEN || ''}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, WHATSAPP_ACCESS_TOKEN: e.target.value })
                        }
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white font-mono"
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Global Anti-AI Watermark Sweep Configurator */}
          <div className="rounded-2xl border border-amber-400/25 bg-[#11131a] p-5 space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3">
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-amber-400" />
                  Escudo Anti-IA: Configuración Global del Barrido de Marca de Agua
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  Ajusta en tiempo real la velocidad, intensidad del desenfoque y tamaño de la franja nítida para todas las galerías de Fototime MX.
                </p>
              </div>
              <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                {(settingsForm.WATERMARK_SCAN_POLICY || 'default') === 'force_all'
                  ? 'Forzado en todo el sitio'
                  : (settingsForm.WATERMARK_SCAN_POLICY || 'default') === 'disabled'
                  ? 'Desactivado global'
                  : 'Activo por defecto'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <label className="block text-gray-300 font-semibold mb-1">Política Global del Escudo</label>
                  <select
                    value={settingsForm.WATERMARK_SCAN_POLICY || 'default'}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, WATERMARK_SCAN_POLICY: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                  >
                    <option value="default">Activo por defecto (fotógrafo puede cambiar a Clásico)</option>
                    <option value="force_all">Forzar Escáner Anti-IA en TODAS las galerías</option>
                    <option value="disabled">Desactivar barrido global (solo marca de agua clásica)</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between font-semibold text-gray-300 mb-1">
                    <span>Velocidad del barrido (ciclo completo)</span>
                    <span className="text-amber-400 font-mono">
                      {Number(settingsForm.WATERMARK_SCAN_SPEED_SEC || 5.4).toFixed(1)} s
                    </span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="10"
                    step="0.2"
                    value={settingsForm.WATERMARK_SCAN_SPEED_SEC || '5.4'}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, WATERMARK_SCAN_SPEED_SEC: e.target.value })
                    }
                    className="w-full accent-amber-400"
                  />
                  <div className="flex justify-between text-[10px] text-gray-500">
                    <span>Rápido (2s)</span>
                    <span>Equilibrado (5.4s)</span>
                    <span>Suave (10s)</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-semibold text-gray-300 mb-1">
                    <span>Intensidad del desenfoque (Blur Anti-IA)</span>
                    <span className="text-amber-400 font-mono">
                      {settingsForm.WATERMARK_BLUR_PX || '20'} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="30"
                    step="1"
                    value={settingsForm.WATERMARK_BLUR_PX || '20'}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, WATERMARK_BLUR_PX: e.target.value })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between font-semibold text-gray-300 mb-1">
                    <span>Alto de la franja nítida visible</span>
                    <span className="text-amber-400 font-mono">
                      {settingsForm.WATERMARK_BAND_PCT || '27'}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="16"
                    max="40"
                    step="1"
                    value={settingsForm.WATERMARK_BAND_PCT || '27'}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, WATERMARK_BAND_PCT: e.target.value })
                    }
                    className="w-full accent-amber-400"
                  />
                  <div className="flex justify-between text-[10px] text-gray-500">
                    <span>Más estricto (16%)</span>
                    <span>Recomendado (27%)</span>
                    <span>Más abierto (40%)</span>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-semibold text-gray-300 mb-1">
                    <span>Brillo de la zona desenfocada</span>
                    <span className="text-amber-400 font-mono">
                      {settingsForm.WATERMARK_DARKEN_PCT || '72'}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="100"
                    step="2"
                    value={settingsForm.WATERMARK_DARKEN_PCT || '72'}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, WATERMARK_DARKEN_PCT: e.target.value })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-black/30 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(settingsForm.WATERMARK_PRIVACY_LOCK || 'true') !== 'false'}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          WATERMARK_PRIVACY_LOCK: e.target.checked ? 'true' : 'false',
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                    <span className="text-[11px] font-semibold text-gray-200">
                      Difuminar 100% al perder foco / PrintScreen
                    </span>
                  </label>

                  <label className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-black/30 p-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(settingsForm.WATERMARK_DRIFT_TEXT_ENABLED || 'true') !== 'false'}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          WATERMARK_DRIFT_TEXT_ENABLED: e.target.checked ? 'true' : 'false',
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                    <span className="text-[11px] font-semibold text-gray-200">
                      Sello diagonal flotante en movimiento
                    </span>
                  </label>
                </div>
              </div>

              {/* Live SuperAdmin Watermark Sweep Preview */}
              <div className="flex flex-col justify-between space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Vista Previa en Vivo
                  </span>
                  <span className="text-[11px] text-amber-300 font-mono">
                    {Number(settingsForm.WATERMARK_SCAN_SPEED_SEC || 5.4).toFixed(1)}s ·{' '}
                    {settingsForm.WATERMARK_BLUR_PX || '20'}px ·{' '}
                    {settingsForm.WATERMARK_BAND_PCT || '27'}%
                  </span>
                </div>
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/[0.1] bg-black">
                  <AntiAiPhotoShield
                    src="https://images.unsplash.com/photo-1552674605-db6ffd4facb5?w=900&auto=format&fit=crop&q=80"
                    alt="Vista previa escudo Anti-IA"
                    seedId="superadmin-shield-preview"
                    mode={
                      (settingsForm.WATERMARK_SCAN_POLICY || 'default') === 'disabled'
                        ? 'CLASSIC'
                        : 'ANTI_AI_SCAN'
                    }
                    watermarkText="FOTOTIME MX"
                    watermarkOpacity={35}
                    shieldConfig={{
                      policy:
                        settingsForm.WATERMARK_SCAN_POLICY === 'force_all' ||
                        settingsForm.WATERMARK_SCAN_POLICY === 'disabled'
                          ? settingsForm.WATERMARK_SCAN_POLICY
                          : 'default',
                      speedSec: Number(settingsForm.WATERMARK_SCAN_SPEED_SEC || 5.4),
                      blurPx: Number(settingsForm.WATERMARK_BLUR_PX || 20),
                      bandPct: Number(settingsForm.WATERMARK_BAND_PCT || 27),
                      darkenPct: Number(settingsForm.WATERMARK_DARKEN_PCT || 72),
                      privacyLock: (settingsForm.WATERMARK_PRIVACY_LOCK || 'true') !== 'false',
                      driftTextEnabled:
                        (settingsForm.WATERMARK_DRIFT_TEXT_ENABLED || 'true') !== 'false',
                    }}
                    variant="card"
                  />
                </div>
                <p className="text-[11px] text-gray-400">
                  Mueve los controles de la izquierda para calibrar el barrido en tiempo real y luego presiona <strong>Guardar Configuración Global</strong>.
                </p>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="w-full sm:w-auto rounded-xl bg-amber-400 px-6 py-3 text-xs font-bold text-black hover:bg-amber-300 transition disabled:opacity-50"
          >
            {savingConfig ? 'Cifrando y guardando...' : 'Guardar Configuración Global'}
          </button>
        </form>

        {/* SuperAdmin own password update */}
        <form
          onSubmit={handleAdminChangePassword}
          className="rounded-2xl border border-white/[0.08] bg-[#11131a] p-5 space-y-4 text-xs"
        >
          <div className="border-b border-white/[0.06] pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Key className="h-4 w-4 text-amber-400" /> Cambiar mi Contraseña de SuperAdmin
            </h2>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Actualiza la clave de acceso de tu cuenta SuperAdmin actual (mínimo 8 caracteres).
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-gray-300 font-semibold mb-1">Contraseña Actual *</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={adminCurrentPw}
                onChange={(e) => setAdminCurrentPw(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-gray-300 font-semibold mb-1">Nueva Contraseña *</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                value={adminNewPw}
                onChange={(e) => setAdminNewPw(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-gray-300 font-semibold mb-1">Confirmar Nueva *</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={adminConfirmPw}
                onChange={(e) => setAdminConfirmPw(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingAdminPw}
            className="w-full sm:w-auto rounded-xl border border-amber-400/40 bg-amber-400/15 px-5 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-400 hover:text-black transition disabled:opacity-50"
          >
            {savingAdminPw ? 'Actualizando...' : 'Actualizar Contraseña SuperAdmin'}
          </button>
        </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. AUDITORÍA DE ÓRDENES Y MODERACIÓN DE EVENTOS                */}
      {/* ============================================================== */}
      {section === 'ventas' && (
        <div className="space-y-8">
          <div>
            <h1 className="font-display text-2xl font-bold text-white">
              Auditoría Global de Órdenes y Eventos
            </h1>
            <p className="text-xs text-gray-400">
              Supervisa todas las compras de Fototime México y modera álbumes publicados.
            </p>
          </div>

          {/* Global Orders */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] overflow-hidden">
            <div className="border-b border-white/[0.08] p-4 font-bold text-sm text-white">
              Últimas Órdenes ({orders.length})
            </div>

            {/* Mobile Orders Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {orders.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-400">Sin órdenes aún.</div>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate">{o.customerName}</p>
                        <p className="text-[11px] text-gray-400 break-all">{o.customerEmail}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-black text-amber-400">${o.totalAmount} MXN</p>
                        <p className="text-[10px] text-emerald-400">Fee: ${o.platformFee}</p>
                      </div>
                    </div>

                    <div className="text-[11px] text-gray-300">
                      <p className="font-semibold text-white truncate">{o.eventTitle}</p>
                      <p className="text-gray-400">
                        {o.photographerName} · {o.itemsCount} foto(s)
                        {o.orderType === 'RUNNER_PACK' && (
                          <span className="ml-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            Paquete {o.runnerDorsal ? `#${o.runnerDorsal}` : 'Corredor'}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <select
                        value={o.status}
                        onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                        className="rounded-lg border border-white/[0.1] bg-black/50 px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="FAILED">FAILED</option>
                        <option value="REFUNDED">REFUNDED</option>
                        <option value="DISPUTED">DISPUTED</option>
                      </select>

                      <div className="flex items-center gap-2">
                        {o.gateway === 'stripe' &&
                          o.stripePaymentIntentId &&
                          (o.status === 'PAID' || o.status === 'DISPUTED') && (
                            <button
                              type="button"
                              disabled={refundingOrderId === o.id}
                              onClick={() => handleRefundStripeOrder(o)}
                              className="rounded-lg border border-red-500/35 bg-red-500/15 px-2.5 py-1.5 text-[11px] font-bold text-red-300 disabled:opacity-50"
                            >
                              {refundingOrderId === o.id ? '...' : 'Reembolsar'}
                            </button>
                          )}
                        <Link
                          href={`/descargas/${o.downloadToken}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300"
                        >
                          <span>Descargas</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                    {o.stripeDisputeId && (
                      <p className="rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/30 px-2.5 py-1 text-[10px] text-fuchsia-300">
                        Disputa Stripe ({o.stripeDisputeId}): {o.stripeDisputeReason || o.stripeDisputeStatus}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Desktop Orders Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] bg-white/[0.02] text-gray-400">
                  <tr>
                    <th className="p-3.5 font-semibold">Comprador</th>
                    <th className="p-3.5 font-semibold">Evento / Fotógrafo</th>
                    <th className="p-3.5 font-semibold">Total / Fee</th>
                    <th className="p-3.5 font-semibold">Estado</th>
                    <th className="p-3.5 font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-gray-300">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-gray-400">Sin órdenes aún.</td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id} className="hover:bg-white/[0.02]">
                        <td className="p-3.5">
                          <p className="font-bold text-white">{o.customerName}</p>
                          <p className="text-[11px] text-gray-400">{o.customerEmail}</p>
                        </td>
                        <td className="p-3.5">
                          <p className="text-white">{o.eventTitle}</p>
                          <p className="text-[11px] text-gray-400">
                            {o.photographerName} · {o.itemsCount} foto(s)
                            {o.orderType === 'RUNNER_PACK' && (
                              <span className="ml-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                Paquete {o.runnerDorsal ? `#${o.runnerDorsal}` : 'Corredor'}
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="p-3.5">
                          <p className="font-bold text-amber-400">${o.totalAmount} MXN</p>
                          <p className="text-[10px] text-emerald-400">Fee: ${o.platformFee} MXN</p>
                        </td>
                        <td className="p-3.5">
                          <select
                            value={o.status}
                            onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                            className="rounded-lg border border-white/[0.1] bg-black/50 px-2 py-1 text-[11px] text-white"
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="PAID">PAID</option>
                            <option value="FAILED">FAILED</option>
                            <option value="REFUNDED">REFUNDED</option>
                            <option value="DISPUTED">DISPUTED</option>
                          </select>
                          {o.stripeDisputeId && (
                            <p className="mt-1 text-[10px] text-fuchsia-300">
                              Disputa: {o.stripeDisputeReason || o.stripeDisputeStatus}
                            </p>
                          )}
                        </td>
                        <td className="p-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {o.gateway === 'stripe' &&
                              o.stripePaymentIntentId &&
                              (o.status === 'PAID' || o.status === 'DISPUTED') && (
                                <button
                                  type="button"
                                  disabled={refundingOrderId === o.id}
                                  onClick={() => handleRefundStripeOrder(o)}
                                  className="rounded-lg border border-red-500/35 bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-300 hover:bg-red-500/25 disabled:opacity-50"
                                >
                                  {refundingOrderId === o.id ? '...' : 'Reembolsar'}
                                </button>
                              )}
                            <Link
                              href={`/descargas/${o.downloadToken}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 text-amber-400 hover:underline"
                            >
                              <span>Descargas</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Events Moderation */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#11131a] overflow-hidden">
            <div className="border-b border-white/[0.08] p-4 font-bold text-sm text-white flex items-center gap-2">
              <Camera className="h-4 w-4 text-amber-400" /> Moderación de Álbumes ({events.length})
            </div>

            {/* Mobile Events Moderation Cards */}
            <div className="md:hidden divide-y divide-white/[0.06]">
              {events.map((ev) => (
                <div key={ev.id} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/evento/${ev.slug}`}
                        target="_blank"
                        className="font-bold text-white hover:text-amber-400 block truncate"
                      >
                        {ev.title}
                      </Link>
                      <p className="text-[11px] text-gray-400 truncate">{ev.location}</p>
                    </div>
                    <button
                      onClick={() => handleToggleEventModeration(ev)}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                        ev.isPublished
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-zinc-800 text-gray-400'
                      }`}
                    >
                      {ev.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      <span>{ev.isPublished ? 'Publicado' : 'Oculto'}</span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-gray-400">
                    <span>{ev.photographerName}</span>
                    <span className="font-semibold text-amber-300">
                      {ev.photosCount} fotos · ${ev.pricePerPhoto} MXN
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06] text-[11px]">
                    <span className="inline-flex items-center gap-1 text-gray-300">
                      <BellRing className="h-3 w-3 text-amber-400" />
                      {ev.pendingAlertsCount ?? 0} pendientes · {ev.notifiedAlertsCount ?? 0} avisados
                    </span>
                    {(ev.galleryStatus === 'COMING_SOON' || (ev.pendingAlertsCount ?? 0) > 0) && (
                      <button
                        onClick={() => handleAdminNotifyEvent(ev)}
                        disabled={notifyingEventId === ev.id || ev.photosCount === 0}
                        className="rounded-lg bg-amber-400 px-2.5 py-1 text-[10px] font-bold text-black disabled:opacity-45"
                      >
                        {notifyingEventId === ev.id ? 'Enviando...' : 'Avisar ahora'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Events Moderation Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] bg-white/[0.02] text-gray-400">
                  <tr>
                    <th className="p-3.5 font-semibold">Álbum</th>
                    <th className="p-3.5 font-semibold">Fotógrafo</th>
                    <th className="p-3.5 font-semibold">Fotos / Precio</th>
                    <th className="p-3.5 font-semibold">Avisos Corredores</th>
                    <th className="p-3.5 font-semibold">Visibilidad</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-gray-300">
                  {events.map((ev) => (
                    <tr key={ev.id} className="hover:bg-white/[0.02]">
                      <td className="p-3.5">
                        <Link href={`/evento/${ev.slug}`} target="_blank" className="font-bold text-white hover:text-amber-400">
                          {ev.title}
                        </Link>
                        <p className="text-[11px] text-gray-400">{ev.location}</p>
                      </td>
                      <td className="p-3.5">{ev.photographerName}</td>
                      <td className="p-3.5">
                        <p>{ev.photosCount} fotos · ${ev.pricePerPhoto} MXN</p>
                        {ev.runnerPackPrice && (
                          <p className="text-[10px] text-emerald-400">
                            Paquete corredor: ${ev.runnerPackPrice} MXN
                          </p>
                        )}
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-gray-300">
                            {ev.pendingAlertsCount ?? 0} pend. / {ev.notifiedAlertsCount ?? 0} env.
                          </span>
                          {(ev.galleryStatus === 'COMING_SOON' || (ev.pendingAlertsCount ?? 0) > 0) && (
                            <button
                              onClick={() => handleAdminNotifyEvent(ev)}
                              disabled={notifyingEventId === ev.id || ev.photosCount === 0}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-amber-400 hover:text-black transition disabled:opacity-40"
                            >
                              <Send className="h-3 w-3" />
                              <span>{notifyingEventId === ev.id ? '...' : 'Avisar'}</span>
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <button
                          onClick={() => handleToggleEventModeration(ev)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-bold ${
                            ev.isPublished
                              ? 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                              : 'bg-zinc-800 text-gray-400 hover:text-white'
                          }`}
                        >
                          {ev.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          <span>{ev.isPublished ? 'Publicado' : 'Oculto'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Editar Usuario */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
          <form
            onSubmit={handleSaveUserEdit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/[0.1] bg-[#11131a] p-5 sm:p-6 shadow-2xl space-y-4 text-xs"
          >
            <h3 className="text-base font-bold text-white break-all">Editar Usuario: {editingUser.email}</h3>

            <div>
              <label className="block text-gray-300 font-semibold mb-1">Nombre</label>
              <input
                type="text"
                required
                value={editUserName}
                onChange={(e) => setEditUserName(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-300 font-semibold mb-1">Rol</label>
                <select
                  value={editUserRole}
                  onChange={(e) => setEditUserRole(e.target.value as 'PHOTOGRAPHER' | 'CUSTOMER' | 'ADMIN')}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                >
                  <option value="PHOTOGRAPHER">PHOTOGRAPHER</option>
                  <option value="CUSTOMER">CUSTOMER</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-300 font-semibold mb-1">Plan</label>
                <select
                  value={editUserPlan}
                  onChange={(e) => setEditUserPlan(e.target.value as 'STARTER' | 'PRO' | 'AGENCY')}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
                >
                  <option value="STARTER">STARTER</option>
                  <option value="PRO">PRO</option>
                  <option value="AGENCY">AGENCY</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-gray-300 font-semibold mb-1">
                Cuota de Almacenamiento Personalizada (GB, opcional)
              </label>
              <input
                type="number"
                min="1"
                placeholder="Vacío = usar límite del plan"
                value={editUserQuota}
                onChange={(e) => setEditUserQuota(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-xl border border-white/[0.1] px-4 py-2 font-semibold text-gray-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2 font-bold text-black hover:bg-amber-300"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

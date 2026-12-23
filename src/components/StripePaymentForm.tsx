'use client';

import React, { useMemo, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import { Lock, AlertCircle, ArrowLeft, ShieldCheck } from 'lucide-react';

interface InnerStripeFormProps {
  totalLabel: string;
  downloadToken: string;
  onSuccess: () => void;
  onCancel: () => void;
}

function InnerStripeForm({
  totalLabel,
  downloadToken,
  onSuccess,
  onCancel,
}: InnerStripeFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setCardError(null);
    setSubmitting(true);

    try {
      const returnUrl = `${window.location.origin}/descargas/${encodeURIComponent(downloadToken)}`;
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: returnUrl,
        },
        redirect: 'if_required',
      });

      if (error) {
        // Show Stripe card/validation errors directly to the buyer
        setCardError(error.message || 'No se pudo procesar tu tarjeta. Verifica tus datos.');
        setSubmitting(false);
        return;
      }

      if (
        paymentIntent &&
        (paymentIntent.status === 'succeeded' || paymentIntent.status === 'processing')
      ) {
        onSuccess();
      } else {
        setCardError('El pago requiere verificación adicional. Intenta nuevamente.');
        setSubmitting(false);
      }
    } catch (err: unknown) {
      setCardError(err instanceof Error ? err.message : 'Error de conexión con Stripe.');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleConfirm} className="space-y-4">
      {cardError && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/15 p-3.5 text-xs text-red-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <span>{cardError}</span>
        </div>
      )}

      <div className="rounded-xl border border-white/[0.1] bg-black/40 p-3.5 sm:p-4">
        <PaymentElement options={{ layout: 'tabs' }} />
      </div>

      <div className="flex items-center gap-2 text-[11px] text-gray-400">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
        <span>
          Pago seguro procesado por Stripe en Pesos Mexicanos (MXN). Descarga inmediata al confirmarse.
        </span>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-3.5 text-xs font-bold text-gray-300 hover:bg-white/[0.08] transition disabled:opacity-50"
        >
          <ArrowLeft className="h-4 w-4" /> Cambiar método
        </button>

        <button
          type="submit"
          disabled={!stripe || !elements || submitting}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 py-3.5 text-sm font-black text-black shadow-xl shadow-amber-500/20 hover:brightness-110 active:scale-[0.99] transition disabled:opacity-50"
        >
          {submitting ? (
            <>
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-black border-t-transparent" />
              <span>Confirmando pago seguro...</span>
            </>
          ) : (
            <>
              <Lock className="h-4 w-4 stroke-[2.4]" />
              <span>Confirmar y Pagar {totalLabel}</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

interface StripePaymentFormProps {
  publishableKey: string;
  clientSecret: string;
  totalLabel: string;
  downloadToken: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function StripePaymentForm({
  publishableKey,
  clientSecret,
  totalLabel,
  downloadToken,
  onSuccess,
  onCancel,
}: StripePaymentFormProps) {
  const stripePromise = useMemo(() => loadStripe(publishableKey), [publishableKey]);

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        appearance: {
          theme: 'night',
          variables: {
            colorPrimary: '#f59e0b',
            colorBackground: '#0b0d13',
            colorText: '#f3f4f6',
            colorDanger: '#f87171',
            borderRadius: '10px',
          },
        },
        locale: 'es-419',
      }}
    >
      <InnerStripeForm
        totalLabel={totalLabel}
        downloadToken={downloadToken}
        onSuccess={onSuccess}
        onCancel={onCancel}
      />
    </Elements>
  );
}

"use client";

import { CalendarDays, Clock3, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { waLink } from "@/components/saas/layouts/shared";
import { formatBRL } from "@/lib/saas/commerce";
import {
  BOOKING_TIME_SLOTS,
  buildAppointmentClientMessage,
  estimateDurationMinutes,
  formatDurationLabel,
  SERVICE_BOOKING_COPY,
} from "@/lib/saas/manual-service";
import { trackStorefrontSchedule } from "@/lib/saas/storefront-tracking";

export type BookingServiceLine = {
  id: string;
  nome: string;
  qty: number;
  preco: number;
};

type Props = {
  open: boolean;
  onClose: () => void;
  services: BookingServiceLine[];
  empresa: string;
  ownerWhatsapp: string;
  /** Active store id — persists appointment for /painel */
  siteId?: string | null;
  accent?: string;
  onPrimary?: string;
  demoMode?: boolean;
};

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function labelForIso(iso: string, todayIso: string, tomorrowIso: string): string {
  if (iso === todayIso) return "Hoje";
  if (iso === tomorrowIso) return "Amanhã";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function AppointmentBookingModal({
  open,
  onClose,
  services,
  empresa,
  ownerWhatsapp,
  siteId,
  accent = "#18181B",
  onPrimary = "#fff",
  demoMode = false,
}: Props) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- reset when opened

  const todayIso = toIsoDate(today);
  const tomorrow = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return d;
  }, [today]);
  const tomorrowIso = toIsoDate(tomorrow);

  const [dateIso, setDateIso] = useState(todayIso);
  const [slot, setSlot] = useState<string>(BOOKING_TIME_SLOTS[0]);
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDateIso(todayIso);
    setSlot(BOOKING_TIME_SLOTS[0]);
    setError(null);
  }, [open, todayIso]);

  const total = services.reduce((n, s) => n + s.preco * s.qty, 0);
  const serviceCount = services.reduce((n, s) => n + s.qty, 0);
  const duration = estimateDurationMinutes(serviceCount);
  const dateLabel = labelForIso(dateIso, todayIso, tomorrowIso);

  if (!open) return null;

  async function confirm() {
    setError(null);
    const customerName = name.trim();
    const customerWhatsapp = whatsapp.replace(/\D/g, "");
    if (!customerName) {
      setError("Informe seu nome.");
      return;
    }
    if (customerWhatsapp.length < 10) {
      setError("Informe um WhatsApp válido com DDD.");
      return;
    }
    if (services.length === 0) {
      setError("Selecione ao menos um serviço.");
      return;
    }

    setBusy(true);
    try {
      const persistId = String(siteId || "").trim();
      if (persistId && !demoMode) {
        await fetch("/api/appointments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: persistId,
            empresa,
            ownerWhatsapp,
            services: services.map((s) => ({
              id: s.id,
              nome: s.nome,
              qty: s.qty,
              preco: s.preco,
            })),
            total,
            durationMinutes: duration,
            dateIso,
            dateLabel,
            timeSlot: slot,
            customerName,
            customerWhatsapp,
            notes,
          }),
        }).catch(() => null);
      }

      const msg = buildAppointmentClientMessage({
        services,
        dateLabel,
        timeSlot: slot,
        customerName,
        customerWhatsapp,
        total,
      });
      trackStorefrontSchedule({
        value: total,
        contentName: services.map((s) => s.nome).join(", "),
      });
      const href = waLink(ownerWhatsapp, msg);
      if (href && href !== "#") {
        window.open(href, "_blank", "noopener,noreferrer");
      }
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Fechar agendamento"
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-title"
        className="relative z-10 flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
              {SERVICE_BOOKING_COPY.fulfillmentLocal}
            </p>
            <h2
              id="booking-title"
              className="truncate text-[16px] font-semibold text-zinc-900"
            >
              Agendar horário · {empresa}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-3.5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
              Serviço(s)
            </p>
            <ul className="mt-2 space-y-1.5">
              {services.map((s) => (
                <li
                  key={s.id}
                  className="flex items-center justify-between gap-3 text-[14px]"
                >
                  <span className="min-w-0 truncate font-medium text-zinc-800">
                    {s.qty > 1 ? `${s.qty}× ` : ""}
                    {s.nome}
                  </span>
                  <span className="shrink-0 tabular-nums text-zinc-600">
                    {formatBRL(s.preco * s.qty)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200/80 pt-3 text-[12px] font-semibold text-zinc-600">
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-zinc-200">
                <Clock3 className="size-3.5" aria-hidden />
                ~{formatDurationLabel(duration)}
              </span>
              <span className="tabular-nums text-zinc-900">
                Estimado {formatBRL(total)}
              </span>
            </div>
          </div>

          <div>
            <p className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-semibold text-zinc-800">
              <CalendarDays className="size-4" aria-hidden />
              Data
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDateIso(todayIso)}
                className={`rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${
                  dateIso === todayIso
                    ? "text-white"
                    : "bg-zinc-100 text-zinc-700"
                }`}
                style={
                  dateIso === todayIso
                    ? { background: accent, color: onPrimary }
                    : undefined
                }
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => setDateIso(tomorrowIso)}
                className={`rounded-full px-3.5 py-2 text-[13px] font-semibold transition ${
                  dateIso === tomorrowIso
                    ? "text-white"
                    : "bg-zinc-100 text-zinc-700"
                }`}
                style={
                  dateIso === tomorrowIso
                    ? { background: accent, color: onPrimary }
                    : undefined
                }
              >
                Amanhã
              </button>
              <input
                type="date"
                min={todayIso}
                value={dateIso}
                onChange={(e) => setDateIso(e.target.value || todayIso)}
                className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-800"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-[13px] font-semibold text-zinc-800">
              Horário
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {BOOKING_TIME_SLOTS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSlot(t)}
                  className={`rounded-xl px-2 py-2.5 text-[13px] font-semibold tabular-nums transition ${
                    slot === t
                      ? "text-white shadow-sm"
                      : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                  }`}
                  style={
                    slot === t
                      ? { background: accent, color: onPrimary }
                      : undefined
                  }
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3">
            <label className="text-[13px] font-semibold text-zinc-800">
              Seu nome
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Como devemos te chamar"
                className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px] font-normal outline-none focus:border-zinc-400"
              />
            </label>
            <label className="text-[13px] font-semibold text-zinc-800">
              WhatsApp
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(14) 99999-9999"
                inputMode="tel"
                className="mt-1 w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px] font-normal outline-none focus:border-zinc-400"
              />
            </label>
            <label className="text-[13px] font-semibold text-zinc-800">
              Observação{" "}
              <span className="font-normal text-zinc-400">(opcional)</span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferências, alergias, referência…"
                className="mt-1 min-h-[72px] w-full rounded-xl border border-zinc-200 px-3 py-2.5 text-[14px] font-normal outline-none focus:border-zinc-400"
              />
            </label>
          </div>

          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-[12px] leading-relaxed text-emerald-800">
            Sem pagamento antecipado — o dono confirma o horário e o pagamento
            é {SERVICE_BOOKING_COPY.infoPagamento.toLowerCase()}.
          </p>

          {error ? (
            <p className="text-[13px] font-medium text-red-600">{error}</p>
          ) : null}
        </div>

        <div className="border-t border-zinc-200/80 p-4">
          <button
            type="button"
            disabled={busy || services.length === 0}
            onClick={() => void confirm()}
            className="w-full rounded-2xl px-4 py-3.5 text-[14px] font-bold disabled:opacity-50"
            style={{ background: accent, color: onPrimary }}
          >
            {busy ? "Abrindo WhatsApp…" : SERVICE_BOOKING_COPY.ctaConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  COMISSAO_MENSAL_RECORRENTE_REAIS,
  LOW_TICKET_SETUP_PRESETS,
  PLATFORM_FLOOR_MENSAL_REAIS,
  SETUP_FEE_CAP_REAIS,
  SETUP_FLOOR_PAID_REAIS,
  formatBRLFromCentavos,
  normalizeSetupFee,
  persistAfiliadoPricingPrefsClient,
  resolveAffiliateCustomPricing,
  setupFeeFloorReais,
  type AffiliateDomainType,
  type AffiliatePricingSnapshot,
} from "@/lib/saas/afiliados";

type Props = {
  /** Initial domain / setup from the prévia or prefs */
  value?: {
    domainType?: AffiliateDomainType | string;
    setupFee?: number;
  };
  /** Called whenever the live pricing snapshot changes */
  onChange?: (pricing: AffiliatePricingSnapshot) => void;
  /**
   * Persist price on the prévia and copy activation link.
   * Return true when save + copy succeeded.
   */
  onSaveAndCopy?: (pricing: AffiliatePricingSnapshot) => void | Promise<boolean>;
  className?: string;
  compact?: boolean;
  disabled?: boolean;
};

function formatReaisPlain(value: number): string {
  return value.toLocaleString("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function LowTicketPricingConfigurator({
  value,
  onChange,
  onSaveAndCopy,
  className,
  compact,
  disabled,
}: Props) {
  const initialDomain: AffiliateDomainType =
    value?.domainType === "paid" ? "paid" : "free";
  const [domainType, setDomainType] =
    useState<AffiliateDomainType>(initialDomain);
  const [setupFee, setSetupFee] = useState<number>(() =>
    normalizeSetupFee(value?.setupFee, initialDomain),
  );
  const [setupDraft, setSetupDraft] = useState<string>(() =>
    String(normalizeSetupFee(value?.setupFee, initialDomain)),
  );
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const pricing = useMemo(
    () =>
      resolveAffiliateCustomPricing({
        domainType,
        setupFee,
      }),
    [domainType, setupFee],
  );

  useEffect(() => {
    if (!value) return;
    const nextDomain: AffiliateDomainType =
      value.domainType === "paid" ? "paid" : "free";
    const nextSetup = normalizeSetupFee(value.setupFee, nextDomain);
    setDomainType(nextDomain);
    setSetupFee(nextSetup);
    setSetupDraft(String(nextSetup));
  }, [value?.domainType, value?.setupFee]);

  useEffect(() => {
    const next = normalizeSetupFee(setupFee, domainType);
    if (next !== setupFee) {
      setSetupFee(next);
      setSetupDraft(String(next));
    }
  }, [domainType, setupFee]);

  useEffect(() => {
    persistAfiliadoPricingPrefsClient({
      domainType: pricing.domainType,
      setupFee: pricing.setupFee,
    });
    onChange?.(pricing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pricing.domainType,
    pricing.setupFee,
    pricing.affiliateSetupProfit,
    pricing.firstMonthPrice,
  ]);

  const floor = setupFeeFloorReais(domainType);
  const setupMax = SETUP_FEE_CAP_REAIS;
  const presets = LOW_TICKET_SETUP_PRESETS[domainType];

  function commitSetup(raw: number) {
    const next = normalizeSetupFee(raw, domainType);
    setSetupFee(next);
    setSetupDraft(String(next));
  }

  async function handleSave() {
    if (!onSaveAndCopy || saving || disabled) return;
    setSaving(true);
    setSavedFlash(false);
    try {
      const ok = await onSaveAndCopy(pricing);
      if (ok) {
        setSavedFlash(true);
        window.setTimeout(() => setSavedFlash(false), 2800);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={
        className ||
        "rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-white to-emerald-50/40 p-4 sm:p-5"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-emerald-700/80">
            Low Ticket
          </p>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-tight text-zinc-900">
            Definir Meu Valor de Venda (Estratégia Low Ticket)
          </h3>
        </div>
        <p className="text-[11px] tabular-nums text-zinc-500">
          Lojista R$&nbsp;{PLATFORM_FLOOR_MENSAL_REAIS}/mês após 30d · você R$&nbsp;
          {COMISSAO_MENSAL_RECORRENTE_REAIS}
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(
          [
            {
              id: "free" as const,
              title: "A · Endereço gratuito (mynewstore.com.br)",
              detail: "loja.mynewstore… · piso R$ 0 · 100% acima + R$ 20/mês eterno",
            },
            {
              id: "paid" as const,
              title: "B · .com.br",
              detail: `Piso R$ ${SETUP_FLOOR_PAID_REAIS} · 100% acima + R$ 20/mês eterno`,
            },
          ] as const
        ).map((opt) => {
          const selected = domainType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => {
                setDomainType(opt.id);
                const nextFloor = setupFeeFloorReais(opt.id);
                if (setupFee < nextFloor) {
                  setSetupFee(nextFloor);
                  setSetupDraft(String(nextFloor));
                }
              }}
              className={`rounded-xl border px-3.5 py-3 text-left transition disabled:opacity-50 ${
                selected
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-800 hover:border-zinc-300"
              }`}
            >
              <span className="block text-[13px] font-semibold leading-snug">
                {opt.title}
              </span>
              <span
                className={`mt-1 block text-[11px] leading-relaxed ${
                  selected ? "text-white/70" : "text-zinc-500"
                }`}
              >
                {opt.detail}
              </span>
            </button>
          );
        })}
      </div>

      <label className="mt-4 block space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] font-medium text-zinc-500">
            Valor de ativação (R$)
          </span>
          <input
            type="number"
            min={floor}
            max={setupMax}
            step={0.01}
            disabled={disabled}
            value={setupDraft}
            onChange={(e) => {
              const raw = e.target.value;
              setSetupDraft(raw);
              const n = Number(raw.replace(",", "."));
              if (!Number.isFinite(n)) return;
              if (n < floor || n > setupMax) {
                // Keep draft while typing; clamp on blur.
                return;
              }
              setSetupFee(Math.round(n * 100) / 100);
            }}
            onBlur={() => {
              const n = Number(setupDraft.replace(",", "."));
              commitSetup(Number.isFinite(n) ? n : floor);
            }}
            className="h-9 w-28 rounded-lg border border-zinc-200 bg-white px-2.5 text-right text-[14px] font-semibold tabular-nums text-zinc-900 outline-none focus:border-zinc-400 disabled:opacity-50"
          />
        </div>
        <input
          type="range"
          min={floor}
          max={setupMax}
          step={1}
          disabled={disabled}
          value={Math.min(setupMax, Math.max(floor, setupFee))}
          onChange={(e) => commitSetup(Number(e.target.value))}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-200 accent-zinc-900 disabled:opacity-50"
        />
        <p className="text-[11px] font-medium text-zinc-700">
          Piso {domainType === "paid" ? `R$ ${SETUP_FLOOR_PAID_REAIS}` : "R$ 0"} ·
          teto R$&nbsp;{setupMax.toLocaleString("pt-BR")} · mensalidade R$&nbsp;
          {PLATFORM_FLOOR_MENSAL_REAIS}/mês após 30 dias (R$&nbsp;
          {COMISSAO_MENSAL_RECORRENTE_REAIS}/mês eternos para você).
        </p>
      </label>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {presets.map((preset) => {
          const selected =
            Math.round(setupFee * 100) === Math.round(preset.value * 100);
          return (
            <button
              key={`${domainType}-${preset.value}-${preset.label}`}
              type="button"
              disabled={disabled}
              onClick={() => commitSetup(preset.value)}
              className={`inline-flex min-h-8 items-center rounded-full border px-3 text-[12px] font-medium transition disabled:opacity-50 ${
                selected
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <p className="mt-4 rounded-xl border border-zinc-200/80 bg-white/80 px-3.5 py-2.5 text-[13px] leading-relaxed text-zinc-800">
        Cliente paga hoje: R$&nbsp;{formatReaisPlain(pricing.setupFee)} | Seu
        lucro na ativação: R$&nbsp;
        {formatReaisPlain(pricing.affiliateSetupProfit)} + R$&nbsp;20,00/mês após
        30 dias
      </p>

      {!compact ? (
        <p className="mt-2 text-[11px] text-zinc-500">
          Mensalidade travada em{" "}
          {formatBRLFromCentavos(pricing.monthlyCentavos)} (R$&nbsp;
          {PLATFORM_FLOOR_MENSAL_REAIS - COMISSAO_MENSAL_RECORRENTE_REAIS}{" "}
          plataforma + R$&nbsp;{COMISSAO_MENSAL_RECORRENTE_REAIS} afiliado).
        </p>
      ) : null}

      {onSaveAndCopy ? (
        <button
          type="button"
          disabled={disabled || saving}
          onClick={() => void handleSave()}
          className="mt-4 inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-full bg-[#18181B] px-4 text-[13px] font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
        >
          {saving
            ? "Salvando…"
            : savedFlash
              ? "✓ Valor salvo · link copiado"
              : "💾 Salvar Valor na Prévia & Copiar Link de Ativação"}
        </button>
      ) : null}
    </div>
  );
}

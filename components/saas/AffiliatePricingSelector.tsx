"use client";

import { useEffect, useMemo, useState } from "react";
import {
  COMISSAO_MENSAL_RECORRENTE_REAIS,
  LOW_TICKET_SETUP_PRESETS,
  PLATFORM_FLOOR_MENSAL_REAIS,
  PLATFORM_SHARE_MENSAL_REAIS,
  SETUP_FEE_CAP_REAIS,
  SETUP_FLOOR_PAID_REAIS,
  formatBRLFromCentavos,
  normalizeSetupFee,
  persistAfiliadoPricingPrefsClient,
  readAfiliadoPricingPrefsClient,
  resolveAffiliateCustomPricing,
  setupFeeFloorReais,
  type AffiliateDomainType,
  type AffiliatePricingSnapshot,
} from "@/lib/saas/afiliados";

type Props = {
  value?: {
    domainType: AffiliateDomainType;
    setupFee: number;
  };
  onChange?: (pricing: AffiliatePricingSnapshot) => void;
  className?: string;
  /** Tools: domain + setup only, compact cards */
  compact?: boolean;
};

export function AffiliatePricingSelector({
  value,
  onChange,
  className,
  compact,
}: Props) {
  const prefs = readAfiliadoPricingPrefsClient();
  const [domainType, setDomainType] = useState<AffiliateDomainType>(
    () => value?.domainType || prefs.domainType,
  );
  const [setupFee, setSetupFee] = useState<number>(() => {
    const initial =
      value?.setupFee ??
      prefs.setupFee ??
      setupFeeFloorReais(value?.domainType || prefs.domainType);
    return Math.max(
      setupFeeFloorReais(value?.domainType || prefs.domainType),
      initial,
    );
  });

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
    setDomainType(value.domainType);
    setSetupFee(Math.max(setupFeeFloorReais(value.domainType), value.setupFee));
  }, [value?.domainType, value?.setupFee]);

  useEffect(() => {
    const floor = setupFeeFloorReais(domainType);
    if (setupFee < floor) setSetupFee(floor);
  }, [domainType, setupFee]);

  useEffect(() => {
    persistAfiliadoPricingPrefsClient({
      domainType: pricing.domainType,
      setupFee: pricing.setupFee,
    });
    onChange?.(pricing);
    // Intentionally sync when pricing numbers change, not onChange identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pricing.domainType,
    pricing.setupFee,
    pricing.firstMonthPrice,
    pricing.affiliateSetupProfit,
    pricing.affiliateMonthlyProfit,
  ]);

  const floor = setupFeeFloorReais(domainType);
  const setupMax = SETUP_FEE_CAP_REAIS;

  return (
    <div
      className={
        className ||
        "rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5"
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold text-zinc-700">
            Precificação do lojista
          </p>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-tight text-zinc-900">
            Taxa de implantação
          </h3>
        </div>
        <p className="text-[12px] font-medium tabular-nums text-zinc-700">
          Mensalidade fixa R$&nbsp;{PLATFORM_FLOOR_MENSAL_REAIS}
          /mês
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(
          [
            {
              id: "free" as const,
              title: "A · Endereço gratuito da loja",
              detail: `Implantação a partir de R$ 0 · você fica com 100%`,
            },
            {
              id: "paid" as const,
              title: "B · Domínio .com.br",
              detail: `Implantação mín. R$ ${SETUP_FLOOR_PAID_REAIS} · você fica com o restante`,
            },
          ] as const
        ).map((opt) => {
          const selected = domainType === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={selected}
              onClick={() => setDomainType(opt.id)}
              className={`rounded-xl border px-3.5 py-3 text-left transition ${
                selected
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-[#FAFAFA] text-zinc-800 hover:border-zinc-300"
              }`}
            >
              <span className="block text-[13px] font-semibold leading-snug">
                {opt.title}
              </span>
              <span
                className={`mt-1 block text-[11px] leading-relaxed ${
                  selected ? "text-white/85" : "text-zinc-700"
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
          <span className="text-[12px] font-semibold text-zinc-800">
            Taxa de implantação (R$)
          </span>
          <input
            type="number"
            min={floor}
            step={0.01}
            value={setupFee}
            max={setupMax}
            onChange={(e) =>
              setSetupFee(
                normalizeSetupFee(Number(e.target.value) || floor, domainType),
              )
            }
            className="h-11 w-28 rounded-lg border border-zinc-200 bg-white px-2.5 text-right text-base font-semibold tabular-nums text-zinc-900 outline-none focus:border-zinc-400"
          />
        </div>
        <input
          type="range"
          min={floor}
          max={setupMax}
          step={1}
          value={Math.min(setupMax, Math.max(floor, setupFee))}
          onChange={(e) =>
            setSetupFee(normalizeSetupFee(Number(e.target.value), domainType))
          }
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-200 accent-zinc-900"
        />
        <p className="text-[11px] text-zinc-600">
          Piso R$&nbsp;{floor} · teto R$&nbsp;{setupMax.toLocaleString("pt-BR")} ·
          mensalidade R$&nbsp;{PLATFORM_FLOOR_MENSAL_REAIS}/mês após 30 dias
        </p>
        <div className="flex flex-wrap gap-1.5">
          {LOW_TICKET_SETUP_PRESETS[domainType].map((preset) => {
            const selected =
              Math.round(setupFee * 100) === Math.round(preset.value * 100);
            const recommended =
              !compact && domainType === "free" && preset.value === 0;
            const label = recommended
              ? "R$ 0 Grátis (Recomendado para Fechar Rápido)"
              : preset.label;
            return (
              <button
                key={`calc-${domainType}-${preset.value}`}
                type="button"
                onClick={() =>
                  setSetupFee(normalizeSetupFee(preset.value, domainType))
                }
                className={`inline-flex min-h-8 max-w-full items-center whitespace-normal rounded-full border px-3 py-1.5 text-left text-[12px] font-medium leading-snug transition ${
                  selected
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : recommended
                      ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-emerald-400"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-zinc-500">
          Hoje o lojista paga só a criação do site (implantação
          {domainType === "paid"
            ? ` mín. R$ ${SETUP_FLOOR_PAID_REAIS}`
            : " a partir de R$ 0"}
          ). A mensalidade R$&nbsp;{PLATFORM_FLOOR_MENSAL_REAIS} começa após 30
          dias e inclui hospedagem, suporte e TODAS as atualizações futuras
          (R$&nbsp;{COMISSAO_MENSAL_RECORRENTE_REAIS} eternos pra você).
        </p>
      </label>

      <div
        className={`mt-4 grid gap-2 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}
      >
        <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
          <p className="text-[11px] text-zinc-500">Hoje (só criação)</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-900">
            {formatBRLFromCentavos(pricing.firstMonthCentavos)}
            <span className="text-[11px] font-normal text-zinc-500">
              {" "}
              → {formatBRLFromCentavos(pricing.monthlyCentavos)}/mês após 30d
            </span>
          </p>
        </div>
        <div className="rounded-xl bg-emerald-50 px-3 py-2.5">
          <p className="text-[11px] text-emerald-700/80">Seu lucro implantação</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-emerald-800">
            {formatBRLFromCentavos(
              Math.round(pricing.affiliateSetupProfit * 100),
            )}
            <span className="text-[11px] font-normal text-emerald-700/70">
              {" "}
              à vista
            </span>
          </p>
        </div>
        {!compact ? (
          <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
            <p className="text-[11px] text-zinc-500">Seu lucro mensal</p>
            <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-900">
              {formatBRLFromCentavos(
                Math.round(COMISSAO_MENSAL_RECORRENTE_REAIS * 100),
              )}
              <span className="text-[11px] font-normal text-zinc-500">
                {" "}
                eterno (R$&nbsp;{PLATFORM_SHARE_MENSAL_REAIS}+
                {COMISSAO_MENSAL_RECORRENTE_REAIS})
              </span>
            </p>
          </div>
        ) : (
          <div className="rounded-xl bg-zinc-50 px-3 py-2.5 sm:col-span-2">
            <p className="text-[11px] text-zinc-500">
              Mensalidade travada · afiliado R$&nbsp;
              {COMISSAO_MENSAL_RECORRENTE_REAIS}/mês eterno
            </p>
            <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-900">
              {formatBRLFromCentavos(pricing.monthlyCentavos)}
              <span className="text-[11px] font-normal text-zinc-500">
                /mês
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

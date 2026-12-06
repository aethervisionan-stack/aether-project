"use client";

import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_MENSALIDADE_COBRADA_REAIS,
  PLATFORM_FLOOR_MENSAL_REAIS,
  formatBRLFromCentavos,
  persistAfiliadoPricingPrefsClient,
  readAfiliadoPricingPrefsClient,
  resolveAffiliateCustomPricing,
  type AffiliateDomainType,
  type AffiliatePricingSnapshot,
} from "@/lib/saas/afiliados";

type Props = {
  value?: {
    domainType: AffiliateDomainType;
    customMonthlyPrice: number;
  };
  onChange?: (pricing: AffiliatePricingSnapshot) => void;
  className?: string;
  compact?: boolean;
};

export function AffiliatePricingSelector({
  value,
  onChange,
  className,
  compact,
}: Props) {
  const [domainType, setDomainType] = useState<AffiliateDomainType>(
    () => value?.domainType || readAfiliadoPricingPrefsClient().domainType,
  );
  const [mensalidade, setMensalidade] = useState<number>(
    () =>
      value?.customMonthlyPrice ||
      readAfiliadoPricingPrefsClient().customMonthlyPrice ||
      DEFAULT_MENSALIDADE_COBRADA_REAIS,
  );

  const pricing = useMemo(
    () =>
      resolveAffiliateCustomPricing({
        domainType,
        customMonthlyPrice: mensalidade,
      }),
    [domainType, mensalidade],
  );

  useEffect(() => {
    if (!value) return;
    setDomainType(value.domainType);
    setMensalidade(value.customMonthlyPrice);
  }, [value?.domainType, value?.customMonthlyPrice]);

  useEffect(() => {
    persistAfiliadoPricingPrefsClient({
      domainType: pricing.domainType,
      customMonthlyPrice: pricing.customMonthlyPrice,
    });
    onChange?.(pricing);
    // Intentionally sync when pricing numbers change, not onChange identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pricing.domainType,
    pricing.customMonthlyPrice,
    pricing.firstMonthPrice,
    pricing.affiliateMonthlyProfit,
  ]);

  return (
    <div
      className={
        className ||
        "rounded-2xl border border-zinc-200/80 bg-white p-4 sm:p-5"
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[12px] font-medium text-zinc-500">
            Precificação do lojista
          </p>
          <h3 className="mt-0.5 text-[15px] font-semibold tracking-tight text-zinc-900">
            Sua mensalidade cobrada
          </h3>
        </div>
        <p className="text-[12px] tabular-nums text-zinc-500">
          Piso plataforma R$&nbsp;{PLATFORM_FLOOR_MENSAL_REAIS}
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {(
          [
            {
              id: "free" as const,
              title: "A · Subdomínio grátis",
              detail: `Piso ${formatBRLFromCentavos(PLATFORM_FLOOR_MENSAL_REAIS * 100)}/mês`,
            },
            {
              id: "paid" as const,
              title: "B · Domínio .com.br",
              detail: `1º mês mensalidade + R$ 50 (mín. R$ 120)`,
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
            Mensalidade cobrada (R$)
          </span>
          <input
            type="number"
            min={PLATFORM_FLOOR_MENSAL_REAIS}
            step={1}
            value={mensalidade}
            onChange={(e) =>
              setMensalidade(
                Math.max(
                  PLATFORM_FLOOR_MENSAL_REAIS,
                  Number(e.target.value) || PLATFORM_FLOOR_MENSAL_REAIS,
                ),
              )
            }
            className="h-9 w-24 rounded-lg border border-zinc-200 bg-white px-2.5 text-right text-[14px] font-semibold tabular-nums text-zinc-900 outline-none focus:border-zinc-400"
          />
        </div>
        <input
          type="range"
          min={PLATFORM_FLOOR_MENSAL_REAIS}
          max={300}
          step={5}
          value={Math.min(300, Math.max(PLATFORM_FLOOR_MENSAL_REAIS, mensalidade))}
          onChange={(e) => setMensalidade(Number(e.target.value))}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-200 accent-zinc-900"
        />
      </label>

      <div
        className={`mt-4 grid gap-2 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}
      >
        <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
          <p className="text-[11px] text-zinc-500">Custo plataforma</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-900">
            {formatBRLFromCentavos(PLATFORM_FLOOR_MENSAL_REAIS * 100)}
            <span className="text-[11px] font-normal text-zinc-500">/mês</span>
          </p>
        </div>
        <div className="rounded-xl bg-emerald-50 px-3 py-2.5">
          <p className="text-[11px] text-emerald-700/80">Seu lucro</p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-emerald-800">
            {formatBRLFromCentavos(
              Math.round(pricing.affiliateMonthlyProfit * 100),
            )}
            <span className="text-[11px] font-normal text-emerald-700/70">
              /mês eterno
            </span>
          </p>
        </div>
        {!compact ? (
          <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
            <p className="text-[11px] text-zinc-500">
              {pricing.domainType === "paid" ? "1º mês lojista" : "Lojista paga"}
            </p>
            <p className="mt-0.5 text-[15px] font-semibold tabular-nums text-zinc-900">
              {formatBRLFromCentavos(pricing.firstMonthCentavos)}
              {pricing.domainType === "paid" ? (
                <span className="text-[11px] font-normal text-zinc-500">
                  {" "}
                  → {formatBRLFromCentavos(pricing.monthlyCentavos)}/mês
                </span>
              ) : (
                <span className="text-[11px] font-normal text-zinc-500">
                  /mês
                </span>
              )}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

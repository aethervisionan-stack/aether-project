"use client";

import { useMemo, useState } from "react";
import { vt } from "@/components/saas/VitrineShell";

const FAT_MIN = 3_000;
const FAT_MAX = 50_000;
const FAT_DEFAULT = 10_000;
const APP_FEE_RATE = 0.27;
const VITRINE_MONTHLY = 70;

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});

const brlExact = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function EconomiaAppsSimulator() {
  const [faturamento, setFaturamento] = useState(FAT_DEFAULT);

  const calc = useMemo(() => {
    const taxaApps = faturamento * APP_FEE_RATE;
    const economiaMes = Math.max(0, taxaApps - VITRINE_MONTHLY);
    const economiaAno = economiaMes * 12;
    return { taxaApps, economiaMes, economiaAno };
  }, [faturamento]);

  return (
    <section
      aria-label="Simulador de economia versus aplicativos"
      className="border-b border-zinc-200/70 bg-[#F5F5F7]"
    >
      <div className={`${vt.footer} py-5 sm:py-6`}>
        <div className="rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_24px_rgba(0,0,0,0.04)] sm:p-8">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
            Comparativo
          </p>
          <h2 className="mt-1.5 text-[17px] font-semibold tracking-tight text-zinc-900 sm:text-[19px]">
            Simulador de Economia vs. Apps de Entrega Tradicionais
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-500 sm:text-[14px]">
            Arraste o faturamento mensal e compare ~27% dos Apps de Entrega
            Tradicionais com MYN R$&nbsp;70 — sem comissão por pedido.
          </p>

          <div className="mt-5">
            <div className="flex items-end justify-between gap-3">
              <label
                htmlFor="economia-faturamento"
                className="text-[13px] font-medium text-zinc-500"
              >
                Faturamento mensal
              </label>
              <p className="text-[28px] font-semibold tabular-nums tracking-tight text-zinc-900 sm:text-[32px]">
                {brl.format(faturamento)}
              </p>
            </div>
            <input
              id="economia-faturamento"
              type="range"
              min={FAT_MIN}
              max={FAT_MAX}
              step={500}
              value={faturamento}
              onChange={(e) => setFaturamento(Number(e.target.value))}
              className="mt-3 h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-200 accent-zinc-900 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-zinc-900 [&::-webkit-slider-thumb]:shadow-sm"
              aria-valuemin={FAT_MIN}
              aria-valuemax={FAT_MAX}
              aria-valuenow={faturamento}
              aria-valuetext={brl.format(faturamento)}
            />
            <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-zinc-400">
              <span>{brl.format(FAT_MIN)}</span>
              <span>{brl.format(FAT_MAX)}</span>
            </div>
          </div>

          <div className="mt-5 grid items-stretch gap-3 sm:grid-cols-2">
            <div className="flex h-full flex-col justify-between rounded-2xl bg-zinc-50 px-4 py-3.5">
              <p className="text-[12px] font-medium text-zinc-500">
                Apps (taxa 27%)
              </p>
              <p className="mt-1 text-right text-[20px] font-semibold tabular-nums tracking-tight text-zinc-900">
                {brlExact.format(calc.taxaApps)}
                <span className="ml-1 text-[12px] font-medium text-zinc-400">
                  /mês
                </span>
              </p>
            </div>
            <div className="flex h-full flex-col justify-between rounded-2xl bg-zinc-50 px-4 py-3.5">
              <p className="text-[12px] font-medium text-zinc-500">
                MYN (R$ 70 · 0% comissão)
              </p>
              <p className="mt-1 text-right text-[20px] font-semibold tabular-nums tracking-tight text-zinc-900">
                {brlExact.format(VITRINE_MONTHLY)}
                <span className="ml-1 text-[12px] font-medium text-zinc-400">
                  /mês
                </span>
              </p>
            </div>
          </div>

          <div className="mt-3 grid items-stretch gap-3 sm:grid-cols-2">
            <div className="flex h-full flex-col justify-between rounded-2xl bg-[#18181B] px-4 py-4 text-white">
              <p className="text-[12px] font-medium text-white/55">
                Economia líquida / mês
              </p>
              <p className="mt-1 text-right text-[24px] font-semibold tabular-nums tracking-tight">
                {brlExact.format(calc.economiaMes)}
              </p>
            </div>
            <div className="flex h-full flex-col justify-between rounded-2xl border border-zinc-200/80 bg-white px-4 py-4">
              <p className="text-[12px] font-medium text-zinc-500">
                Economia líquida / ano
              </p>
              <p className="mt-1 text-right text-[24px] font-semibold tabular-nums tracking-tight text-zinc-900">
                {brlExact.format(calc.economiaAno)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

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

export function EconomiaAppsSimulator({ embedded = false }: { embedded?: boolean }) {
  const [faturamento, setFaturamento] = useState(FAT_DEFAULT);

  const calc = useMemo(() => {
    const taxaApps = faturamento * APP_FEE_RATE;
    const economiaMes = Math.max(0, taxaApps - VITRINE_MONTHLY);
    const economiaAno = economiaMes * 12;
    return { taxaApps, economiaMes, economiaAno };
  }, [faturamento]);

  const card = (
    <div className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
      <h2 className="text-[1.15rem] font-semibold tracking-tight text-zinc-950 sm:text-[1.3rem]">
        Simulador de Economia vs. Apps
      </h2>
      <div className="mt-5">
        <div className="flex items-end justify-between gap-3">
          <label
            htmlFor={embedded ? "economia-faturamento-painel" : "economia-faturamento"}
            className="text-[14px] font-semibold text-zinc-950"
          >
            Faturamento mensal
          </label>
          <p className="text-[1.75rem] font-semibold tabular-nums tracking-tight text-zinc-950">
            {brl.format(faturamento)}
          </p>
        </div>
        <input
          id={embedded ? "economia-faturamento-painel" : "economia-faturamento"}
          type="range"
          min={FAT_MIN}
          max={FAT_MAX}
          step={500}
          value={faturamento}
          onChange={(e) => setFaturamento(Number(e.target.value))}
          className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-zinc-200 accent-zinc-950"
          aria-valuemin={FAT_MIN}
          aria-valuemax={FAT_MAX}
          aria-valuenow={faturamento}
          aria-valuetext={brl.format(faturamento)}
        />
        <div className="mt-1.5 flex justify-between text-[12px] font-semibold tabular-nums text-zinc-950">
          <span>{brl.format(FAT_MIN)}</span>
          <span>{brl.format(FAT_MAX)}</span>
        </div>
      </div>

      <ol className="mt-6 space-y-3">
        <li className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4">
          <p className="text-[1.35rem] font-semibold leading-tight text-zinc-950 sm:text-[1.6rem]">
            Nos Apps (~27% de taxa): você perde {brlExact.format(calc.taxaApps)}/mês
          </p>
        </li>
        <li className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4">
          <p className="text-[1.35rem] font-semibold leading-tight text-zinc-950 sm:text-[1.6rem]">
            Na M Y N (R$ 70/mês · 0% comissão): você economiza +{brlExact.format(calc.economiaMes)}/mês
          </p>
        </li>
        <li className="rounded-2xl bg-zinc-950 px-4 py-4 text-white">
          <p className="text-[1.35rem] font-semibold leading-tight sm:text-[1.6rem]">
            No ano, sobram +{brlExact.format(calc.economiaAno)} a mais no seu bolso
          </p>
        </li>
      </ol>
    </div>
  );

  if (embedded) {
    return (
      <section aria-label="Simulador de economia versus aplicativos">{card}</section>
    );
  }

  return (
    <section
      aria-label="Simulador de economia versus aplicativos"
      className="border-b border-zinc-200/70 bg-[#F5F5F7]"
    >
      <div className={`${vt.footer} py-5 sm:py-6`}>{card}</div>
    </section>
  );
}

"use client";

import { AjudaLabel } from "@/components/saas/AjudaTooltip";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import {
  PALETAS_ALTA_CONVERSAO,
  type PaletaPreset,
} from "@/lib/saas/personalization";

type Props = {
  selected: PaletaPreset;
  primary: string;
  secondary: string;
  disabled?: boolean;
  onSelect: (preset: Exclude<PaletaPreset, "custom">) => void;
};

export function ConversionPalettes({
  selected,
  primary,
  secondary,
  disabled,
  onSelect,
}: Props) {
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold text-slate-900">
          <AjudaLabel texto={AJUDA.paletaConversao} light>
            Paleta de Cores de Conversão
          </AjudaLabel>
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          Cores testadas para delivery e vendas digitais — escolha uma para
          aplicar já.
        </p>
      </div>
      <div className="grid gap-2">
        {PALETAS_ALTA_CONVERSAO.map((p, index) => {
          const active =
            selected === p.id ||
            (selected === "custom" &&
              primary.toLowerCase() === p.primary.toLowerCase() &&
              secondary.toLowerCase() === p.secondary.toLowerCase());
          return (
            <button
              key={p.id}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(p.id)}
              className={`relative w-full rounded-2xl border px-3 py-3 text-left transition ${
                active
                  ? "border-slate-900 bg-white shadow-sm"
                  : "border-slate-200/80 bg-slate-50/80 hover:border-slate-300"
              }`}
            >
              <span className="flex items-start gap-3">
                <span className="mt-0.5 flex shrink-0 gap-1">
                  <span
                    className="inline-flex size-9 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold shadow-sm"
                    style={{ background: p.primary, color: p.onPrimary }}
                    title={`Texto ${p.onPrimary} no vermelho/primária`}
                  >
                    Aa
                  </span>
                  <span
                    className="inline-flex size-9 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold shadow-sm"
                    style={{ background: p.secondary, color: p.onSecondary }}
                    title={`Texto ${p.onSecondary} no destaque`}
                  >
                    Aa
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      #{index + 1}
                    </span>
                    <span className="text-sm font-semibold text-slate-900">
                      {p.title}
                    </span>
                    {p.badge && (
                      <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {p.badge}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-xs leading-snug text-slate-500">
                    {p.psychology}
                  </span>
                  <span className="mt-1 block text-[10px] tabular-nums text-slate-400">
                    {p.primary} · {p.secondary}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

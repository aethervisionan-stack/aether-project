"use client";

import { Check } from "lucide-react";
import type { TipoDominio } from "@/lib/saas/domain";
import {
  COMISSAO_SUBDOMINIO_PISO_CENTAVOS,
  PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS,
  PISO_ATIVACAO_SUBDOMINIO_CENTAVOS,
  PRECO_MENSAL_CENTAVOS,
  RETENCAO_DOMINIO_PROPRIO_CENTAVOS,
  RETENCAO_SUBDOMINIO_CENTAVOS,
  formatBRLFromCentavos,
} from "@/lib/saas/afiliados";

const MENSAL_APOS_30 =
  `+ ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias`;

type Props = {
  value: TipoDominio;
  onChange: (tipo: TipoDominio) => void;
  disabled?: boolean;
  /** Show affiliate floor/retention copy */
  showAfiliadoEconomics?: boolean;
  className?: string;
};

const OPTIONS: {
  id: TipoDominio;
  title: string;
  example: string;
  bullets: string[];
}[] = [
  {
    id: "subdominio_gratis",
    title: "Endereço Gratuito Incluso",
    example: "sualoja.vitrineapp.com.br",
    bullets: [
      `Ativação desde ${formatBRLFromCentavos(PISO_ATIVACAO_SUBDOMINIO_CENTAVOS)}`,
      `Retenção plataforma ${formatBRLFromCentavos(RETENCAO_SUBDOMINIO_CENTAVOS)} · SSL incluso · ${formatBRLFromCentavos(0)} registro`,
      MENSAL_APOS_30,
    ],
  },
  {
    id: "dominio_proprio",
    title: "Domínio Oficial Exclusivo",
    example: "sualoja.com.br",
    bullets: [
      `Ativação piso ${formatBRLFromCentavos(PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS)}`,
      `Retenção ${formatBRLFromCentavos(RETENCAO_DOMINIO_PROPRIO_CENTAVOS)} + registro .com.br 1 ano`,
      MENSAL_APOS_30,
    ],
  },
];

export function DomainTipoSelector({
  value,
  onChange,
  disabled,
  showAfiliadoEconomics = false,
  className,
}: Props) {
  return (
    <div className={className}>
      <p className="mb-2 text-sm font-medium text-slate-700">
        Tipo de endereço
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {OPTIONS.map((opt) => {
          const selected = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onChange(opt.id)}
              className={`rounded-2xl border px-3.5 py-3 text-left transition ${
                selected
                  ? "border-slate-900 bg-slate-900 text-white shadow-sm"
                  : "border-slate-200/80 bg-white text-slate-800 hover:border-slate-300"
              } disabled:opacity-60`}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold leading-snug">
                  {opt.title}
                </span>
                {selected ? (
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-emerald-300"
                    aria-hidden
                  />
                ) : null}
              </span>
              <span
                className={`mt-1 block font-mono text-[12px] ${
                  selected ? "text-white/75" : "text-slate-500"
                }`}
              >
                {opt.example}
              </span>
              <ul
                className={`mt-2 space-y-0.5 text-[11px] leading-relaxed ${
                  selected ? "text-white/70" : "text-slate-500"
                }`}
              >
                {opt.bullets.map((b) => (
                  <li key={b}>· {b}</li>
                ))}
              </ul>
              {showAfiliadoEconomics ? (
                <p
                  className={`mt-2 text-[11px] leading-relaxed ${
                    selected ? "text-emerald-200" : "text-emerald-700"
                  }`}
                >
                  {opt.id === "subdominio_gratis"
                    ? `Lucro afiliado desde ${formatBRLFromCentavos(COMISSAO_SUBDOMINIO_PISO_CENTAVOS)} · ${MENSAL_APOS_30} (igual nos dois planos).`
                    : `Lucro afiliado = ativação − retenção ${formatBRLFromCentavos(RETENCAO_DOMINIO_PROPRIO_CENTAVOS)} · ${MENSAL_APOS_30} (igual nos dois planos).`}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

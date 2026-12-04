"use client";

import { Check } from "lucide-react";
import type { TipoDominio } from "@/lib/saas/domain";
import {
  COMISSAO_SUBDOMINIO_PISO_CENTAVOS,
  PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS,
  PISO_ATIVACAO_SUBDOMINIO_CENTAVOS,
  RETENCAO_DOMINIO_PROPRIO_CENTAVOS,
  RETENCAO_SUBDOMINIO_CENTAVOS,
  formatBRLFromCentavos,
} from "@/lib/saas/afiliados";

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
      `${formatBRLFromCentavos(0)} de registro`,
      "SSL incluso",
      `Afiliado vende a partir de ${formatBRLFromCentavos(PISO_ATIVACAO_SUBDOMINIO_CENTAVOS)}`,
    ],
  },
  {
    id: "dominio_proprio",
    title: "Domínio Oficial Exclusivo",
    example: "sualoja.com.br",
    bullets: [
      "Registro .com.br (1 ano)",
      `Retenção plataforma ${formatBRLFromCentavos(RETENCAO_DOMINIO_PROPRIO_CENTAVOS)} (Registro.br + taxas)`,
      `Piso afiliado ${formatBRLFromCentavos(PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS)}`,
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
              {showAfiliadoEconomics && opt.id === "subdominio_gratis" ? (
                <p
                  className={`mt-2 text-[11px] leading-relaxed ${
                    selected ? "text-emerald-200" : "text-emerald-700"
                  }`}
                >
                  Plataforma retém{" "}
                  {formatBRLFromCentavos(RETENCAO_SUBDOMINIO_CENTAVOS)}; resto
                  ao afiliado (desde{" "}
                  {formatBRLFromCentavos(COMISSAO_SUBDOMINIO_PISO_CENTAVOS)}).
                </p>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

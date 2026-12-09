"use client";

import { Check } from "lucide-react";
import type { TipoDominio } from "@/lib/saas/domain";
import {
  OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS,
  OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS,
  PRECO_MENSAL_CENTAVOS,
  formatBRLFromCentavos,
} from "@/lib/saas/afiliados";

const MENSAL_LABEL = formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS);
const MENSAL_APOS_30 = `${MENSAL_LABEL}/mês após 30 dias`;

const FLEXIBLE_DELIVERY_BENEFIT =
  "Escolha como você quer entregar seus pedidos: Entrega Automática via Uber (paga pelo cliente) ou sua equipe própria";

type Props = {
  value: TipoDominio;
  onChange: (tipo: TipoDominio) => void;
  disabled?: boolean;
  /**
   * Kept for API compat with /parceiros callers.
   * Official lojista cards never show affiliate commission text.
   */
  showAfiliadoEconomics?: boolean;
  className?: string;
};

type OptionCard = {
  id: TipoDominio;
  title: string;
  priceLine: string;
  example: string;
  bullets: string[];
};

/** Official cards only — R$100 subdomain / R$300 .com.br · R$70/mês após 30 dias · 0% comissão. */
const OFFICIAL_OPTIONS: OptionCard[] = [
  {
    id: "subdominio_gratis",
    title: "Endereço gratuito da sua loja",
    priceLine: `R$ ${OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS} hoje`,
    example: "sualoja.mynewstore.com.br",
    bullets: [
      MENSAL_APOS_30,
      "0% de comissão",
      FLEXIBLE_DELIVERY_BENEFIT,
      "Pix na conta do lojista",
      "Hospedagem, suporte e atualizações inclusas",
    ],
  },
  {
    id: "dominio_proprio",
    title: "Domínio oficial .com.br",
    priceLine: `R$ ${OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS} hoje`,
    example: "sualoja.com.br",
    bullets: [
      MENSAL_APOS_30,
      "0% de comissão",
      FLEXIBLE_DELIVERY_BENEFIT,
      "Pix na conta do lojista",
      "Registro .com.br incluso na ativação",
    ],
  },
];

export function DomainTipoSelector({
  value,
  onChange,
  disabled,
  className,
}: Props) {
  return (
    <div className={className}>
      <p className="mb-2 text-sm font-medium text-slate-700">
        Tipo de endereço
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {OFFICIAL_OPTIONS.map((opt) => {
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
                className={`mt-1 block text-sm font-bold ${
                  selected ? "text-emerald-200" : "text-emerald-700"
                }`}
              >
                {opt.priceLine}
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
                {opt.bullets.map((b) => {
                  const isHighlighted = b === FLEXIBLE_DELIVERY_BENEFIT;
                  return (
                    <li
                      key={b}
                      className={
                        isHighlighted
                          ? selected
                            ? "rounded-md bg-emerald-400/20 px-1.5 py-1 font-semibold text-emerald-50"
                            : "rounded-md bg-emerald-500/10 px-1.5 py-1 font-semibold text-emerald-900 ring-1 ring-emerald-500/20"
                          : undefined
                      }
                    >
                      · {b}
                    </li>
                  );
                })}
              </ul>
            </button>
          );
        })}
      </div>
    </div>
  );
}

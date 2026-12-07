"use client";

import { Check } from "lucide-react";
import type { TipoDominio } from "@/lib/saas/domain";
import {
  COMISSAO_SUBDOMINIO_PISO_CENTAVOS,
  OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS,
  OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS,
  PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS,
  PISO_ATIVACAO_SUBDOMINIO_CENTAVOS,
  PRECO_MENSAL_CENTAVOS,
  RETENCAO_DOMINIO_PROPRIO_CENTAVOS,
  RETENCAO_SUBDOMINIO_CENTAVOS,
  formatBRLFromCentavos,
} from "@/lib/saas/afiliados";

const MENSAL_LABEL = formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS);
const MENSAL_APOS_30 = `+ ${MENSAL_LABEL}/mês após 30 dias`;

const SHARED_DIRECT_BULLETS = [
  "+27% de lucro mensal sobre o faturamento total",
  "SEO Local / indexação Google GRÁTIS",
  `Hospedagem, manutenção e todas as atualizações futuras inclusas no ${MENSAL_LABEL}`,
  "Pix na conta do lojista",
  "0% de comissão",
] as const;

type Props = {
  value: TipoDominio;
  onChange: (tipo: TipoDominio) => void;
  disabled?: boolean;
  /** Partner /parceiros path: show adjustable implant floors */
  showAfiliadoEconomics?: boolean;
  className?: string;
};

type OptionCard = {
  id: TipoDominio;
  title: string;
  example: string;
  bullets: string[];
};

const AFFILIATE_OPTIONS: OptionCard[] = [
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

const DIRECT_OPTIONS: OptionCard[] = [
  {
    id: "subdominio_gratis",
    title: "Opção A · Subdomínio",
    example: "sualoja.vitrineapp.com.br",
    bullets: [
      `R$ ${OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS} hoje + ${MENSAL_LABEL}/mês após 30 dias`,
      ...SHARED_DIRECT_BULLETS,
    ],
  },
  {
    id: "dominio_proprio",
    title: "Opção B · Domínio próprio",
    example: "sualoja.com.br",
    bullets: [
      `R$ ${OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS} hoje + ${MENSAL_LABEL}/mês após 30 dias`,
      ...SHARED_DIRECT_BULLETS,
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
  const options = showAfiliadoEconomics ? AFFILIATE_OPTIONS : DIRECT_OPTIONS;

  return (
    <div className={className}>
      <p className="mb-2 text-sm font-medium text-slate-700">
        Tipo de endereço
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((opt) => {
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

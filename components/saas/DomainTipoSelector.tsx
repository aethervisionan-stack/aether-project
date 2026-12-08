"use client";

import { Check } from "lucide-react";
import type { TipoDominio } from "@/lib/saas/domain";
import {
  COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
  DOMAIN_SETUP_FEE_CENTAVOS,
  OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS,
  OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS,
  PRECO_MENSAL_CENTAVOS,
  SETUP_FLOOR_FREE_REAIS,
  SETUP_FLOOR_PAID_REAIS,
  formatBRLFromCentavos,
} from "@/lib/saas/afiliados";

const MENSAL_LABEL = formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS);
const MENSAL_APOS_30 = `+ ${MENSAL_LABEL}/mês após 30 dias`;

const FLEXIBLE_DELIVERY_BENEFIT =
  "Entrega Inteligente Flexível: Escolha entre entregadores Uber chamados 100% no automático (pagos pelo próprio cliente no checkout) ou usar sua equipe própria de entrega";

const SHARED_DIRECT_BULLETS = [
  FLEXIBLE_DELIVERY_BENEFIT,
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
    example: "sualoja.mystore… / vitrineapp.com.br",
    bullets: [
      `Ativação desde R$ ${SETUP_FLOOR_FREE_REAIS} Grátis`,
      `Afiliado fica com 100% acima de R$ 0 · SSL incluso`,
      MENSAL_APOS_30,
    ],
  },
  {
    id: "dominio_proprio",
    title: "Domínio Oficial Exclusivo",
    example: "sualoja.com.br",
    bullets: [
      `Ativação piso R$ ${SETUP_FLOOR_PAID_REAIS} (domínio incluso)`,
      `Custo plataforma ${formatBRLFromCentavos(DOMAIN_SETUP_FEE_CENTAVOS)} · afiliado 100% acima`,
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
              {showAfiliadoEconomics ? (
                <p
                  className={`mt-2 text-[11px] leading-relaxed ${
                    selected ? "text-emerald-200" : "text-emerald-700"
                  }`}
                >
                  {opt.id === "subdominio_gratis"
                    ? `Lucro afiliado = 100% da ativação + ${formatBRLFromCentavos(COMISSAO_MENSAL_RECORRENTE_CENTAVOS)}/mês eterno.`
                    : `Lucro afiliado = ativação − R$ ${SETUP_FLOOR_PAID_REAIS} + ${formatBRLFromCentavos(COMISSAO_MENSAL_RECORRENTE_CENTAVOS)}/mês eterno.`}
                </p>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

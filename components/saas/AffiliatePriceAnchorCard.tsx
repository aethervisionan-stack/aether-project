"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import {
  OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS,
  OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS,
  SETUP_FLOOR_FREE_REAIS,
  SETUP_FLOOR_PAID_REAIS,
} from "@/lib/saas/afiliados";

type Props = {
  className?: string;
  /** Chosen partner setup fee shown inside the script preview. */
  chosenSetupFee?: number;
  /** A · subdomínio (tabela R$ 300) ou B · domínio .com.br (tabela R$ 400). */
  domainType?: "free" | "paid";
};

function offerPhrase(fee: number): string {
  if (fee <= 0) return "R$ 0 (Grátis)";
  return `R$ ${fee.toLocaleString("pt-BR")}`;
}

function buildAnchorScript(
  chosenSetupFee: number | undefined,
  domainType: "free" | "paid",
): string {
  const tabela =
    domainType === "paid"
      ? OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS
      : OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS;
  const plano =
    domainType === "paid" ? "Domínio .com.br" : "Subdomínio";
  const oferta =
    typeof chosenSetupFee === "number" && Number.isFinite(chosenSetupFee)
      ? offerPhrase(chosenSetupFee)
      : "R$ [valor escolhido pelo parceiro]";
  return `Se você entrar direto no nosso site oficial hoje, a ativação do ${plano} custa R$ ${tabela} na tabela cheia (Subdomínio R$ ${OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS} · Domínio .com.br R$ ${OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS}). Como estou te enviando o convite direto pelo nosso programa de expansão, consigo liberar sua loja completa por apenas ${oferta} hoje — e você só começa a pagar os R$ 70/mês daqui a 30 dias!`;
}

export function AffiliatePriceAnchorCard({
  className = "",
  chosenSetupFee,
  domainType = "free",
}: Props) {
  const [copied, setCopied] = useState(false);
  const script = buildAnchorScript(chosenSetupFee, domainType);

  async function copyScript() {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  }

  return (
    <aside
      className={`rounded-2xl border-2 border-zinc-950 bg-zinc-950 p-5 text-white sm:p-6 ${className}`}
    >
      <h3 className="text-[15px] font-semibold tracking-tight text-white sm:text-[16px]">
        🎯 Arma Secreta de Fechamento: Tabela Cheia Oficial a Seu Favor
      </h3>
      <p className="mt-3 text-[13px] leading-relaxed text-white opacity-100">
        Na página inicial oficial da M Y N, os planos são exibidos pelo valor de
        tabela cheia (
        <strong className="font-semibold">
          R$ {OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS}
        </strong>{" "}
        no Subdomínio e{" "}
        <strong className="font-semibold">
          R$ {OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS}
        </strong>{" "}
        no Domínio .com.br). Já você, como Parceiro Oficial, tem autorização
        para gerar links com condições promocionais exclusivas (a partir de{" "}
        <strong className="font-semibold">
          R$ {SETUP_FLOOR_FREE_REAIS} Grátis
        </strong>{" "}
        no subdomínio ou{" "}
        <strong className="font-semibold">R$ {SETUP_FLOOR_PAID_REAIS}</strong>{" "}
        no .com.br).
      </p>
      <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-300">
        Script de Ancoragem
      </p>
      <p className="mt-2 rounded-xl border border-white/20 bg-white/10 px-3 py-3 text-[13px] leading-relaxed text-white">
        {script}
      </p>
      <button
        type="button"
        onClick={() => void copyScript()}
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-zinc-950 opacity-100 transition hover:border-zinc-900"
      >
        {copied ? (
          <Check className="size-3.5" strokeWidth={1.75} aria-hidden />
        ) : (
          <Copy className="size-3.5" strokeWidth={1.75} aria-hidden />
        )}
        {copied ? "Script copiado" : "Copiar script de ancoragem"}
      </button>
    </aside>
  );
}

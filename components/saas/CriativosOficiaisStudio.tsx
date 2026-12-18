"use client";

import { useState } from "react";
import { AffiliateCreativeChatStudio } from "@/components/AffiliateCreativeChatStudio";

const OFICIAIS: Array<{
  file: string;
  title: string;
  ratio: "9/16" | "16/9";
  copy: string;
}> = [
  {
    file: "hamburgueria-9x16.png",
    title: "Hamburgueria",
    ratio: "9/16",
    copy: `HAMBURGUERIA COM IMPLANTAÇÃO GRÁTIS

Hoje a implantação é R$ 0 (Grátis), com 30 dias para testar. Depois, R$ 70/mês. 0% de comissão por pedido e o Pix cai na conta.

0–3s Gancho: “Sua hamburgueria pode ter site hoje, sem pagar implantação.”
3–15s Demonstração: o smash burger no celular e o Pix caindo na conta.
15–30s Chamada: “Testa 30 dias. O link está aqui.”

#hamburgueria #delivery #pix #MYN`,
  },
  {
    file: "pizzaria-9x16.png",
    title: "Pizzaria",
    ratio: "9/16",
    copy: `PIZZARIA: 30 DIAS GRÁTIS E 0% DE TAXA

Implantação R$ 0 (Grátis) hoje, 30 dias para testar e depois R$ 70/mês. Sem comissão por pedido. O Pix cai na conta da pizzaria.

0–3s Gancho: “Essa pizza pode vender no site próprio sem taxa.”
3–15s Demonstração: a calabresa no celular e o Pix na conta.
15–30s Chamada: “A implantação é grátis hoje. O link está aqui.”

#pizzaria #delivery #pix #MYN`,
  },
  {
    file: "marmitaria-9x16.png",
    title: "Marmitaria",
    ratio: "9/16",
    copy: `MARMITARIA COM SITE PRÓPRIO

Implantação R$ 0 (Grátis) hoje, 30 dias para testar e depois R$ 70/mês. 0% de comissão por pedido. O Pix cai na conta.

0–3s Gancho: “A marmita pode sair no seu site, sem taxa por pedido.”
3–15s Demonstração: o prato no celular e o Pix na conta.
15–30s Chamada: “Testa 30 dias. O link está aqui.”

#marmitaria #delivery #pix #MYN`,
  },
  {
    file: "banner-geral.png",
    title: "Banner geral",
    ratio: "16/9",
    copy: `Seu site e delivery próprio. Implantação R$ 0 (Grátis) hoje, 30 dias para testar e depois R$ 70/mês. 0% de comissão por pedido. O Pix cai na conta.

0–3s Gancho: “Implantação grátis hoje. Você testa 30 dias.”
3–15s Demonstração: o celular com a vitrine e o Pix na conta.
15–30s Chamada: “O link com o meu código está aqui.”

#delivery #lojaonline #pix #MYN #mynewstore`,
  },
];

export function CriativosOficiaisStudio({
  referralLink = "",
}: {
  referralLink?: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);

  function legendaComLink(text: string) {
    const link = referralLink.trim() || "https://mynewstore.com.br";
    const base = text
      .replace(/https?:\/\/(?:www\.)?mynewstore\.com\.br\S*/gi, link)
      .replace(/R\$\s*150[^\n.]*/gi, "implantação R$ 0 (Grátis) hoje")
      .trim();
    return base.includes(link) ? base : `${base}\n\n${link}`;
  }

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(legendaComLink(text));
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
          Galeria oficial
        </p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
          Pronta para baixar, grátis e ilimitada
        </h3>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {OFICIAIS.map((art) => (
          <article
            key={art.file}
            className="overflow-hidden rounded-[28px] border border-zinc-200 bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/criativos/${art.file}`}
              alt={art.title}
              className={`w-full bg-zinc-950 object-cover ${
                art.ratio === "9/16" ? "aspect-[9/16]" : "aspect-video"
              }`}
            />
            <div className="space-y-2 p-4">
              <h4 className="text-lg font-semibold text-zinc-950">{art.title}</h4>
              <a
                href={`/criativos/${art.file}`}
                download={art.file}
                className="flex w-full items-center justify-center rounded-full bg-zinc-950 px-4 py-3 text-sm font-semibold text-white"
              >
                ⬇️ Baixar Arte 4K (PNG)
              </a>
              <button
                type="button"
                onClick={() => void copy(art.file, art.copy)}
                className="w-full rounded-full border border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-800"
              >
                {copied === art.file
                  ? "Legenda copiada"
                  : "📋 Copiar Legenda & Roteiro"}
              </button>
            </div>
          </article>
        ))}
      </div>

      <AffiliateCreativeChatStudio referralLink={referralLink} />
    </div>
  );
}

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
    copy: `HAMBURGUERIA: PARE DE PERDER 27% POR PEDIDO

Tenha seu cardápio próprio e venda sem taxas abusivas. 0% de comissão · Pix direto na conta. Vitrine 4K pronta em 2 min.

0–3s Gancho: “Vinte e sete por cento de cada pedido está indo embora.”
3–15s Demonstração: mostra o smash burger no celular e o Pix caindo com taxa zero.
15–25s Chamada: “Sua loja fica pronta em dois minutos. Link na bio.”

#hamburgueria #delivery #pix #semcomissao #MYN`,
  },
  {
    file: "pizzaria-9x16.png",
    title: "Pizzaria",
    ratio: "9/16",
    copy: `PIZZARIA: PARE DE PERDER 27% POR PEDIDO

Cardápio próprio, pizza 4K e o Pix na sua conta. Taxa M Y N: R$ 0,00.

0–3s Gancho: “Essa pizza não precisa pagar comissão de app.”
3–15s Demonstração: a calabresa no celular e o aviso de Pix recebido.
15–25s Chamada: “Crie sua loja agora. Link na bio.”

#pizzaria #delivery #pix #MYN`,
  },
  {
    file: "marmitaria-9x16.png",
    title: "Marmitaria",
    ratio: "9/16",
    copy: `MARMITARIA: PARE DE PERDER 27% POR PEDIDO

Marmita executiva no seu cardápio, pedido no WhatsApp e 0% de comissão.

0–3s Gancho: “Marmita boa não precisa dividir o lucro com aplicativo.”
3–15s Demonstração: o prato no celular e o Pix de R$ 53,80 sem taxa.
15–25s Chamada: “Sua vitrine fica pronta em dois minutos. Link na bio.”

#marmitaria #delivery #pix #MYN`,
  },
  {
    file: "banner-geral.png",
    title: "Banner geral",
    ratio: "16/9",
    copy: `Seu site e delivery próprio com IA. 0% de comissão por pedido. Pix direto na conta, cardápio 4K e sem taxas abusivas.

0–3s Gancho: “Sua loja, seu Pix, zero comissão.”
3–15s Demonstração: o celular com a vitrine 4K e os pedidos entrando.
15–25s Chamada: “Comece grátis agora em mynewstore.com.br.”

#delivery #lojaonline #pix #MYN #mynewstore`,
  },
];

export function CriativosOficiaisStudio({
  referralLink = "",
}: {
  referralLink?: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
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

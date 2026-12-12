"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CriativosOficiaisStudio } from "@/components/saas/CriativosOficiaisStudio";
import {
  BARBER_4K,
  BURGER_4K,
  FEED,
  SALON_4K,
  STORY,
  drawAd,
  loadCorsImage,
  type AdAssets,
  type AdKind,
  type AdSize,
} from "@/lib/saas/affiliate-ad-canvas";

type Props = {
  referralLink?: string;
  codigo?: string;
  setupFee?: number;
};

const ARTS: Array<{
  kind: AdKind;
  title: string;
  caption: string;
}> = [
  {
    kind: "lucro",
    title: "Choque de lucro",
    caption:
      "27% do seu lucro está indo embora em comissão. Na M Y N a taxa é 0% e o Pix cai direto na sua conta. Sua loja 4K fica pronta em 2 minutos.\n\n#delivery #hamburgueria #pix #semcomissao #MYN #empreender",
  },
  {
    kind: "pix",
    title: "Pix na conta na hora",
    caption:
      "Vendeu, caiu no seu Pix na hora. Sem esperar repasse e sem taxa escondida. Taxa M Y N: R$ 0,00.\n\n#pix #delivery #taxazero #MYN #vendas",
  },
  {
    kind: "agenda",
    title: "Beleza, barbearia e estética",
    caption:
      "Agenda lotada sem pagar comissão. Horário confirmado no WhatsApp e o cliente já chega na hora.\n\n#salao #barbearia #estetica #agendaonline #MYN",
  },
  {
    kind: "vip",
    title: "Convite VIP",
    caption:
      "Condição especial de expansão. Sua loja 4K no meu link, com o preço que eu fechei pra você. Depois R$ 70/mês e 0% de comissão.\n\n#lojaonline #afiliados #MYN #delivery #salao",
  },
];

const REELS: Array<{
  id: "vitrine" | "pedido" | "pix";
  title: string;
  script: string;
}> = [
  {
    id: "vitrine",
    title: "Vitrine 4K rolando",
    script:
      "0–3s Gancho: “Olha essa vitrine. Isso é uma loja de verdade, não um cardápio parado.”\n3–15s Demonstração: a foto 4K do hambúrguer desce na tela, o preço aparece e o botão de pedir fica na frente.\n15–25s Chamada para ação: “Sua loja fica pronta em dois minutos, com 0% de comissão. Link na bio.”",
  },
  {
    id: "pedido",
    title: "Pedido com campainha",
    script:
      "0–3s Gancho: “Esse barulho é dinheiro entrando.”\n3–15s Demonstração: o pedido chega, a campainha toca e o hambúrguer já está na fila.\n15–25s Chamada para ação: “Sem comissão de app. O Pix é seu. Link na bio.”",
  },
  {
    id: "pix",
    title: "Saldo do Pix subindo",
    script:
      "0–3s Gancho: “R$ 84,90. Taxa: zero.”\n3–15s Demonstração: a notificação do Pix entra e o saldo sobe sem descontar nada.\n15–25s Chamada para ação: “Vendeu, caiu na hora. Me chama no link.”",
  },
];

function money(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value > 0 ? value : 0);
}

function prettyLink(link: string) {
  return link.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

const EMPTY_ASSETS: AdAssets = { burger: null, salon: null, barber: null };

function paintSafe(
  ctx: CanvasRenderingContext2D,
  kind: AdKind,
  size: AdSize,
  assets: AdAssets,
  link: string,
  price: string,
) {
  drawAd(ctx, kind, size, assets, { link, price });
  try {
    ctx.getImageData(0, 0, 1, 1);
  } catch {
    drawAd(ctx, kind, size, EMPTY_ASSETS, { link, price });
  }
}

async function exportPng(
  kind: AdKind,
  size: AdSize,
  assets: AdAssets,
  link: string,
  price: string,
  filename: string,
) {
  const canvas = document.createElement("canvas");
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  paintSafe(ctx, kind, size, assets, link, price);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function ArtPreview({
  kind,
  assets,
  link,
  price,
}: {
  kind: AdKind;
  assets: AdAssets | null;
  link: string;
  price: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !assets) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    paintSafe(ctx, kind, STORY, assets, link, price);
  }, [kind, assets, link, price]);
  return (
    <canvas
      ref={ref}
      width={STORY.w}
      height={STORY.h}
      className="aspect-[9/16] w-full rounded-[28px] bg-zinc-950 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)]"
    />
  );
}

function ReelStage({
  id,
  large,
}: {
  id: "vitrine" | "pedido" | "pix";
  large?: boolean;
}) {
  const [balance, setBalance] = useState(0);
  useEffect(() => {
    if (id !== "pix") return;
    let frame = 0;
    let raf = 0;
    const tick = () => {
      frame += 1;
      const value = Math.min(8490, Math.round((frame / 90) * 8490));
      setBalance(value);
      if (value < 8490) raf = requestAnimationFrame(tick);
      else {
        window.setTimeout(() => {
          frame = 0;
          setBalance(0);
          raf = requestAnimationFrame(tick);
        }, 900);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [id]);

  return (
    <div
      className={`relative overflow-hidden bg-zinc-950 text-white ${
        large ? "h-full w-full" : "aspect-[9/16] w-full rounded-[28px]"
      }`}
    >
      {id === "vitrine" ? (
        <div className="absolute inset-0 animate-[reel-pan_8s_linear_infinite] bg-[url('https://images.unsplash.com/photo-1499028344343-cd173ffc68a9?auto=format&fit=crop&w=1200&q=80')] bg-cover bg-center" />
      ) : null}
      {id === "pedido" ? (
        <>
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1200&q=80')] bg-cover bg-center" />
          <div className="absolute left-4 right-4 top-16 animate-[reel-in_2.8s_ease-in-out_infinite] rounded-2xl bg-black/75 p-4 backdrop-blur">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
              Novo pedido
            </p>
            <p className="mt-1 text-lg font-semibold">Smash burger · R$ 36,90</p>
          </div>
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 animate-pulse text-5xl">
            🔔
          </div>
        </>
      ) : null}
      {id === "pix" ? (
        <div className="flex h-full flex-col justify-end bg-[radial-gradient(circle_at_50%_20%,rgba(16,185,129,0.45),transparent_55%),#09090b] p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
            Pix recebido
          </p>
          <p className="mt-2 text-4xl font-semibold tracking-tight">
            {(balance / 100).toLocaleString("pt-BR", {
              style: "currency",
              currency: "BRL",
            })}
          </p>
          <p className="mt-2 text-sm text-emerald-200">Taxa M Y N · R$ 0,00</p>
        </div>
      ) : null}
      {id === "vitrine" ? (
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
            0% de comissão
          </p>
          <p className="mt-1 text-2xl font-semibold leading-tight">
            Sua vitrine 4K no celular
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function KitCriativosParceiros({
  referralLink = "",
  codigo = "",
  setupFee = 0,
}: Props) {
  const [assets, setAssets] = useState<AdAssets | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [record, setRecord] = useState<(typeof REELS)[number] | null>(null);
  const link = prettyLink(referralLink || "www.mynewstore.com.br");
  const price = money(setupFee);
  const vipCaption = useMemo(
    () =>
      `Condição especial de expansão. Ativação ${price}. Depois R$ 70/mês e 0% de comissão.\n${referralLink || "www.mynewstore.com.br"}\n\n#lojaonline #afiliados #MYN #delivery`,
    [price, referralLink],
  );

  useEffect(() => {
    let live = true;
    void Promise.all([
      loadCorsImage(BURGER_4K),
      loadCorsImage(SALON_4K),
      loadCorsImage(BARBER_4K),
    ]).then(([burger, salon, barber]) => {
      if (live) setAssets({ burger, salon, barber });
    });
    return () => {
      live = false;
    };
  }, []);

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
    <section className="space-y-10">
      <CriativosOficiaisStudio referralLink={referralLink} />
      <div className="rounded-[28px] bg-zinc-950 px-6 py-8 text-white sm:px-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-300">
          Kit de vídeos e criativos
        </p>
        <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">
          Artes de agência, prontas para postar.
        </h2>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400">
          Quatro peças em 1080×1920 e 1080×1350, com foto real e o seu link
          {codigo ? ` (${codigo})` : ""}. Baixe o PNG e grave a demo em 9:16.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {ARTS.map((art) => (
          <article
            key={art.kind}
            className="rounded-[28px] border border-zinc-200 bg-white p-4 shadow-sm"
          >
            <ArtPreview
              kind={art.kind}
              assets={assets}
              link={link}
              price={price}
            />
            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-zinc-950">{art.title}</h3>
                <p className="text-xs text-zinc-500">Stories 9:16 · Feed 4:5</p>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={!assets}
                onClick={() =>
                  void exportPng(
                    art.kind,
                    STORY,
                    assets!,
                    link,
                    price,
                    `myn-${art.kind}-stories.png`,
                  )
                }
                className="flex-1 rounded-full bg-zinc-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                ⬇️ Baixar Arte HD (PNG)
              </button>
              <button
                type="button"
                disabled={!assets}
                onClick={() =>
                  void exportPng(
                    art.kind,
                    FEED,
                    assets!,
                    link,
                    price,
                    `myn-${art.kind}-feed.png`,
                  )
                }
                className="rounded-full border border-zinc-300 px-4 py-3 text-sm font-semibold text-zinc-950 disabled:opacity-50"
              >
                Feed 1080×1350
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                void copy(
                  art.kind,
                  art.kind === "vip" ? vipCaption : art.caption,
                )
              }
              className="mt-2 w-full rounded-full border border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-800"
            >
              {copied === art.kind ? "Legenda copiada" : "📋 Copiar Legenda + Hashtags"}
            </button>
          </article>
        ))}
      </div>

      <div className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
            Estúdio
          </p>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
            Vídeos curtos para gravar a tela
          </h3>
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          {REELS.map((reel) => (
            <article
              key={reel.id}
              className="rounded-[28px] border border-zinc-200 bg-zinc-950 p-3"
            >
              <ReelStage id={reel.id} />
              <div className="p-3 text-white">
                <h4 className="text-base font-semibold">{reel.title}</h4>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-xs leading-5 text-zinc-300">
                  {reel.script}
                </pre>
                <div className="mt-4 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => void copy(`roteiro-${reel.id}`, reel.script)}
                    className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950"
                  >
                    {copied === `roteiro-${reel.id}`
                      ? "Roteiro copiado"
                      : "📋 Copiar Roteiro"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecord(reel)}
                    className="rounded-full border border-white/20 px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    🎬 Abrir Demo 4K em Tela Cheia para Gravar a Tela
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {record ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black">
          <button
            type="button"
            onClick={() => setRecord(null)}
            className="absolute right-4 top-4 z-10 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white"
          >
            Fechar
          </button>
          <div className="h-[100dvh] w-[min(100vw,calc(100dvh*9/16))]">
            <ReelStage id={record.id} large />
          </div>
        </div>
      ) : null}

      <style>{`
        @keyframes reel-pan {
          0% { transform: scale(1.15) translateY(4%); }
          100% { transform: scale(1.15) translateY(-8%); }
        }
        @keyframes reel-in {
          0%, 100% { transform: translateY(-16px); opacity: 0; }
          20%, 80% { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </section>
  );
}

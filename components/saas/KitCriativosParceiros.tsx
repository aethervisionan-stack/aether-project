"use client";

import { Check, Copy, Download } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const W = 1080;
const H = 1920;

type CardSpec = {
  id: string;
  file: string;
  kicker: string;
  title: string;
  line: string;
  from: string;
  to: string;
  ink: string;
  accent: string;
};

const CARDS: CardSpec[] = [
  {
    id: "apps",
    file: "myn-pare-de-perder-27.png",
    kicker: "DOR DOS APPS",
    title: "Pare de perder ~27% por pedido",
    line: "Tenha sua loja 4K com 0% de comissão",
    from: "#3f0d12",
    to: "#111111",
    ink: "#fff7f7",
    accent: "#fb7185",
  },
  {
    id: "pix",
    file: "myn-pix-na-hora.png",
    kicker: "PIX NA HORA",
    title: "Cliente pede no seu link",
    line: "e o Pix cai direto na sua conta na hora",
    from: "#052e1a",
    to: "#111111",
    ink: "#f0fdf4",
    accent: "#4ade80",
  },
  {
    id: "agenda",
    file: "myn-agenda-servicos.png",
    kicker: "AGENDA DE SERVIÇOS",
    title: "Salão, Barbearia e Manicure",
    line: "Agenda automática no WhatsApp",
    from: "#2e1064",
    to: "#111111",
    ink: "#faf5ff",
    accent: "#c4b5fd",
  },
  {
    id: "oferta",
    file: "myn-oferta-do-parceiro.png",
    kicker: "OFERTA RELÂMPAGO",
    title: "Sua loja 4K pronta hoje",
    line: "0% de comissão · R$ 70/mês",
    from: "#18181b",
    to: "#3f3f46",
    ink: "#fafafa",
    accent: "#fde68a",
  },
];

const ROTEIROS = [
  {
    id: "roteiro-apps",
    titulo: "1 · A taxa que come o lucro",
    texto:
      "GANCHO (3s): “Você sabia que o app fica com quase 27% de cada pedido?”\n\n" +
      "DEMONSTRAÇÃO: Abre a prévia 4K da M Y N no celular, mostra o cardápio, o fundo em movimento e o botão de pedir.\n\n" +
      "CHAMADA: “Loja própria, 0% de comissão, R$ 70 por mês. O link está na bio — eu monto a sua hoje.”\n\n" +
      "LEGENDA: Pare de entregar 27% do pedido. Loja 4K com Pix direto. Link na bio.",
  },
  {
    id: "roteiro-pix",
    titulo: "2 · O Pix cai na hora",
    texto:
      "GANCHO (3s): “O cliente pediu. O Pix caiu na sua conta. Sem esperar o app.”\n\n" +
      "DEMONSTRAÇÃO: Mostra o checkout da loja, o QR Code Pix e a mensagem de pedido no WhatsApp.\n\n" +
      "CHAMADA: “Isso é a M Y N. Eu gero o link da sua loja agora. Chama no direct.”\n\n" +
      "LEGENDA: Pedido no seu link. Pix na sua conta. Sem comissão. Link na bio.",
  },
  {
    id: "roteiro-agenda",
    titulo: "3 · Agenda do salão",
    texto:
      "GANCHO (3s): “Salão, barbearia e manicure ainda anotando horário no caderno?”\n\n" +
      "DEMONSTRAÇÃO: Abre a agenda da prévia, escolhe um horário e mostra a confirmação no WhatsApp.\n\n" +
      "CHAMADA: “Agenda automática no seu site. Eu deixo pronta hoje. Link na bio.”\n\n" +
      "LEGENDA: Agenda no WhatsApp, sem app no meio. Salão, barba e unha. Link na bio.",
  },
  {
    id: "roteiro-oferta",
    titulo: "4 · Fecha hoje",
    texto:
      "GANCHO (3s): “Hoje eu monto sua loja 4K e você começa a vender no próprio link.”\n\n" +
      "DEMONSTRAÇÃO: Grava a tela do celular passando pela prévia — banner, cardápio e botão de publicar.\n\n" +
      "CHAMADA: “Clica no meu link, escolhe o nicho e me chama. A gente publica no mesmo dia.”\n\n" +
      "LEGENDA: Loja 4K no ar hoje. 0% de comissão. Meu link está na bio e no card.",
  },
];

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function paintCard(
  ctx: CanvasRenderingContext2D,
  card: CardSpec,
  referralLink: string,
) {
  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, card.from);
  gradient.addColorStop(1, card.to);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = card.accent;
  ctx.fillRect(0, 0, 28, H);

  ctx.fillStyle = card.ink;
  ctx.font = "700 42px Arial, sans-serif";
  ctx.fillText("M Y N", 88, 180);
  ctx.fillStyle = card.accent;
  ctx.font = "700 36px Arial, sans-serif";
  ctx.fillText(card.kicker, 88, 250);

  ctx.fillStyle = card.ink;
  ctx.font = "800 92px Arial, sans-serif";
  const titleLines = wrapLines(ctx, card.title, 900);
  titleLines.forEach((line, index) => {
    ctx.fillText(line, 88, 460 + index * 110);
  });

  ctx.font = "600 48px Arial, sans-serif";
  const bodyLines = wrapLines(ctx, card.line, 900);
  const bodyTop = 460 + titleLines.length * 110 + 40;
  bodyLines.forEach((line, index) => {
    ctx.fillText(line, 88, bodyTop + index * 68);
  });

  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(88, 1500, 900, 220);
  ctx.fillStyle = card.ink;
  ctx.font = "700 40px Arial, sans-serif";
  ctx.fillText(card.id === "oferta" ? "Seu link de indicação" : "mynewstore.com.br", 120, 1580);
  ctx.font = "600 32px Arial, sans-serif";
  const footer =
    card.id === "oferta"
      ? referralLink || "https://www.mynewstore.com.br"
      : "Loja 4K · Pix direto · 0% de comissão";
  const footerLines = wrapLines(ctx, footer, 840);
  footerLines.slice(0, 2).forEach((line, index) => {
    ctx.fillText(line, 120, 1640 + index * 44);
  });
}

function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, "image/png");
}

function CardCanvas({
  card,
  referralLink,
}: {
  card: CardSpec;
  referralLink: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    paintCard(ctx, card, referralLink);
  }, [card, referralLink]);
  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      className="w-full rounded-2xl bg-zinc-950"
      style={{ aspectRatio: "9 / 16" }}
    />
  );
}

export function KitCriativosParceiros({
  referralLink = "",
  codigo = "",
}: {
  referralLink?: string;
  codigo?: string;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const link =
    referralLink ||
    (codigo
      ? `https://www.mynewstore.com.br/?ref=${encodeURIComponent(codigo)}`
      : "https://www.mynewstore.com.br");

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied((current) => (current === id ? null : current)), 1600);
    } catch {
      setCopied(null);
    }
  }

  return (
    <section className="space-y-8">
      <div className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="text-[1.25rem] font-semibold text-zinc-950">
          Kit de Vídeos e Criativos Prontos
        </h2>
        <p className="mt-1 text-[14px] font-semibold text-zinc-950">
          4 cards para Stories, Reels e WhatsApp. A imagem nasce aqui — sem link quebrado.
          {codigo ? ` Seu código: ${codigo}.` : ""}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CARDS.map((card) => (
          <article key={card.id} className="rounded-3xl border border-zinc-200 bg-white p-3">
            <CardCanvas card={card} referralLink={link} />
            <button
              type="button"
              onClick={() => {
                const canvas = document.createElement("canvas");
                canvas.width = W;
                canvas.height = H;
                const ctx = canvas.getContext("2d");
                if (!ctx) return;
                paintCard(ctx, card, link);
                downloadCanvas(canvas, card.file);
              }}
              className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-3 text-[13px] font-semibold text-white"
            >
              <Download className="size-4" aria-hidden />
              Baixar Imagem Pronta (PNG)
            </button>
          </article>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="text-[1.05rem] font-semibold text-zinc-950">
          Roteiros curtos para gravar hoje
        </h3>
        <div className="grid gap-3 lg:grid-cols-2">
          {ROTEIROS.map((item) => {
            const full = `${item.texto}\n\nLINK: ${link}`;
            return (
              <article key={item.id} className="rounded-3xl border border-zinc-200 bg-white p-4">
                <h4 className="text-[15px] font-semibold text-zinc-950">{item.titulo}</h4>
                <pre className="mt-3 whitespace-pre-wrap font-sans text-[13px] font-semibold leading-relaxed text-zinc-950">
                  {item.texto}
                </pre>
                <button
                  type="button"
                  onClick={() => void copyText(item.id, full)}
                  className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 hover:bg-zinc-100"
                >
                  {copied === item.id ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    <Copy className="size-4" aria-hidden />
                  )}
                  {copied === item.id ? "Roteiro copiado" : "Copiar Roteiro & Legenda"}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toDataURL } from "qrcode";

const CARD_W = 1200;
const CARD_H = 750;
const EMERALD = "#10B981";

type CardTheme = "dark" | "light";

function publicStoreUrl(slug: string, fallback: string): string {
  const clean = slug.trim();
  if (clean) {
    return `https://www.mynewstore.com.br/loja/${encodeURIComponent(clean)}`;
  }
  return fallback.trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function ellipsis(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  const value = text.trim();
  if (ctx.measureText(value).width <= maxWidth) return value;
  let cut = value;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut.trimEnd()}…`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("QR"));
    image.src = src;
  });
}

function fillPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  options: { fill: string; color: string; font: string; padX?: number; height?: number },
) {
  ctx.font = options.font;
  const padX = options.padX ?? 18;
  const height = options.height ?? 36;
  const width = ctx.measureText(text).width + padX * 2;
  ctx.fillStyle = options.fill;
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.fill();
  ctx.fillStyle = options.color;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + padX, y + height / 2 + 1);
  ctx.textBaseline = "alphabetic";
  return { width, height };
}

async function drawCard(
  canvas: HTMLCanvasElement,
  input: {
    storeName: string;
    offer: string;
    coupon: string;
    url: string;
    theme: CardTheme;
  },
): Promise<string> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const dark = input.theme === "dark";
  const ink = dark ? "#F4F4F5" : "#18181B";
  const muted = dark ? "#A1A1AA" : "#3F3F46";

  const background = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  if (dark) {
    background.addColorStop(0, "#09090B");
    background.addColorStop(1, "#071A14");
  } else {
    background.addColorStop(0, "#FFFFFF");
    background.addColorStop(1, "#F4F7F5");
  }
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.save();
  ctx.strokeStyle = dark ? "rgba(16,185,129,0.16)" : "rgba(16,185,129,0.22)";
  ctx.lineWidth = 1;
  const step = dark ? 40 : 56;
  for (let x = 0; x <= CARD_W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, CARD_H);
    ctx.stroke();
  }
  for (let y = 0; y <= CARD_H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(CARD_W, y + 0.5);
    ctx.stroke();
  }
  ctx.strokeStyle = dark ? "rgba(16,185,129,0.28)" : "rgba(16,185,129,0.35)";
  ctx.beginPath();
  ctx.moveTo(70, 48);
  ctx.lineTo(210, 48);
  ctx.moveTo(48, 70);
  ctx.lineTo(48, 190);
  ctx.moveTo(CARD_W - 70, CARD_H - 48);
  ctx.lineTo(CARD_W - 230, CARD_H - 48);
  ctx.moveTo(CARD_W - 48, CARD_H - 70);
  ctx.lineTo(CARD_W - 48, CARD_H - 210);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  if (dark) {
    ctx.shadowColor = "rgba(16,185,129,0.55)";
    ctx.shadowBlur = 16;
  }
  ctx.strokeStyle = EMERALD;
  ctx.lineWidth = dark ? 3 : 2;
  roundRect(ctx, 22, 22, CARD_W - 44, CARD_H - 44, 28);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = dark ? "rgba(16,185,129,0.45)" : EMERALD;
  roundRect(ctx, 32, 32, CARD_W - 64, CARD_H - 64, 22);
  ctx.stroke();
  ctx.restore();

  const qrData = await toDataURL(input.url, {
    errorCorrectionLevel: "H",
    margin: 2,
    width: 520,
    color: { dark: "#000000", light: "#ffffff" },
  });
  const qr = await loadImage(qrData);

  const qrBox = 292;
  const qrX = 858;
  const qrY = 168;
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, qrX, qrY, qrBox, qrBox, 28);
  ctx.fill();
  const pad = 22;
  ctx.drawImage(qr, qrX + pad, qrY + pad, qrBox - pad * 2, qrBox - pad * 2);

  ctx.fillStyle = dark ? "#D4D4D8" : "#3F3F46";
  ctx.font = "700 15px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("ESCANEIE PARA PEDIR", qrX + qrBox / 2, qrY - 28);

  const scanLabel = "APONTE A CÂMERA DO CELULAR";
  ctx.font = "700 13px Arial, Helvetica, sans-serif";
  const scanW = ctx.measureText(scanLabel).width + 28;
  const scanX = qrX + (qrBox - scanW) / 2;
  const scanY = qrY + qrBox + 18;
  ctx.textAlign = "left";
  fillPill(ctx, scanX, scanY, scanLabel, {
    fill: EMERALD,
    color: "#052E22",
    font: "700 13px Arial, Helvetica, sans-serif",
    padX: 14,
    height: 32,
  });

  ctx.fillStyle = muted;
  ctx.font = "500 14px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Acesse nosso cardápio oficial", qrX + qrBox / 2, scanY + 58);
  ctx.textAlign = "left";

  fillPill(ctx, 58, 58, "CLIENTE VIP · PEDIDO DIRETO", {
    fill: EMERALD,
    color: "#052E22",
    font: "700 14px Arial, Helvetica, sans-serif",
    padX: 16,
    height: 34,
  });

  ctx.fillStyle = ink;
  ctx.font = "800 52px Arial, Helvetica, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText("DESCONTO VIP", 58, 112);
  ctx.fillStyle = EMERALD;
  ctx.fillText("NO PRÓXIMO PEDIDO", 58, 172);

  ctx.fillStyle = muted;
  ctx.font = "500 18px Arial, Helvetica, sans-serif";
  ctx.fillText("Aproveite ofertas exclusivas sem as taxas dos aplicativos", 58, 242);

  const boxX = 58;
  const boxY = 286;
  const boxW = 760;
  const boxH = 248;
  ctx.fillStyle = dark ? "rgba(0,0,0,0.42)" : "rgba(255,255,255,0.92)";
  roundRect(ctx, boxX, boxY, boxW, boxH, 22);
  ctx.fill();
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.08)" : "rgba(16,185,129,0.35)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, boxX, boxY, boxW, boxH, 22);
  ctx.stroke();

  ctx.fillStyle = muted;
  ctx.font = "700 13px Arial, Helvetica, sans-serif";
  ctx.fillText("SEU BENEFÍCIO EXCLUSIVO:", boxX + 28, boxY + 26);

  const offer = (input.offer || "15% OFF + FRETE GRÁTIS").trim().toUpperCase();
  ctx.fillStyle = ink;
  ctx.font = "800 36px Arial, Helvetica, sans-serif";
  ctx.fillText(ellipsis(ctx, offer, boxW - 56), boxX + 28, boxY + 58);

  const coupon = (input.coupon || "").trim().toUpperCase();
  let afterOffer = boxY + 118;
  if (coupon) {
    fillPill(ctx, boxX + 28, afterOffer, `CUPOM: ${coupon}`, {
      fill: dark ? "rgba(16,185,129,0.16)" : "#ECFDF5",
      color: dark ? EMERALD : "#047857",
      font: "700 16px Arial, Helvetica, sans-serif",
      padX: 14,
      height: 34,
    });
    afterOffer += 52;
  }

  const store = (input.storeName || "Sua loja").trim().toUpperCase();
  ctx.fillStyle = muted;
  ctx.font = "700 18px Arial, Helvetica, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText(
    ellipsis(ctx, `[ ${store} ]`, boxW - 56),
    boxX + 28,
    Math.min(afterOffer, boxY + boxH - 42),
  );

  ctx.fillStyle = muted;
  ctx.font = "500 16px Arial, Helvetica, sans-serif";
  ctx.fillText("Peça direto no nosso site oficial com pagamento rápido no Pix!", 58, 656);

  ctx.fillStyle = dark ? "#71717A" : "#52525B";
  ctx.font = "500 14px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Tecnologia MYNEWSTORE · mynewstore.com.br", CARD_W / 2, 694);
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}

export function CartaoSacolaGenerator({
  storeName,
  storeSlug,
  fallbackUrl,
}: {
  storeName: string;
  storeSlug: string;
  fallbackUrl: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [offer, setOffer] = useState("15% OFF + FRETE GRÁTIS");
  const [coupon, setCoupon] = useState("VIP15");
  const [theme, setTheme] = useState<CardTheme>("dark");
  const [png, setPng] = useState("");
  const [error, setError] = useState<string | null>(null);
  const url = useMemo(
    () => publicStoreUrl(storeSlug, fallbackUrl),
    [storeSlug, fallbackUrl],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !url) return;
    let cancelled = false;
    setError(null);
    void drawCard(canvas, { storeName, offer, coupon, url, theme })
      .then((next) => {
        if (!cancelled) setPng(next);
      })
      .catch(() => {
        if (!cancelled) {
          setPng("");
          setError("Não foi possível montar o cartão agora.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [storeName, offer, coupon, url, theme]);

  function download() {
    if (!png) return;
    const link = document.createElement("a");
    const name = storeSlug.trim() || "loja";
    link.href = png;
    link.download = `cartao-sacola-${name}.png`;
    link.click();
  }

  function printSheet() {
    if (!png) return;
    const win = window.open("", "_blank");
    if (!win) {
      setError("Permita pop-ups neste site para imprimir a folha.");
      return;
    }
    const title = escapeHtml(storeName || "Cartão de sacola");
    const cards = Array.from({ length: 6 }, () => `<img src="${png}" alt="" />`).join("");
    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Cartões de sacola — ${title}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; background: #fff; }
    .sheet {
      display: grid;
      grid-template-columns: 1fr 1fr;
      grid-template-rows: 1fr 1fr 1fr;
      gap: 4mm;
      height: 281mm;
    }
    img { width: 100%; height: 100%; object-fit: contain; }
    @media print {
      body { margin: 0; }
      .sheet { height: 100vh; gap: 4mm; }
    }
  </style>
</head>
<body>
  <div class="sheet">${cards}</div>
</body>
</html>`);
    win.document.close();
    window.setTimeout(() => {
      win.focus();
      win.print();
    }, 250);
  }

  return (
    <section className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
      <h3 className="text-[15px] font-semibold text-zinc-950">
        Cartãozinho de sacola
      </h3>
      <p className="mt-1 text-[14px] font-semibold leading-relaxed text-zinc-950">
        Coloque dentro da embalagem. O QR abre a loja oficial e tira o cliente do app.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-[13px] font-semibold text-zinc-950">
          Oferta do cartão
          <input
            value={offer}
            onChange={(event) => setOffer(event.target.value.slice(0, 80))}
            placeholder="15% OFF + FRETE GRÁTIS"
            className="mt-1 h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 text-base font-medium text-zinc-950 outline-none focus:border-zinc-950"
          />
        </label>
        <label className="block text-[13px] font-semibold text-zinc-950">
          Código do cupom
          <input
            value={coupon}
            onChange={(event) => setCoupon(event.target.value.slice(0, 24))}
            placeholder="VIP15"
            className="mt-1 h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 text-base font-medium text-zinc-950 outline-none focus:border-zinc-950"
          />
        </label>
      </div>

      <p className="mt-3 break-all text-[12px] font-semibold text-zinc-600">
        {url
          ? `QR Code: ${url}`
          : "Esta loja ainda não tem endereço público para o QR Code."}
      </p>

      <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950">
        <canvas ref={canvasRef} className="h-auto w-full" />
      </div>

      {error ? (
        <p className="mt-3 text-[13px] font-semibold text-red-800">{error}</p>
      ) : null}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={() => setTheme("dark")}
          className={`inline-flex min-h-11 w-full items-center justify-center sm:w-auto rounded-full px-4 text-[13px] font-semibold ${
            theme === "dark"
              ? "bg-zinc-950 text-white"
              : "border border-zinc-300 bg-white text-zinc-950"
          }`}
        >
          🌑 Tema Escuro VIP
        </button>
        <button
          type="button"
          onClick={() => setTheme("light")}
          className={`inline-flex min-h-11 w-full items-center justify-center sm:w-auto rounded-full px-4 text-[13px] font-semibold ${
            theme === "light"
              ? "bg-zinc-950 text-white"
              : "border border-zinc-300 bg-white text-zinc-950"
          }`}
        >
          ☀️ Tema Claro (Economia de Tinta)
        </button>
        <button
          type="button"
          onClick={download}
          disabled={!png}
          className="inline-flex min-h-11 w-full items-center justify-center sm:w-auto rounded-full bg-emerald-600 px-4 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          ⬇️ Baixar Cartão (PNG)
        </button>
        <button
          type="button"
          onClick={printSheet}
          disabled={!png}
          className="inline-flex min-h-11 w-full items-center justify-center sm:w-auto rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 disabled:opacity-40"
        >
          🖨️ Imprimir Folha (6 Cartões por Página)
        </button>
      </div>
    </section>
  );
}

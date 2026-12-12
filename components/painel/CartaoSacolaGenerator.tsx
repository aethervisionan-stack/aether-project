"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toDataURL } from "qrcode";

const CARD_W = 1600;
const CARD_H = 1000;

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

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || maxLines < 1) return [];
  const lines: string[] = [];
  let current = "";
  let index = 0;
  while (index < words.length && lines.length < maxLines) {
    const word = words[index];
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !current) {
      current = next;
      index += 1;
      continue;
    }
    lines.push(current);
    current = "";
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (index < words.length && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("QR"));
    image.src = src;
  });
}

async function drawCard(
  canvas: HTMLCanvasElement,
  input: { storeName: string; offer: string; coupon: string; url: string },
): Promise<string> {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 0, CARD_W, 18);
  ctx.fillRect(0, CARD_H - 18, CARD_W, 18);
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 40, CARD_W - 72, CARD_H - 80);

  const qrUrl = await toDataURL(input.url, {
    errorCorrectionLevel: "H",
    margin: 1,
    width: 640,
    color: { dark: "#000000", light: "#ffffff" },
  });
  const qr = await loadImage(qrUrl);
  const qrSize = 430;
  const qrX = CARD_W - 96 - qrSize;
  const qrY = 150;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(qrX - 16, qrY - 16, qrSize + 32, qrSize + 32);
  ctx.drawImage(qr, qrX, qrY, qrSize, qrSize);

  const textWidth = qrX - 120;
  const store = (input.storeName || "Sua loja").trim();
  ctx.fillStyle = "#111111";
  ctx.textBaseline = "top";
  ctx.font = "700 58px Arial, Helvetica, sans-serif";
  const storeLines = wrapLines(ctx, store, textWidth, 2);
  storeLines.forEach((line, i) => {
    ctx.fillText(line, 72, 78 + i * 68);
  });

  const offer = (input.offer || "Peça de novo no nosso site").trim();
  let offerSize = 76;
  let offerLines: string[] = [];
  while (offerSize >= 42) {
    ctx.font = `700 ${offerSize}px Arial, Helvetica, sans-serif`;
    offerLines = wrapLines(ctx, offer, textWidth, 3);
    const tooWide = offerLines.some((line) => ctx.measureText(line).width > textWidth);
    if (!tooWide) break;
    offerSize -= 4;
  }
  ctx.fillStyle = "#111111";
  offerLines.forEach((line, i) => {
    ctx.fillText(line, 72, 250 + i * (offerSize + 8));
  });

  let cursor = 250 + offerLines.length * (offerSize + 8) + 18;
  const coupon = input.coupon.trim();
  if (coupon) {
    ctx.font = "700 42px Arial, Helvetica, sans-serif";
    const label = `CUPOM  ${coupon.toUpperCase()}`;
    const boxW = Math.min(textWidth, ctx.measureText(label).width + 48);
    ctx.strokeStyle = "#111111";
    ctx.lineWidth = 3;
    ctx.strokeRect(72, cursor, boxW, 72);
    ctx.fillStyle = "#111111";
    ctx.fillText(label, 96, cursor + 16);
    cursor += 96;
  }

  ctx.font = "600 30px Arial, Helvetica, sans-serif";
  const caption = wrapLines(
    ctx,
    "Peça direto no nosso site oficial apontando a câmera do celular!",
    textWidth,
    3,
  );
  caption.forEach((line, i) => {
    ctx.fillText(line, 72, Math.min(cursor, 820) + i * 40);
  });

  ctx.font = "500 24px Arial, Helvetica, sans-serif";
  const shown = input.url.replace(/^https:\/\//, "");
  const urlLine = wrapLines(ctx, shown, CARD_W - 160, 1)[0] || shown;
  ctx.fillText(urlLine, 72, 910);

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
  const [offer, setOffer] = useState("15% OFF no próximo pedido");
  const [coupon, setCoupon] = useState("VIP15");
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
    void drawCard(canvas, { storeName, offer, coupon, url })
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
  }, [storeName, offer, coupon, url]);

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
            placeholder="15% OFF no próximo pedido"
            className="mt-1 h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-zinc-950 outline-none focus:border-zinc-950"
          />
        </label>
        <label className="block text-[13px] font-semibold text-zinc-950">
          Código do cupom
          <input
            value={coupon}
            onChange={(event) => setCoupon(event.target.value.slice(0, 24))}
            placeholder="VIP15"
            className="mt-1 h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-zinc-950 outline-none focus:border-zinc-950"
          />
        </label>
      </div>

      <p className="mt-3 break-all text-[12px] font-semibold text-zinc-600">
        {url
          ? `QR Code: ${url}`
          : "Esta loja ainda não tem endereço público para o QR Code."}
      </p>

      <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50">
        <canvas ref={canvasRef} className="h-auto w-full" />
      </div>

      {error ? (
        <p className="mt-3 text-[13px] font-semibold text-red-800">{error}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={download}
          disabled={!png}
          className="inline-flex h-10 items-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          ⬇️ Baixar Cartão (PNG)
        </button>
        <button
          type="button"
          onClick={printSheet}
          disabled={!png}
          className="inline-flex h-10 items-center rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950 disabled:opacity-40"
        >
          🖨️ Imprimir Folha (6 Cartões por Página)
        </button>
      </div>
    </section>
  );
}

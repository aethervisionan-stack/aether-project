"use client";

import { useEffect, useState } from "react";

type Props = {
  id: string;
  headline: string;
  subtitulo: string;
  oferta: string;
  formato: "9:16" | "1:1";
  foto4kUrl: string;
  link?: string;
  legenda?: string;
};

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, limit: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, limit);
}

function loadFoto(url: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function paint(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: Props,
  foto: HTMLImageElement | null,
) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#09090B";
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.5, height * 0.22, 40, width * 0.5, height * 0.35, width * 0.75);
  glow.addColorStop(0, "rgba(16,185,129,0.45)");
  glow.addColorStop(1, "rgba(16,185,129,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const vertical = input.formato !== "1:1";
  const pad = 72;
  ctx.fillStyle = "#10B981";
  ctx.font = "700 28px Arial";
  ctx.fillText("M Y N", pad, vertical ? 88 : 72);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = vertical ? "800 58px Arial" : "800 46px Arial";
  const titulo = wrap(ctx, input.headline, width - pad * 2, 3);
  let y = vertical ? 170 : 130;
  for (const line of titulo) {
    ctx.fillText(line, pad, y);
    y += vertical ? 68 : 54;
  }

  ctx.fillStyle = "#D4D4D8";
  ctx.font = vertical ? "500 30px Arial" : "500 24px Arial";
  const sub = wrap(ctx, input.subtitulo, width - pad * 2, 2);
  y += 8;
  for (const line of sub) {
    ctx.fillText(line, pad, y);
    y += vertical ? 40 : 32;
  }

  ctx.fillStyle = "#10B981";
  ctx.font = vertical ? "800 40px Arial" : "800 32px Arial";
  ctx.fillText(input.oferta, pad, y + 28);

  const phoneW = vertical ? 460 : 300;
  const phoneH = vertical ? 940 : 600;
  const phoneX = (width - phoneW) / 2;
  const phoneY = vertical ? 560 : 400;
  ctx.fillStyle = "#18181B";
  ctx.beginPath();
  ctx.roundRect(phoneX, phoneY, phoneW, phoneH, 48);
  ctx.fill();
  ctx.strokeStyle = "#3F3F46";
  ctx.lineWidth = 8;
  ctx.stroke();

  const screenX = phoneX + 22;
  const screenY = phoneY + 22;
  const screenW = phoneW - 44;
  const screenH = phoneH - 44;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(screenX, screenY, screenW, screenH, 36);
  ctx.clip();
  if (foto) {
    const scale = Math.max(screenW / foto.width, screenH / foto.height);
    const dw = foto.width * scale;
    const dh = foto.height * scale;
    ctx.drawImage(foto, screenX + (screenW - dw) / 2, screenY + (screenH - dh) / 2, dw, dh);
  } else {
    const plate = ctx.createLinearGradient(screenX, screenY, screenX, screenY + screenH);
    plate.addColorStop(0, "#064E3B");
    plate.addColorStop(1, "#09090B");
    ctx.fillStyle = plate;
    ctx.fillRect(screenX, screenY, screenW, screenH);
  }
  ctx.restore();

  ctx.fillStyle = "#09090B";
  const notchW = 120;
  ctx.beginPath();
  ctx.roundRect(phoneX + (phoneW - notchW) / 2, phoneY + 32, notchW, 22, 12);
  ctx.fill();

  const seal = "0% COMISSÃO · PIX DIRETO NA CONTA";
  ctx.font = "700 22px Arial";
  const sealW = ctx.measureText(seal).width + 48;
  const sealX = (width - sealW) / 2;
  const sealY = phoneY + phoneH + (vertical ? 36 : 24);
  ctx.fillStyle = "#052E24";
  ctx.beginPath();
  ctx.roundRect(sealX, sealY, sealW, 54, 27);
  ctx.fill();
  ctx.strokeStyle = "#10B981";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillText(seal, sealX + 24, sealY + 35);

  const rodape = (input.link || "https://mynewstore.com.br").replace(/^https?:\/\//, "");
  ctx.fillStyle = "#A1A1AA";
  ctx.font = "600 20px Arial";
  ctx.fillText(rodape.slice(0, 42), pad, height - 48);
}

export function AffiliateStudioCanvas(props: Props) {
  const [png, setPng] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancel = false;
    const width = 1080;
    const height = props.formato === "1:1" ? 1080 : 1920;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    void (async () => {
      const foto = await loadFoto(props.foto4kUrl);
      if (cancel) return;
      paint(ctx, width, height, props, foto);
      try {
        const url = canvas.toDataURL("image/png");
        if (!cancel) setPng(url);
      } catch {
        paint(ctx, width, height, props, null);
        if (!cancel) setPng(canvas.toDataURL("image/png"));
      }
    })();

    return () => {
      cancel = true;
    };
  }, [props.id, props.headline, props.subtitulo, props.oferta, props.formato, props.foto4kUrl, props.link]);

  function baixar() {
    if (!png) return;
    const a = document.createElement("a");
    a.href = png;
    a.download = `myn-arte-4k-${props.id}.png`;
    a.click();
  }

  return (
    <div className="space-y-3">
      {png ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={png} alt={props.headline} className="w-full max-w-sm rounded-2xl bg-zinc-950" />
      ) : (
        <p className="text-sm text-zinc-500">Montando a arte 4K…</p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={baixar}
          disabled={!png}
          className="rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          ⬇️ Baixar Arte 4K (PNG)
        </button>
        <button
          type="button"
          onClick={() => {
            const texto = props.legenda || props.headline;
            void navigator.clipboard.writeText(texto).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            }).catch(() => undefined);
          }}
          className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900"
        >
          {copied ? "Legenda copiada" : "📋 Copiar Legenda com Meu Link"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(props.legenda || props.headline)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-center text-xs font-semibold text-zinc-900"
        >
          📲 Compartilhar no WhatsApp
        </a>
      </div>
    </div>
  );
}

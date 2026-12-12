export const STORY = { w: 1080, h: 1920 };
export const FEED = { w: 1080, h: 1350 };

export const BURGER_4K =
  "https://images.unsplash.com/photo-1499028344343-cd173ffc68a9?auto=format&fit=crop&w=1920&q=90&fm=jpg";
export const SALON_4K =
  "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1920&q=90&fm=jpg";
export const BARBER_4K =
  "https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1920&q=90&fm=jpg";

export type AdKind = "lucro" | "pix" | "agenda" | "vip";
export type AdSize = { w: number; h: number };

export type AdAssets = {
  burger: HTMLImageElement | null;
  salon: HTMLImageElement | null;
  barber: HTMLImageElement | null;
};

export type AdCopy = {
  link: string;
  price: string;
};

export function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  max: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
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
  return lines;
}

function cover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function drawPhone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  img: HTMLImageElement | null,
  seal: string,
) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  roundRect(ctx, x, y, w, h, 54);
  ctx.fillStyle = "#18181b";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#3f3f46";
  ctx.stroke();

  const pad = 16;
  ctx.save();
  roundRect(ctx, x + pad, y + pad, w - pad * 2, h - pad * 2, 40);
  ctx.clip();
  if (img) {
    cover(ctx, img, x + pad, y + pad, w - pad * 2, h - pad * 2);
  } else {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, "#3f2a1d");
    g.addColorStop(1, "#09090b");
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  }
  const shade = ctx.createLinearGradient(x, y + h * 0.45, x, y + h);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.72)");
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  ctx.fillStyle = "#09090b";
  roundRect(ctx, x + w / 2 - 70, y + 26, 140, 28, 14);
  ctx.fill();

  ctx.font = "700 22px Arial, sans-serif";
  const sealW = Math.min(w - 64, ctx.measureText(seal).width + 36);
  const sealX = x + (w - sealW) / 2;
  const sealY = y + h - 78;
  roundRect(ctx, sealX, sealY, sealW, 46, 23);
  ctx.fillStyle = "#052e16";
  ctx.fill();
  ctx.fillStyle = "#4ade80";
  ctx.textAlign = "center";
  ctx.fillText(seal, x + w / 2, sealY + 31);
  ctx.textAlign = "left";
  ctx.restore();
}

function headline(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  max: number,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px Georgia, "Times New Roman", serif`;
  const lines = wrap(ctx, text, max);
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * (size + 8)));
  return y + lines.length * (size + 8);
}

export function drawAd(
  ctx: CanvasRenderingContext2D,
  kind: AdKind,
  size: AdSize,
  assets: AdAssets,
  copy: AdCopy,
) {
  const { w, h } = size;
  const story = h >= 1800;
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#09090B";
  ctx.fillRect(0, 0, w, h);

  if (kind === "lucro") {
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.22, 40, w * 0.5, h * 0.3, w * 0.7);
    glow.addColorStop(0, "rgba(16,185,129,0.45)");
    glow.addColorStop(1, "rgba(9,9,11,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#a7f3d0";
    ctx.font = "700 28px Arial, sans-serif";
    ctx.fillText("M Y N  ·  DELIVERY", 72, story ? 140 : 110);
    const after = headline(
      ctx,
      "27% DO SEU LUCRO ESTÁ INDO EMBORA",
      72,
      story ? 280 : 210,
      w - 144,
      story ? 84 : 68,
      "#fafafa",
    );
    drawPhone(
      ctx,
      (w - (story ? 560 : 480)) / 2,
      after + (story ? 40 : 24),
      story ? 560 : 480,
      story ? 980 : 640,
      assets.burger,
      "0% DE COMISSÃO · PIX DIRETO",
    );
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "600 32px Arial, sans-serif";
    ctx.fillText("Sua loja pronta em 2 min  ·  M Y N", 72, h - 80);
    return;
  }

  if (kind === "pix") {
    const glow = ctx.createRadialGradient(w * 0.8, h * 0.15, 20, w * 0.7, h * 0.2, w);
    glow.addColorStop(0, "rgba(52,211,153,0.28)");
    glow.addColorStop(1, "rgba(9,9,11,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#a7f3d0";
    ctx.font = "700 28px Arial, sans-serif";
    ctx.fillText("PIX DIRETO", 72, story ? 150 : 110);
    const after = headline(
      ctx,
      "VENDEU, CAIU NO SEU PIX NA HORA",
      72,
      story ? 300 : 220,
      w - 144,
      story ? 78 : 64,
      "#fafafa",
    );
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "600 36px Arial, sans-serif";
    const sub = wrap(ctx, "Sem esperar repasse e sem taxa escondida", w - 144);
    sub.forEach((line, i) => ctx.fillText(line, 72, after + 20 + i * 48));

    const cardY = story ? 860 : 620;
    roundRect(ctx, 72, cardY, w - 144, story ? 420 : 340, 36);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.arc(130, cardY + 78, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fafafa";
    ctx.font = "700 34px Arial, sans-serif";
    ctx.fillText("Pix recebido", 168, cardY + 88);
    ctx.font = "800 84px Georgia, serif";
    ctx.fillText("R$ 84,90", 120, cardY + (story ? 230 : 190));
    ctx.fillStyle = "#86efac";
    ctx.font = "700 32px Arial, sans-serif";
    ctx.fillText("Taxa M Y N: R$ 0,00", 120, cardY + (story ? 320 : 270));
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "600 28px Arial, sans-serif";
    ctx.fillText("Agora  ·  sua conta", 72, h - 80);
    return;
  }

  if (kind === "agenda") {
    const wash = ctx.createLinearGradient(0, 0, w, h);
    wash.addColorStop(0, "#1c1408");
    wash.addColorStop(0.5, "#09090B");
    wash.addColorStop(1, "#3a2a12");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#f5d48a";
    ctx.font = "700 28px Arial, sans-serif";
    ctx.fillText("BELEZA  ·  BARBEARIA  ·  ESTÉTICA", 72, story ? 140 : 100);
    const after = headline(
      ctx,
      "SUA AGENDA LOTADA SEM PAGAR COMISSÃO",
      72,
      story ? 270 : 190,
      w - 144,
      story ? 72 : 58,
      "#fafafa",
    );
    const phoneW = story ? 520 : 440;
    const phoneH = story ? 900 : 560;
    const px = (w - phoneW) / 2;
    const py = after + 16;
    drawPhone(ctx, px, py, phoneW, phoneH, assets.salon || assets.barber, "AGENDA ONLINE");
    const bubbleY = py + phoneH - 210;
    roundRect(ctx, px + 36, bubbleY, phoneW - 72, 110, 22);
    ctx.fillStyle = "rgba(9,9,11,0.82)";
    ctx.fill();
    ctx.fillStyle = "#fafafa";
    ctx.font = "700 24px Arial, sans-serif";
    ctx.fillText("WhatsApp", px + 56, bubbleY + 40);
    ctx.font = "600 22px Arial, sans-serif";
    ctx.fillStyle = "#e4e4e7";
    ctx.fillText("Horário confirmado · 15:30", px + 56, bubbleY + 76);
    ctx.fillStyle = "#f5d48a";
    ctx.font = "600 30px Arial, sans-serif";
    ctx.fillText("Confirmação automática no WhatsApp", 72, h - 80);
    return;
  }

  const gold = ctx.createRadialGradient(w * 0.5, h * 0.2, 20, w * 0.5, h * 0.35, w);
  gold.addColorStop(0, "rgba(245,212,138,0.28)");
  gold.addColorStop(1, "rgba(9,9,11,0)");
  ctx.fillStyle = gold;
  ctx.fillRect(0, 0, w, h);
  if (assets.barber) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    cover(ctx, assets.barber, 0, h * 0.35, w, h * 0.45);
    ctx.restore();
  }
  roundRect(ctx, 72, story ? 120 : 80, 560, 54, 27);
  ctx.fillStyle = "#f5d48a";
  ctx.fill();
  ctx.fillStyle = "#1c1408";
  ctx.font = "800 22px Arial, sans-serif";
  ctx.fillText("CONDIÇÃO ESPECIAL DE EXPANSÃO", 96, story ? 155 : 115);
  headline(ctx, "SUA LOJA 4K COM A MINHA CONDIÇÃO", 72, story ? 320 : 230, w - 144, story ? 72 : 58, "#fafafa");
  ctx.fillStyle = "#f5d48a";
  ctx.font = "800 64px Georgia, serif";
  ctx.fillText(copy.price, 72, story ? 760 : 560);
  ctx.fillStyle = "#e4e4e7";
  ctx.font = "600 32px Arial, sans-serif";
  ctx.fillText("depois R$ 70/mês  ·  0% de comissão", 72, story ? 830 : 620);
  roundRect(ctx, 72, story ? 980 : 720, w - 144, story ? 280 : 220, 28);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fill();
  ctx.strokeStyle = "rgba(245,212,138,0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#a1a1aa";
  ctx.font = "700 24px Arial, sans-serif";
  ctx.fillText("SEU LINK", 104, story ? 1040 : 770);
  ctx.fillStyle = "#fafafa";
  ctx.font = "700 34px Arial, sans-serif";
  const lines = wrap(ctx, copy.link || "www.mynewstore.com.br", w - 220);
  lines.slice(0, 3).forEach((line, i) => ctx.fillText(line, 104, (story ? 1100 : 820) + i * 46));
  ctx.fillStyle = "#f5d48a";
  ctx.font = "600 28px Arial, sans-serif";
  ctx.fillText("M Y N", 72, h - 72);
}

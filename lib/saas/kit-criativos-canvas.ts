/**
 * Canvas drawer for Kit Reels (1080×1920) — realistic phone mockup + storefront UI.
 * Images must be loaded with crossOrigin = "anonymous".
 */

import {
  KIT_CTA_URL,
  KIT_FEED_H,
  KIT_FEED_W,
  KIT_REEL_H,
  KIT_REEL_W,
  kitHexRgb,
  kitSceneAt,
  kitSceneProgress,
  type KitCreative,
} from "@/lib/saas/kit-criativos-parceiros";

export type KitDrawAssets = {
  photo: CanvasImageSource;
  logo?: CanvasImageSource | null;
  photoW: number;
  photoH: number;
  logoW?: number;
  logoH?: number;
};

function coverDraw(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  iw: number,
  ih: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1,
  panX = 0.5,
  panY = 0.5,
) {
  const scale = Math.max(dw / iw, dh / ih) * zoom;
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = Math.max(0, Math.min(iw - sw, (iw - sw) * panX));
  const sy = Math.max(0, Math.min(ih - sh, (ih - sh) * panY));
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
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

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function menuRows(item: KitCreative): [string, string][] {
  const proof = item.demo.socialProof.slice(0, 3);
  const fallback: [string, string][] = [
    [item.sceneLines[0], "HD · Pix"],
    [item.demo.nicheLabel, item.demo.eta],
    ["Canal próprio · 0% taxa", "Ativar"],
  ];
  if (proof.length >= 3) {
    return proof.map((p, i) => {
      const name = p
        .replace(/^(Ana|Carlos|Júlia|Marina|Pedro|Lia|Rafa|Bia|Theo|Carol|Diego|Nina|Paula|Helena|Mirela|Camila|Bruna|Paty)\s+/i, "")
        .replace(/^(pediu|finalizou|agendou|reservou|marcou)\s+/i, "")
        .replace(/\s+(agora|via Pix|·.*)$/i, "")
        .trim();
      const price =
        i === 0 ? "R$ 32" : i === 1 ? "R$ 28" : item.demo.eta.includes("min") ? "R$ 24" : "R$ 90";
      return [name || fallback[i][0], price] as [string, string];
    });
  }
  return fallback;
}

/** Phone shell geometry for 1080×1920 reels */
export const KIT_PHONE = {
  frameX: 168,
  frameY: 148,
  frameW: 744,
  frameH: 1584,
  bezel: 16,
  outerR: 72,
  innerR: 56,
  statusH: 52,
  homeIndicator: 22,
} as const;

function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  item: KitCreative,
  assets: KitDrawAssets,
  frame: number,
  width: number,
  height: number,
) {
  const [pr, pg, pb] = kitHexRgb(item.demo.brandColor);
  const t = kitSceneProgress(frame);
  const zoom = 1.12 + t * 0.06;
  coverDraw(
    ctx,
    assets.photo,
    assets.photoW,
    assets.photoH,
    0,
    0,
    width,
    height,
    zoom,
    0.5,
    0.42,
  );
  ctx.fillStyle = `rgba(${Math.round(pr * 0.12)},${Math.round(pg * 0.12)},${Math.round(pb * 0.12)},0.55)`;
  ctx.fillRect(0, 0, width, height);
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, "rgba(8,8,12,0.55)");
  g.addColorStop(0.45, "rgba(8,8,12,0.28)");
  g.addColorStop(1, "rgba(8,8,12,0.78)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

function drawPhoneShell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  outerR: number,
) {
  // Soft contact shadow
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 48;
  ctx.shadowOffsetY = 28;
  ctx.fillStyle = "#0A0A0C";
  roundRect(ctx, x, y, w, h, outerR);
  ctx.fill();
  ctx.restore();

  // Titanium frame
  const metal = ctx.createLinearGradient(x, y, x + w, y + h);
  metal.addColorStop(0, "#3F3F46");
  metal.addColorStop(0.35, "#18181B");
  metal.addColorStop(0.7, "#27272A");
  metal.addColorStop(1, "#09090B");
  ctx.fillStyle = metal;
  roundRect(ctx, x, y, w, h, outerR);
  ctx.fill();

  // Outer highlight rim
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 2;
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, outerR - 1);
  ctx.stroke();

  // Side buttons (power + volume)
  ctx.fillStyle = "#27272A";
  roundRect(ctx, x + w - 3, y + 280, 5, 110, 2);
  ctx.fill();
  roundRect(ctx, x - 2, y + 260, 5, 70, 2);
  ctx.fill();
  roundRect(ctx, x - 2, y + 350, 5, 110, 2);
  ctx.fill();
}

function drawStatusBar(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  statusH: number,
) {
  ctx.fillStyle = "#FAFAFA";
  ctx.font = "600 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("9:41", sx + 28, sy + statusH / 2);

  // Dynamic Island
  const islandW = 128;
  const islandH = 34;
  const ix = sx + (sw - islandW) / 2;
  const iy = sy + 10;
  ctx.fillStyle = "#000";
  roundRect(ctx, ix, iy, islandW, islandH, 18);
  ctx.fill();
  ctx.fillStyle = "#1a1a1a";
  ctx.beginPath();
  ctx.arc(ix + islandW - 28, iy + islandH / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Signal / wifi / battery
  const right = sx + sw - 28;
  ctx.fillStyle = "#FAFAFA";
  // battery
  roundRect(ctx, right - 46, sy + statusH / 2 - 9, 34, 18, 4);
  ctx.fill();
  ctx.fillStyle = "rgba(250,250,250,0.45)";
  roundRect(ctx, right - 10, sy + statusH / 2 - 4, 4, 8, 1);
  ctx.fill();
  ctx.fillStyle = "#FAFAFA";
  // wifi bars
  for (let i = 0; i < 4; i++) {
    const bh = 6 + i * 4;
    ctx.fillRect(right - 78 + i * 7, sy + statusH / 2 + 8 - bh, 5, bh);
  }
}

function drawStoreScreen(
  ctx: CanvasRenderingContext2D,
  item: KitCreative,
  assets: KitDrawAssets,
  scene: number,
  t: number,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  statusH: number,
) {
  const [pr, pg, pb] = kitHexRgb(item.demo.brandColor);
  const [sr, sg, sb] = kitHexRgb(item.demo.brandSecondary);
  const contentTop = sy + statusH;
  const contentH = sh - statusH - KIT_PHONE.homeIndicator - 8;

  // White app chrome
  ctx.fillStyle = "#F4F4F5";
  ctx.fillRect(sx, contentTop, sw, contentH + KIT_PHONE.homeIndicator + 8);

  // Scroll offset by scene (storefront browsing)
  const scroll =
    scene === 0
      ? 0
      : scene === 1
        ? 120 + t * 40
        : scene === 2
          ? 280 + t * 30
          : 80 + t * 20;

  ctx.save();
  // Clip to content area below status
  ctx.beginPath();
  ctx.rect(sx, contentTop, sw, contentH + KIT_PHONE.homeIndicator + 8);
  ctx.clip();

  const y0 = contentTop - scroll;

  // Hero banner
  const heroH = 320;
  coverDraw(
    ctx,
    assets.photo,
    assets.photoW,
    assets.photoH,
    sx,
    y0,
    sw,
    heroH,
    1.05,
    0.5,
    0.4,
  );
  const heroFade = ctx.createLinearGradient(0, y0 + heroH - 100, 0, y0 + heroH);
  heroFade.addColorStop(0, "rgba(244,244,245,0)");
  heroFade.addColorStop(1, "rgba(244,244,245,1)");
  ctx.fillStyle = heroFade;
  ctx.fillRect(sx, y0 + heroH - 100, sw, 100);

  // Logo + store header
  const logoSize = 78;
  const logoX = sx + 28;
  const logoY = y0 + heroH - 48;
  ctx.save();
  ctx.beginPath();
  ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.clip();
  if (assets.logo && assets.logoW && assets.logoH) {
    coverDraw(
      ctx,
      assets.logo,
      assets.logoW,
      assets.logoH,
      logoX,
      logoY,
      logoSize,
      logoSize,
      1,
      0.5,
      0.5,
    );
  } else {
    ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
    ctx.fillRect(logoX, logoY, logoSize, logoSize);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(0,0,0,0.08)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(logoX + logoSize / 2, logoY + logoSize / 2, logoSize / 2, 0, Math.PI * 2);
  ctx.stroke();

  let ty = logoY + logoSize + 18;
  ctx.fillStyle = "#18181B";
  ctx.font = "700 34px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  const nameLines = wrapText(ctx, item.demo.storeName, sw - 56);
  for (const line of nameLines.slice(0, 2)) {
    ctx.fillText(line, sx + 28, ty);
    ty += 40;
  }

  ctx.fillStyle = "#71717A";
  ctx.font = "500 20px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    `★ ${item.demo.rating}  ·  ${item.demo.eta}  ·  ${item.demo.nicheLabel}`,
    sx + 28,
    ty + 8,
  );
  ty += 40;

  // Hook chip
  ctx.fillStyle = `rgba(${pr},${pg},${pb},0.12)`;
  roundRect(ctx, sx + 28, ty, sw - 56, 44, 14);
  ctx.fill();
  ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
  ctx.font = "600 18px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(item.hook, sx + 44, ty + 22);
  ctx.textBaseline = "alphabetic";
  ty += 68;

  // Section: Cardápio / Serviços
  ctx.fillStyle = "#18181B";
  ctx.font = "700 24px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(
    item.demo.nicheLabel.includes("Vitrine") ? "Serviços em destaque" : "Cardápio em destaque",
    sx + 28,
    ty,
  );
  ty += 28;

  const rows = menuRows(item);
  for (let i = 0; i < rows.length; i++) {
    const [label, price] = rows[i];
    const cardY = ty + i * 118;
    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, sx + 20, cardY, sw - 40, 104, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.06)";
    ctx.lineWidth = 1;
    roundRect(ctx, sx + 20, cardY, sw - 40, 104, 18);
    ctx.stroke();

    // thumb
    const th = 72;
    const tx = sx + 36;
    const tyThumb = cardY + 16;
    ctx.save();
    roundRect(ctx, tx, tyThumb, th, th, 14);
    ctx.clip();
    coverDraw(
      ctx,
      assets.photo,
      assets.photoW,
      assets.photoH,
      tx,
      tyThumb,
      th,
      th,
      1.2,
      0.35 + i * 0.12,
      0.35 + i * 0.08,
    );
    ctx.restore();

    ctx.fillStyle = "#18181B";
    ctx.font = "600 22px system-ui, -apple-system, Segoe UI, sans-serif";
    const labelLines = wrapText(ctx, label, sw - 200);
    let ly = cardY + 40;
    for (const ln of labelLines.slice(0, 2)) {
      ctx.fillText(ln, tx + th + 18, ly);
      ly += 26;
    }
    ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
    ctx.font = "700 20px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(price, tx + th + 18, cardY + 86);
  }

  ty += rows.length * 118 + 24;

  // Benefits strip
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, sx + 20, ty, sw - 40, 120, 18);
  ctx.fill();
  const benefits = [
    "0% por pedido",
    "Pix direto",
    item.demo.eta.includes("min") ? "Entrega flex" : "WhatsApp",
  ];
  for (let i = 0; i < 3; i++) {
    const bx = sx + 36 + i * ((sw - 72) / 3);
    ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
    ctx.beginPath();
    ctx.arc(bx + 18, ty + 36, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#18181B";
    ctx.font = "600 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(benefits[i], bx, ty + 72);
  }

  // Sticky bottom CTA inside phone
  const stickyH = 76;
  const stickyY = contentTop + contentH - stickyH;
  ctx.fillStyle = "rgba(244,244,245,0.92)";
  ctx.fillRect(sx, stickyY - 8, sw, stickyH + 16);
  ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
  roundRect(ctx, sx + 24, stickyY, sw - 48, 56, 16);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  const ctaLabel = item.demo.eta.includes("min")
    ? "Pedir agora · Pix"
    : "Agendar · WhatsApp";
  const ctw = ctx.measureText(ctaLabel).width;
  ctx.fillText(ctaLabel, sx + (sw - ctw) / 2, stickyY + 28);
  ctx.textBaseline = "alphabetic";

  ctx.restore();

  // Status bar on top of content (opaque)
  ctx.fillStyle = "rgba(244,244,245,0.94)";
  ctx.fillRect(sx, sy, sw, statusH);
  drawStatusBar(ctx, sx, sy, sw, statusH);

  // Home indicator
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  roundRect(
    ctx,
    sx + sw / 2 - 60,
    sy + sh - 18,
    120,
    5,
    3,
  );
  ctx.fill();

  // Scene 3 — end CTA overlay inside + outside phone glass
  if (scene === 3) {
    ctx.fillStyle = `rgba(8,8,12,${0.55 + t * 0.2})`;
    roundRect(ctx, sx, sy, sw, sh, KIT_PHONE.innerR);
    ctx.fill();

    const cardW = sw - 56;
    const cardH = 280;
    const cx = sx + 28;
    const cy = sy + (sh - cardH) / 2;
    ctx.fillStyle = "#FFFFFF";
    roundRect(ctx, cx, cy, cardW, cardH, 24);
    ctx.fill();

    ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
    ctx.font = "700 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("CTA · LINK DA BIO", cx + 28, cy + 48);

    ctx.fillStyle = "#18181B";
    ctx.font = "700 36px Georgia, 'Times New Roman', serif";
    const endLines = wrapText(ctx, "Ative sua loja agora", cardW - 56);
    let ey = cy + 100;
    for (const ln of endLines) {
      ctx.fillText(ln, cx + 28, ey);
      ey += 44;
    }

    const url = KIT_CTA_URL.replace(/^https?:\/\//, "");
    ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
    roundRect(ctx, cx + 28, ey + 12, cardW - 56, 56, 16);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 24px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textBaseline = "middle";
    const uw = ctx.measureText(url).width;
    ctx.fillText(url, cx + 28 + (cardW - 56 - uw) / 2, ey + 40);
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = "#71717A";
    ctx.font = "500 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("Link da bio · mynewstore.com.br", cx + 28, cy + cardH - 28);
  }
}

export function drawKitReelFrame(
  ctx: CanvasRenderingContext2D,
  item: KitCreative,
  assets: KitDrawAssets,
  frame: number,
  width = KIT_REEL_W,
  height = KIT_REEL_H,
) {
  const scene = kitSceneAt(frame);
  const t = kitSceneProgress(frame);
  const { frameX, frameY, frameW, frameH, bezel, outerR, innerR, statusH } =
    KIT_PHONE;

  ctx.clearRect(0, 0, width, height);
  drawAtmosphere(ctx, item, assets, frame, width, height);

  // Caption above phone (outside device)
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = "600 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`Prévia no celular · CENA ${scene + 1} / 4`, 64, 96);

  drawPhoneShell(ctx, frameX, frameY, frameW, frameH, outerR);

  const sx = frameX + bezel;
  const sy = frameY + bezel;
  const sw = frameW - bezel * 2;
  const sh = frameH - bezel * 2;

  // Screen black inset + clip
  ctx.save();
  roundRect(ctx, sx, sy, sw, sh, innerR);
  ctx.clip();
  ctx.fillStyle = "#000";
  ctx.fillRect(sx, sy, sw, sh);
  drawStoreScreen(ctx, item, assets, scene, t, sx, sy, sw, sh, statusH);
  ctx.restore();

  // Glass specular on bezel edge
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1.5;
  roundRect(ctx, sx + 0.5, sy + 0.5, sw - 1, sh - 1, innerR);
  ctx.stroke();

  // Bottom brand line outside phone
  if (scene === 3) {
    ctx.fillStyle = "#FAFAFA";
    ctx.font = "700 28px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("mynewstore.com.br", 64, height - 56);
    ctx.fillStyle = "rgba(250,250,250,0.65)";
    ctx.font = "500 20px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("CTA · link da bio", 64, height - 28);
  } else {
    ctx.fillStyle = "rgba(250,250,250,0.55)";
    ctx.font = "500 18px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText(item.demo.storeName, 64, height - 40);
  }

  // Subtle grain
  if (frame % 2 === 0) {
    ctx.globalAlpha = 0.03;
    for (let i = 0; i < 36; i++) {
      const gx = (frame * 17 + i * 97) % width;
      const gy = (frame * 29 + i * 53) % height;
      ctx.fillStyle = i % 2 === 0 ? "#fff" : "#000";
      ctx.fillRect(gx, gy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawKitStill(
  ctx: CanvasRenderingContext2D,
  item: KitCreative,
  assets: KitDrawAssets,
  width: number,
  height: number,
) {
  // Mid cinematic frame (scene 1 — storefront reveal)
  const midFrame = Math.floor(1 * 66 + 33);
  if (width === KIT_REEL_W && height === KIT_REEL_H) {
    drawKitReelFrame(ctx, item, assets, midFrame, width, height);
    return;
  }

  const off = document.createElement("canvas");
  off.width = KIT_REEL_W;
  off.height = KIT_REEL_H;
  const octx = off.getContext("2d");
  if (!octx) return;
  drawKitReelFrame(octx, item, assets, midFrame, KIT_REEL_W, KIT_REEL_H);
  const srcY = Math.round((KIT_REEL_H - KIT_FEED_H) / 2);
  ctx.drawImage(
    off,
    0,
    srcY,
    KIT_FEED_W,
    KIT_FEED_H,
    0,
    0,
    width,
    height,
  );
}

export function loadCorsImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar imagem: ${src}`));
    img.src = src;
  });
}

export function pickRecorderMime(): string {
  const candidates = [
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
    "video/mp4",
  ];
  for (const c of candidates) {
    if (
      typeof MediaRecorder !== "undefined" &&
      MediaRecorder.isTypeSupported(c)
    ) {
      return c;
    }
  }
  return "video/webm";
}

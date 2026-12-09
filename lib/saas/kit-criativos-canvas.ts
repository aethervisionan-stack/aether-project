/**
 * Canvas drawer for Kit Reels (1080×1920) — browser MediaRecorder + still PNG.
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
  const [pr, pg, pb] = kitHexRgb(item.demo.brandColor);
  const [sr, sg, sb] = kitHexRgb(item.demo.brandSecondary);

  ctx.clearRect(0, 0, width, height);

  const zoom = 1.08 + t * 0.12 + scene * 0.02;
  const panX = 0.42 + Math.sin((frame + scene * 40) * 0.01) * 0.08;
  const panY = 0.38 + scene * 0.05 + t * 0.04;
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
    panX,
    panY,
  );

  // Cinematic grade
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, "rgba(0,0,0,0.45)");
  g.addColorStop(0.35, "rgba(0,0,0,0.15)");
  g.addColorStop(0.62, "rgba(0,0,0,0.35)");
  g.addColorStop(1, `rgba(${pr * 0.15},${pg * 0.15},${pb * 0.15},0.92)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  // Soft vignette
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    height * 0.1,
    width * 0.5,
    height * 0.5,
    height * 0.72,
  );
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.55)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // Top brand chip
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  roundRect(ctx, 64, 72, 420, 56, 28);
  ctx.fill();
  ctx.font = "600 26px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = "#FAFAFA";
  ctx.textBaseline = "middle";
  ctx.fillText("MyNewStore · Prévia HD", 92, 100);

  // Logo
  if (assets.logo && assets.logoW && assets.logoH) {
    const lw = 168;
    const lh = 168;
    const lx = width - 64 - lw;
    const ly = 64;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx + lw / 2, ly + lh / 2, lw / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    coverDraw(
      ctx,
      assets.logo,
      assets.logoW,
      assets.logoH,
      lx,
      ly,
      lw,
      lh,
      1,
      0.5,
      0.5,
    );
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(lx + lw / 2, ly + lh / 2, lw / 2 - 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Scene progress dots
  const dotY = 180;
  for (let i = 0; i < 4; i++) {
    const dx = 64 + i * 36;
    ctx.beginPath();
    ctx.arc(dx, dotY, i === scene ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle =
      i === scene
        ? `rgb(${sr},${sg},${sb})`
        : "rgba(255,255,255,0.35)";
    ctx.fill();
  }

  // Bottom copy plate
  const plateH = scene === 3 ? 620 : 540;
  const plateY = height - plateH;
  const plate = ctx.createLinearGradient(0, plateY, 0, height);
  plate.addColorStop(0, "rgba(0,0,0,0)");
  plate.addColorStop(0.22, "rgba(8,8,10,0.55)");
  plate.addColorStop(1, "rgba(8,8,10,0.94)");
  ctx.fillStyle = plate;
  ctx.fillRect(0, plateY, width, plateH);

  const title =
    scene === 0
      ? item.hook
      : scene === 1
        ? item.demo.storeName
        : scene === 2
          ? item.demo.nicheLabel
          : "Ative sua loja agora";
  const subtitle = item.sceneLines[scene];

  ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
  ctx.font = "700 22px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillText(`CENA ${scene + 1} / 4`, 64, plateY + 120);

  ctx.fillStyle = "#FAFAFA";
  ctx.font = "700 64px Georgia, 'Times New Roman', serif";
  const titleLines = wrapText(ctx, title, width - 128);
  let ty = plateY + 190;
  for (const line of titleLines.slice(0, 3)) {
    ctx.fillText(line, 64, ty);
    ty += 74;
  }

  ctx.fillStyle = "rgba(250,250,250,0.88)";
  ctx.font = "500 36px system-ui, -apple-system, Segoe UI, sans-serif";
  const subLines = wrapText(ctx, subtitle, width - 128);
  let sy = ty + 28;
  for (const line of subLines.slice(0, 4)) {
    ctx.fillText(line, 64, sy);
    sy += 48;
  }

  if (scene === 3) {
    // CTA pill
    const label = KIT_CTA_URL.replace(/^https?:\/\//, "");
    ctx.font = "700 34px system-ui, -apple-system, Segoe UI, sans-serif";
    const tw = ctx.measureText(label).width;
    const pw = tw + 72;
    const ph = 72;
    const px = 64;
    const py = Math.min(height - 160, sy + 36);
    ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
    roundRect(ctx, px, py, pw, ph, 36);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.fillText(label, px + 36, py + ph / 2);
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.font = "500 26px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.fillText("CTA · link da bio", px, py + ph + 42);
  }

  // Film grain (subtle)
  if (frame % 2 === 0) {
    ctx.globalAlpha = 0.035;
    for (let i = 0; i < 40; i++) {
      const gx = (frame * 17 + i * 97) % width;
      const gy = (frame * 29 + i * 53) % height;
      ctx.fillStyle = i % 2 === 0 ? "#fff" : "#000";
      ctx.fillRect(gx, gy, 3, 3);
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
  // Mid cinematic frame (scene 1 brand reveal)
  const midFrame = Math.floor(1 * 66 + 33);
  // Temporarily draw into reel then scale if feed size
  if (width === KIT_REEL_W && height === KIT_REEL_H) {
    drawKitReelFrame(ctx, item, assets, midFrame, width, height);
    return;
  }

  // Feed 1080×1350 — crop center of reel composition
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

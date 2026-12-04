/** Extract dominant + harmonic colors from a logo image (client-side canvas). */

export type LogoPalette = {
  primary: string;
  secondary: string;
  /** Soft page / hero wash derived from primary */
  fundo: string;
};

function rgbToHex(r: number, g: number, b: number): string {
  const h = (n: number) => n.toString(16).padStart(2, "0");
  return `#${h(r)}${h(g)}${h(b)}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = Number.parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function luminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function saturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) return 0;
  const l = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * l - 1));
}

function isNearWhiteBlack(r: number, g: number, b: number, a: number): boolean {
  if (a < 28) return true; // transparent-ish
  const lum = luminance(r, g, b);
  if (lum > 0.92 || lum < 0.08) return true;
  // near-gray whites/blacks
  const sat = saturation(r, g, b);
  if (lum > 0.85 && sat < 0.08) return true;
  if (lum < 0.15 && sat < 0.08) return true;
  return false;
}

function quantize(n: number, step = 24): number {
  return Math.min(255, Math.round(n / step) * step);
}

function harmonicSecondary(primaryHex: string): string {
  const rgb = hexToRgb(primaryHex);
  if (!rgb) return "#64748b";
  // Rotate hue ~35° in HSL-ish approximation via channel shift
  const { r, g, b } = rgb;
  const nr = Math.min(255, Math.max(0, Math.round(g * 0.55 + b * 0.25)));
  const ng = Math.min(255, Math.max(0, Math.round(b * 0.45 + r * 0.35)));
  const nb = Math.min(255, Math.max(0, Math.round(r * 0.5 + g * 0.2)));
  // Darken slightly for contrast
  const factor = 0.72;
  return rgbToHex(
    Math.round(nr * factor),
    Math.round(ng * factor),
    Math.round(nb * factor),
  );
}

/** Soft tinted wash for page background / hero — keeps brand without shouting. */
export function harmonicFundo(primaryHex: string): string {
  const rgb = hexToRgb(primaryHex);
  if (!rgb) return "#F5F5F7";
  const mix = 0.12;
  const r = Math.round(rgb.r * mix + 245 * (1 - mix));
  const g = Math.round(rgb.g * mix + 245 * (1 - mix));
  const b = Math.round(rgb.b * mix + 247 * (1 - mix));
  return rgbToHex(r, g, b);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Falha ao ler logo"));
    img.src = src;
  });
}

/**
 * Sample logo pixels, ignore white/black/transparent, pick dominant saturated color
 * as primary and a harmonic darker companion as secondary.
 */
export async function extractLogoPalette(
  source: File | string,
): Promise<LogoPalette | null> {
  try {
    const url =
      typeof source === "string" ? source : URL.createObjectURL(source);
    const img = await loadImage(url);
    if (typeof source !== "string") URL.revokeObjectURL(url);

    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const counts = new Map<string, { count: number; score: number }>();
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (isNearWhiteBlack(r, g, b, a)) continue;
      const qr = quantize(r);
      const qg = quantize(g);
      const qb = quantize(b);
      const key = rgbToHex(qr, qg, qb);
      const sat = saturation(qr, qg, qb);
      const prev = counts.get(key) || { count: 0, score: 0 };
      prev.count += 1;
      prev.score += 1 + sat * 2.5;
      counts.set(key, prev);
    }

    // Fallback when logo is mostly white/black/transparent
    const FALLBACK: LogoPalette = {
      primary: "#ea580c",
      secondary: "#9a3412",
      fundo: harmonicFundo("#ea580c"),
    };

    if (counts.size === 0) return FALLBACK;

    let bestKey = "";
    let bestScore = -1;
    for (const [key, val] of counts) {
      if (val.score > bestScore) {
        bestScore = val.score;
        bestKey = key;
      }
    }
    if (!bestKey) return FALLBACK;

    return {
      primary: bestKey,
      secondary: harmonicSecondary(bestKey),
      fundo: harmonicFundo(bestKey),
    };
  } catch {
    return {
      primary: "#ea580c",
      secondary: "#9a3412",
      fundo: harmonicFundo("#ea580c"),
    };
  }
}

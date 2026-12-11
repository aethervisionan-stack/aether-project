/**
 * Auto media for partner manual prévias — reuses home /demo niche assets
 * (4K still banner, thematic logo, sharp motion background, no blur).
 */

import { DEMO_NICHES, getDemoNiche, type DemoNiche } from "@/lib/saas/demo-niches";
import { photosForPreviaNicho } from "@/lib/saas/niche-photos";
import {
  gifMotionBackgroundsForNiche,
  officialNicheLiveBackground,
} from "@/lib/store-backgrounds";

/** Map prévia / free-text nicho → home demo slug. */
const DEMO_ALIAS: Record<string, string> = {
  hamburgueria: "hamburgueria",
  hamburger: "hamburgueria",
  burger: "hamburgueria",
  lanches: "hamburgueria",
  lanchonete: "hamburgueria",
  delivery: "hamburgueria",
  pizzaria: "pizzaria",
  pizza: "pizzaria",
  sushi: "sushi",
  japonesa: "sushi",
  acai: "acai",
  açaí: "acai",
  salao: "salao",
  "salao de beleza": "salao",
  beleza: "salao",
  sobrancelha: "salao",
  clinica: "salao",
  manicure: "manicure",
  unhas: "manicure",
  unha: "manicure",
  nail: "manicure",
  bebidas: "bebidas",
  "disk bebidas": "bebidas",
  disk: "bebidas",
  gelada: "bebidas",
  cerveja: "bebidas",
  marmitaria: "marmitaria",
  marmita: "marmitaria",
  restaurante: "marmitaria",
  barbearia: "salao",
  barber: "salao",
  pet: "marmitaria",
  petshop: "marmitaria",
  "pet shop": "marmitaria",
};

export type PreviaDemoMedia = {
  still4kUrl: string;
  logoUrl: string;
  backgroundTheme: string;
  backgroundMotionUrl: string;
  backgroundPosterUrl: string;
  brandColor: string;
  fromDemo: boolean;
};

function normalizeKey(raw: string | null | undefined): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Circular thematic mark when no demo SVG / upload exists. */
export function thematicLogoDataUrl(opts: {
  label: string;
  accent: string;
  secondary?: string;
}): string {
  const initial = (String(opts.label || "M").trim()[0] || "M").toUpperCase();
  const accent = String(opts.accent || "#18181B").trim() || "#18181B";
  const secondary = String(opts.secondary || "#3F3F46").trim() || "#3F3F46";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="${secondary}"/>
    </linearGradient>
  </defs>
  <circle cx="64" cy="64" r="62" fill="url(#g)"/>
  <circle cx="64" cy="64" r="54" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
  <text x="64" y="80" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-size="54" font-weight="700" fill="#FAFAFA">${initial}</text>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export function resolveDemoNicheForPrevia(
  nicho: string | null | undefined,
): DemoNiche | undefined {
  const key = normalizeKey(nicho);
  if (!key) return undefined;
  const aliased = DEMO_ALIAS[key];
  if (aliased) {
    const hit = getDemoNiche(aliased);
    if (hit) return hit;
  }
  const direct = getDemoNiche(key);
  if (direct) return direct;
  // Fuzzy: substring match against demo slugs / packIds
  for (const demo of DEMO_NICHES) {
    if (key.includes(demo.slug) || demo.slug.includes(key)) return demo;
    if (key.includes(demo.packId) || demo.packId.includes(key)) return demo;
  }
  return undefined;
}

/**
 * Resolve banner 4K still + thematic logo + sharp motion bg for a prévia nicho.
 * Prefers /demo assets; falls back to niche photo bank + store motion loops.
 */
export function resolvePreviaDemoMedia(
  nicho: string | null | undefined,
  opts?: { storeName?: string; accentHex?: string },
): PreviaDemoMedia {
  const official = officialNicheLiveBackground(nicho);
  const demo = resolveDemoNicheForPrevia(nicho);
  if (demo) {
    return {
      still4kUrl: demo.still4kUrl || demo.bannerPhotoUrl,
      logoUrl: demo.logoUrl,
      backgroundTheme: official.themeId || demo.backgroundTheme,
      backgroundMotionUrl:
        official.background_video_url || demo.backgroundMotionUrl,
      backgroundPosterUrl: official.posterUrl || demo.backgroundPosterUrl,
      brandColor: demo.brandColor,
      fromDemo: true,
    };
  }

  const pack = photosForPreviaNicho(nicho);
  const motions = gifMotionBackgroundsForNiche(nicho);
  const motion = motions[0];
  const accent = String(opts?.accentHex || pack.accentHex || "#18181B").trim();
  const label =
    String(opts?.storeName || pack.pack.label || "Loja").trim() || "Loja";

  return {
    still4kUrl: pack.heroUrl,
    logoUrl: thematicLogoDataUrl({
      label,
      accent,
      secondary: "#18181B",
    }),
    backgroundTheme: official.themeId || motion?.id || "classic_light",
    backgroundMotionUrl:
      official.background_video_url || String(motion?.videoUrl || "").trim(),
    backgroundPosterUrl:
      official.posterUrl ||
      String(motion?.imageUrl || "").trim() ||
      pack.heroUrl,
    brandColor: accent,
    fromDemo: false,
  };
}

/** Fields persisted on every affiliate prévia so the niche video is on by default. */
export function nicheLiveBackgroundFields(nicho: string | null | undefined): {
  background_theme: string;
  background_url: string;
  background_type: "video";
  background_video_url: string;
  poster_url: string;
} {
  const media = resolvePreviaDemoMedia(nicho);
  const video = media.backgroundMotionUrl;
  return {
    background_theme: media.backgroundTheme,
    background_url: video,
    background_type: "video",
    background_video_url: video,
    poster_url: media.backgroundPosterUrl,
  };
}

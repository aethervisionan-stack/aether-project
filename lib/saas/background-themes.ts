/**
 * Page background themes for Live Customization Studio.
 * Persisted as conteudo_json.background_theme / background_url.
 *
 * Source of truth: lib/store-backgrounds.ts (4K niche packs + soft anims).
 */

import {
  STORE_BACKGROUNDS,
  getStoreBackground,
  gifMotionBackgroundsForNiche,
  isStoreBackgroundId,
  recommendedStoreBackgrounds,
  type StoreBackground,
} from "@/lib/store-backgrounds";

export type BackgroundThemeKind = "solid" | "photo" | "animated" | "video";

/** Theme ids are catalog keys from store-backgrounds. */
export type BackgroundThemeId = string;

export type BackgroundTheme = {
  id: BackgroundThemeId;
  label: string;
  blurb: string;
  kind: BackgroundThemeKind;
  niches: string[];
  wash: string;
  imageUrl?: string;
  videoUrl?: string;
  dark: boolean;
  overlay?: number;
  preview: string;
  badge?: "4K" | "Animado" | "GIF" | null;
};

function toTheme(b: StoreBackground): BackgroundTheme {
  return {
    id: b.id,
    label: b.label,
    blurb: b.blurb,
    kind: b.kind,
    niches: b.niches,
    wash: b.wash,
    imageUrl: b.imageUrl,
    videoUrl: b.videoUrl,
    dark: b.dark,
    overlay: b.overlay,
    preview: b.preview,
    badge: b.badge,
  };
}

export const BACKGROUND_THEMES: BackgroundTheme[] =
  STORE_BACKGROUNDS.map(toTheme);

const BY_ID = Object.fromEntries(
  BACKGROUND_THEMES.map((t) => [t.id, t]),
) as Record<string, BackgroundTheme>;

export function isBackgroundThemeId(
  value: unknown,
): value is BackgroundThemeId {
  return isStoreBackgroundId(value);
}

export function getBackgroundTheme(
  id: string | null | undefined,
): BackgroundTheme {
  return toTheme(getStoreBackground(id));
}

function normalizeNiche(raw: string | null | undefined): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Themes suggested for a niche (always includes classic/night + animated). */
export function themesForNiche(nicho?: string | null): BackgroundTheme[] {
  return recommendedStoreBackgrounds(nicho).map(toTheme);
}

/** Full catalog (for "Todos" tab). */
export function allBackgroundThemes(): BackgroundTheme[] {
  return BACKGROUND_THEMES.slice();
}

export type TextoNitidez = "nitido" | "medio" | "suave";

export function normalizeTextoNitidez(raw?: string | null): TextoNitidez {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "suave") return "suave";
  if (v === "medio" || v === "médio") return "medio";
  return "nitido";
}

/** Title / price ink on storefront cards */
export function storefrontCardTitleClass(nitidez?: string | null): string {
  const mode = normalizeTextoNitidez(nitidez);
  if (mode === "suave") return "font-medium text-zinc-600";
  if (mode === "medio") return "font-semibold text-zinc-800";
  return "font-semibold text-[#0a0a0a]";
}

/** Body / description ink on storefront cards */
export function storefrontCardBodyClass(nitidez?: string | null): string {
  const mode = normalizeTextoNitidez(nitidez);
  if (mode === "suave") return "font-normal text-zinc-500";
  if (mode === "medio") return "font-medium text-zinc-600";
  return "font-medium text-zinc-700";
}

export function storefrontCardClass(theme: BackgroundTheme): string {
  // Solid translucent cards (no backdrop-blur) so page motion stays sharp
  // Always pin dark ink so global body light-ink never bleeds into cards.
  if (
    theme.kind === "photo" ||
    theme.kind === "animated" ||
    theme.kind === "video" ||
    theme.badge === "GIF" ||
    theme.dark
  ) {
    return "border-white/50 bg-white/95 text-[#0a0a0a] shadow-[0_12px_40px_-24px_rgba(24,24,27,0.45)]";
  }
  return "border-zinc-200/70 bg-white/95 text-[#0a0a0a] shadow-[0_12px_40px_-24px_rgba(24,24,27,0.35)]";
}

export function themesGifMotionForNiche(
  nicho?: string | null,
): BackgroundTheme[] {
  return gifMotionBackgroundsForNiche(nicho).map(toTheme);
}

export function storefrontPageTextClass(theme: BackgroundTheme): string {
  return theme.dark ? "text-zinc-100" : "text-[#18181B]";
}

export function storefrontHeaderClass(theme: BackgroundTheme): string {
  return theme.dark
    ? "border-white/10 bg-zinc-950/85 text-white"
    : "border-zinc-200/70 bg-white/95 text-zinc-900";
}

export function storefrontFooterClass(theme: BackgroundTheme): string {
  return theme.dark
    ? "border-white/10 bg-zinc-950/85 text-white"
    : "border-zinc-200/80 bg-white/95 text-zinc-900";
}

export { normalizeNiche, BY_ID };

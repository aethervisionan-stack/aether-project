/**
 * Niche storefront themes: palettes, CSS hero fallbacks, badges, default addons.
 * Used by /previa, /preview, and public store routes.
 */

import type { CatalogAddon } from "@/lib/saas/commerce";

export type { CatalogAddon };

export type NicheThemeId =
  | "burger"
  | "pizza"
  | "acai"
  | "sushi"
  | "minimal";

export type ProductBadgeKind = "mais_pedido" | "favorito" | "sai_rapido";

export type NicheTheme = {
  id: NicheThemeId;
  label: string;
  /** CSS vars / brand tokens */
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  ink: string;
  muted: string;
  /** Soft page wash */
  wash: string;
  /** Hero CSS fallback (no media) — animated gradient layers */
  heroFallbackClass: string;
  /** Optional loopable sample video URLs (public CDN / short loops) */
  presetLoopUrls: string[];
  /** Frete grátis threshold in BRL */
  freeDeliveryMin: number;
  defaultAddons: CatalogAddon[];
};

const THEMES: Record<NicheThemeId, NicheTheme> = {
  burger: {
    id: "burger",
    label: "Hamburgueria",
    primary: "#B91C1C",
    secondary: "#1C1917",
    accent: "#F59E0B",
    surface: "#FFFBEB",
    ink: "#1C1917",
    muted: "#78716C",
    wash: "#FEF3C7",
    heroFallbackClass: "niche-hero-burger",
    /** CSS motion only — paste mp4/webm/gif in Test Drive for real video */
    presetLoopUrls: [],
    freeDeliveryMin: 50,
    defaultAddons: [
      { id: "addon-bacon", nome: "Bacon extra", preco: 4.9 },
      { id: "addon-cheddar", nome: "Cheddar cremoso", preco: 3.5 },
      { id: "addon-onion", nome: "Onion rings", preco: 6.9 },
    ],
  },
  pizza: {
    id: "pizza",
    label: "Pizzaria",
    primary: "#C2410C",
    secondary: "#7C2D12",
    accent: "#EAB308",
    surface: "#FFF7ED",
    ink: "#431407",
    muted: "#9A3412",
    wash: "#FFEDD5",
    heroFallbackClass: "niche-hero-pizza",
    presetLoopUrls: [],
    freeDeliveryMin: 60,
    defaultAddons: [
      { id: "addon-borda", nome: "Borda recheada", preco: 8.9 },
      { id: "addon-catupiry", nome: "Catupiry extra", preco: 5.5 },
      { id: "addon-azeitona", nome: "Azeitona", preco: 2.5 },
    ],
  },
  acai: {
    id: "acai",
    label: "Açaí / Sorveteria",
    primary: "#831843",
    secondary: "#3B0764",
    accent: "#DB2777",
    surface: "#FDF2F8",
    ink: "#500724",
    muted: "#9D174D",
    wash: "#FCE7F3",
    heroFallbackClass: "niche-hero-acai",
    presetLoopUrls: [],
    freeDeliveryMin: 40,
    defaultAddons: [
      { id: "addon-granola", nome: "Granola crocante", preco: 3.0 },
      { id: "addon-leite", nome: "Leite condensado", preco: 2.5 },
      { id: "addon-morango", nome: "Morango", preco: 4.0 },
    ],
  },
  sushi: {
    id: "sushi",
    label: "Sushi / Japonesa",
    primary: "#0F766E",
    secondary: "#0F172A",
    accent: "#F43F5E",
    surface: "#F0FDFA",
    ink: "#0F172A",
    muted: "#64748B",
    wash: "#CCFBF1",
    heroFallbackClass: "niche-hero-sushi",
    presetLoopUrls: [],
    freeDeliveryMin: 70,
    defaultAddons: [
      { id: "addon-shoyu", nome: "Shoyu premium", preco: 0 },
      { id: "addon-gengibre", nome: "Gengibre extra", preco: 1.5 },
      { id: "addon-wasabi", nome: "Wasabi", preco: 1.5 },
    ],
  },
  minimal: {
    id: "minimal",
    label: "Minimal",
    primary: "#18181B",
    secondary: "#3F3F46",
    accent: "#2563EB",
    surface: "#FFFFFF",
    ink: "#18181B",
    muted: "#71717A",
    wash: "#FAFAFA",
    heroFallbackClass: "niche-hero-minimal",
    presetLoopUrls: [],
    freeDeliveryMin: 50,
    defaultAddons: [
      { id: "addon-extra", nome: "Porção extra", preco: 5.0 },
      { id: "addon-molho", nome: "Molho da casa", preco: 2.0 },
    ],
  },
};

const ALIAS: Record<string, NicheThemeId> = {
  burger: "burger",
  hamburguer: "burger",
  hamburgueria: "burger",
  lanchonete: "burger",
  smash: "burger",
  pizza: "pizza",
  pizzaria: "pizza",
  acai: "acai",
  açaí: "acai",
  doceria: "acai",
  sorvete: "acai",
  sushi: "sushi",
  japonesa: "sushi",
  japones: "sushi",
  minimal: "minimal",
  minimo: "minimal",
  clean: "minimal",
  padrao: "minimal",
  restaurante: "minimal",
  marmitaria: "minimal",
  bebidas: "minimal",
  disk: "minimal",
  cerveja: "minimal",
};

export function normalizeNicheThemeId(raw: string | null | undefined): NicheThemeId {
  const v = String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!v) return "minimal";
  if (ALIAS[v]) return ALIAS[v];
  for (const [key, id] of Object.entries(ALIAS)) {
    if (v.includes(key)) return id;
  }
  return "minimal";
}

export function getNicheTheme(
  nichoOrDescricao?: string | null,
): NicheTheme {
  return THEMES[normalizeNicheThemeId(nichoOrDescricao)];
}

export function nicheThemeCssVars(theme: NicheTheme): Record<string, string> {
  return {
    "--niche-primary": theme.primary,
    "--niche-secondary": theme.secondary,
    "--niche-accent": theme.accent,
    "--niche-surface": theme.surface,
    "--niche-ink": theme.ink,
    "--niche-muted": theme.muted,
    "--niche-wash": theme.wash,
  };
}

export function isMediaVideoUrl(url: string): boolean {
  const u = String(url || "").trim().toLowerCase();
  if (!u) return false;
  if (u.startsWith("data:video/")) return true;
  if (/\.(mp4|webm|ogg)(\?|#|$)/i.test(u)) return true;
  if (u.includes("coverr.co") || u.includes("video")) {
    return /\.mp4|\.webm|\/1080p|\/720p/i.test(u);
  }
  return false;
}

export function isAnimatedMediaUrl(url: string): boolean {
  const u = String(url || "").trim().toLowerCase();
  if (!u) return false;
  if (isMediaVideoUrl(u)) return true;
  if (/\.gif(\?|#|$)/i.test(u) || u.startsWith("data:image/gif")) return true;
  return false;
}

/** Deterministic badge rotation for catalog items without explicit badge. */
export function resolveProductBadge(input: {
  destaque?: boolean;
  badge?: string | null;
  index?: number;
  categoria?: string;
}): ProductBadgeKind | null {
  const raw = String(input.badge || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (raw.includes("favorito") || raw === "favorito") return "favorito";
  if (raw.includes("sai") || raw.includes("rapido")) return "sai_rapido";
  if (
    raw.includes("mais") ||
    raw === "mais_pedido" ||
    raw === "mais pedido"
  ) {
    return "mais_pedido";
  }
  if (input.destaque) return "mais_pedido";
  const cat = String(input.categoria || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (cat.includes("mais pedido")) return "mais_pedido";
  const i = input.index ?? 0;
  if (i === 1) return "favorito";
  if (i === 2) return "sai_rapido";
  return null;
}

export const PRODUCT_BADGE_LABEL: Record<ProductBadgeKind, string> = {
  mais_pedido: "Mais Pedido",
  favorito: "Favorito",
  sai_rapido: "Sai Rápido",
};

export function defaultAddonsForNiche(
  nicho?: string | null,
  existing?: CatalogAddon[] | null,
): CatalogAddon[] {
  if (Array.isArray(existing) && existing.length > 0) return existing;
  return getNicheTheme(nicho).defaultAddons;
}

export function freeDeliveryMinForNiche(nicho?: string | null): number {
  return getNicheTheme(nicho).freeDeliveryMin;
}

export function firstNamesBR(): string[] {
  return [
    "Ana",
    "Bruno",
    "Carla",
    "Diego",
    "Elena",
    "Felipe",
    "Giovana",
    "Henrique",
    "Isabela",
    "João",
    "Larissa",
    "Marcos",
    "Natália",
    "Otávio",
    "Patrícia",
    "Rafael",
    "Sofia",
    "Thiago",
    "Úrsula",
    "Vitor",
  ];
}

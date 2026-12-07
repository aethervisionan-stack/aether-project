/**
 * Page background themes for Live Customization Studio.
 * Persisted as conteudo_json.background_theme / background_url.
 */

const U = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2560&q=92&fm=jpg&sat=12&con=10`;

export type BackgroundThemeKind = "solid" | "photo" | "animated";

export type BackgroundThemeId =
  | "classic_light"
  | "night"
  | "food_slate"
  | "food_wood"
  | "food_ember"
  | "sushi_bamboo"
  | "sushi_zen"
  | "acai_fruit"
  | "acai_marble"
  | "beauty_rosegold"
  | "beauty_champagne"
  | "beauty_spa"
  | "barber_wood"
  | "barber_leather"
  | "barber_concrete"
  | "pet_pastel"
  | "retail_minimal"
  | "anim_brasa"
  | "anim_brilho"
  | "anim_ondas"
  | "anim_aurora";

export type BackgroundTheme = {
  id: BackgroundThemeId;
  label: string;
  blurb: string;
  kind: BackgroundThemeKind;
  /** Niche tags for suggestion filtering */
  niches: string[];
  /** Solid/base wash color */
  wash: string;
  /** Optional photographic 4K URL */
  imageUrl?: string;
  /** Dark surface → glass cards + light text chrome */
  dark: boolean;
  /** Overlay strength 0–1 over photo */
  overlay?: number;
  /** Preview swatch for gallery tiles */
  preview: string;
};

export const BACKGROUND_THEMES: BackgroundTheme[] = [
  {
    id: "classic_light",
    label: "Classic Light",
    blurb: "Apple white · limpo e comercial",
    kind: "solid",
    niches: ["*"],
    wash: "#FAFAFA",
    dark: false,
    preview: "linear-gradient(180deg,#FFFFFF,#F4F4F5)",
  },
  {
    id: "night",
    label: "Night",
    blurb: "#09090B · vitrine noturna",
    kind: "solid",
    niches: ["*"],
    wash: "#09090B",
    dark: true,
    preview: "linear-gradient(180deg,#18181B,#09090B)",
  },
  {
    id: "food_slate",
    label: "Food · Slate",
    blurb: "Pedra escura 4K para burgers e grill",
    kind: "photo",
    niches: ["hamburgueria", "burger", "lanchonete", "pizza", "pizzaria", "restaurante", "marmitaria"],
    wash: "#1C1917",
    imageUrl: U("photo-1556911220-bff31c9870d6"),
    dark: true,
    overlay: 0.55,
    preview: `url(${U("photo-1556911220-bff31c9870d6")}) center/cover`,
  },
  {
    id: "food_wood",
    label: "Food · Wood",
    blurb: "Madeira rústica gastronomia",
    kind: "photo",
    niches: ["hamburgueria", "pizza", "restaurante", "padaria", "cafe"],
    wash: "#292524",
    imageUrl: U("photo-1414235077428-338989a2e8c0"),
    dark: true,
    overlay: 0.5,
    preview: `url(${U("photo-1414235077428-338989a2e8c0")}) center/cover`,
  },
  {
    id: "food_ember",
    label: "Food · Ember",
    blurb: "Brasas e fogo suave",
    kind: "photo",
    niches: ["hamburgueria", "pizza", "churrascaria", "restaurante"],
    wash: "#1C1917",
    imageUrl: U("photo-1555939596-192cbb0edb9d"),
    dark: true,
    overlay: 0.52,
    preview: `url(${U("photo-1555939596-192cbb0edb9d")}) center/cover`,
  },
  {
    id: "sushi_bamboo",
    label: "Sushi · Bamboo",
    blurb: "Bambu e textura zen",
    kind: "photo",
    niches: ["sushi", "japonesa", "japones"],
    wash: "#0F172A",
    imageUrl: U("photo-1579871494447-9811cf80d66c"),
    dark: true,
    overlay: 0.48,
    preview: `url(${U("photo-1579871494447-9811cf80d66c")}) center/cover`,
  },
  {
    id: "sushi_zen",
    label: "Sushi · Zen",
    blurb: "Pedra molhada e calma",
    kind: "photo",
    niches: ["sushi", "japonesa"],
    wash: "#042F2E",
    imageUrl: U("photo-1617196034796-73dfa7b1fd56"),
    dark: true,
    overlay: 0.5,
    preview: `url(${U("photo-1617196034796-73dfa7b1fd56")}) center/cover`,
  },
  {
    id: "acai_fruit",
    label: "Açaí · Frutas",
    blurb: "Roxo intenso com frutas 4K",
    kind: "photo",
    niches: ["acai", "açaí", "doceria", "sorvete", "confeitaria"],
    wash: "#3B0764",
    imageUrl: U("photo-1654923064926-be7e64267a31"),
    dark: true,
    overlay: 0.45,
    preview: `url(${U("photo-1654923064926-be7e64267a31")}) center/cover`,
  },
  {
    id: "acai_marble",
    label: "Confeitaria · Mármore",
    blurb: "Mármore claro premium",
    kind: "photo",
    niches: ["acai", "doceria", "confeitaria", "cafe", "padaria"],
    wash: "#FAF5FF",
    imageUrl: U("photo-1610701596007-11502861dcfa"),
    dark: false,
    overlay: 0.28,
    preview: `url(${U("photo-1610701596007-11502861dcfa")}) center/cover`,
  },
  {
    id: "beauty_rosegold",
    label: "Beauty · Rose Gold",
    blurb: "Rose gold suave",
    kind: "photo",
    niches: ["beleza", "salao", "salão", "nails", "estetica", "estética", "spa"],
    wash: "#1F1216",
    imageUrl: U("photo-1560066984-138dadb4c035"),
    dark: true,
    overlay: 0.5,
    preview: `url(${U("photo-1560066984-138dadb4c035")}) center/cover`,
  },
  {
    id: "beauty_champagne",
    label: "Beauty · Champagne",
    blurb: "Champanhe luminoso",
    kind: "photo",
    niches: ["beleza", "salao", "nails", "estetica"],
    wash: "#FFF7ED",
    imageUrl: U("photo-1519014816548-bf5fe059798b"),
    dark: false,
    overlay: 0.3,
    preview: `url(${U("photo-1519014816548-bf5fe059798b")}) center/cover`,
  },
  {
    id: "beauty_spa",
    label: "Beauty · Spa",
    blurb: "Spa pedras e toalhas",
    kind: "photo",
    niches: ["beleza", "spa", "estetica", "clinica"],
    wash: "#ECFEFF",
    imageUrl: U("photo-1540555700478-4be289fbecef"),
    dark: false,
    overlay: 0.32,
    preview: `url(${U("photo-1540555700478-4be289fbecef")}) center/cover`,
  },
  {
    id: "barber_wood",
    label: "Barber · Wood",
    blurb: "Madeira clássica de barbearia",
    kind: "photo",
    niches: ["barbearia", "barber", "cabelo"],
    wash: "#1C1917",
    imageUrl: U("photo-1585747860715-2ba37e788b70"),
    dark: true,
    overlay: 0.55,
    preview: `url(${U("photo-1585747860715-2ba37e788b70")}) center/cover`,
  },
  {
    id: "barber_leather",
    label: "Barber · Leather",
    blurb: "Couro e metal",
    kind: "photo",
    niches: ["barbearia", "barber"],
    wash: "#0C0A09",
    imageUrl: U("photo-1503951914875-452162b0f3f1"),
    dark: true,
    overlay: 0.55,
    preview: `url(${U("photo-1503951914875-452162b0f3f1")}) center/cover`,
  },
  {
    id: "barber_concrete",
    label: "Barber · Concrete",
    blurb: "Concreto industrial",
    kind: "photo",
    niches: ["barbearia", "oficina", "loja"],
    wash: "#18181B",
    imageUrl: U("photo-1497366216548-37526070297c"),
    dark: true,
    overlay: 0.5,
    preview: `url(${U("photo-1497366216548-37526070297c")}) center/cover`,
  },
  {
    id: "pet_pastel",
    label: "Pet · Pastel",
    blurb: "Pastel suave para pet shops",
    kind: "photo",
    niches: ["pet", "petshop", "veterinaria"],
    wash: "#F0F9FF",
    imageUrl: U("photo-1587300003388-59208cc962cb"),
    dark: false,
    overlay: 0.25,
    preview: `url(${U("photo-1587300003388-59208cc962cb")}) center/cover`,
  },
  {
    id: "retail_minimal",
    label: "Retail · Minimal",
    blurb: "Minimal claro para varejo",
    kind: "photo",
    niches: ["loja", "varejo", "retail", "oficina", "clinica"],
    wash: "#F8FAFC",
    imageUrl: U("photo-1441986300917-64674bd600d8"),
    dark: false,
    overlay: 0.22,
    preview: `url(${U("photo-1441986300917-64674bd600d8")}) center/cover`,
  },
  {
    id: "anim_brasa",
    label: "Brasa & Faíscas",
    blurb: "Animação leve 60fps · mobile-safe",
    kind: "animated",
    niches: ["*"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 30% 80%,#F97316,transparent 40%),linear-gradient(180deg,#1C0A00,#431407)",
  },
  {
    id: "anim_brilho",
    label: "Brilho Dourado",
    blurb: "Partículas douradas suaves",
    kind: "animated",
    niches: ["*"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#FBBF24,transparent 35%),linear-gradient(160deg,#292524,#78350F)",
  },
  {
    id: "anim_ondas",
    label: "Ondas Roxas",
    blurb: "Ondas CSS/SVG fluidas",
    kind: "animated",
    niches: ["*"],
    wash: "#2E1065",
    dark: true,
    preview:
      "radial-gradient(circle at 20% 50%,#A855F7,transparent 40%),linear-gradient(180deg,#2E1065,#701A75)",
  },
  {
    id: "anim_aurora",
    label: "Aurora Gradiente",
    blurb: "Aurora boreal em gradiente",
    kind: "animated",
    niches: ["*"],
    wash: "#020617",
    dark: true,
    preview:
      "linear-gradient(120deg,#022C22,#1E3A8A 40%,#4C1D95 70%,#831843)",
  },
];

const BY_ID = Object.fromEntries(
  BACKGROUND_THEMES.map((t) => [t.id, t]),
) as Record<BackgroundThemeId, BackgroundTheme>;

export function isBackgroundThemeId(value: unknown): value is BackgroundThemeId {
  return typeof value === "string" && value in BY_ID;
}

export function getBackgroundTheme(
  id: string | null | undefined,
): BackgroundTheme {
  if (isBackgroundThemeId(id)) return BY_ID[id];
  return BY_ID.classic_light;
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
  const n = normalizeNiche(nicho);
  return BACKGROUND_THEMES.filter((t) => {
    if (t.niches.includes("*")) return true;
    if (!n) return t.kind !== "photo" || t.niches.length === 0;
    return t.niches.some((tag) => n.includes(tag) || tag.includes(n));
  });
}

export function storefrontCardClass(theme: BackgroundTheme): string {
  if (theme.dark) {
    return "border-white/15 bg-white/10 text-white shadow-[0_12px_40px_-24px_rgba(0,0,0,0.65)] backdrop-blur-xl";
  }
  if (theme.kind === "photo") {
    return "border-white/40 bg-white/75 text-zinc-900 shadow-[0_12px_40px_-24px_rgba(24,24,27,0.35)] backdrop-blur-md";
  }
  return "border-zinc-200/70 bg-white text-zinc-900 shadow-[0_12px_40px_-24px_rgba(24,24,27,0.35)]";
}

export function storefrontPageTextClass(theme: BackgroundTheme): string {
  return theme.dark ? "text-zinc-100" : "text-[#18181B]";
}

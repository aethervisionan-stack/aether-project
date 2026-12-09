/**
 * Home niche demo cards → /demo/[nicho]
 * Pack ids resolve via getNichePhotoPack (manicure → unhas).
 *
 * bannerMotionUrl  = hero/capa nítida e vibrante (nunca igual ao fundo)
 * backgroundMotionUrl = fundo de página suave (blur + overlay escuro no cliente)
 */

/** Mixkit CDN 720p MP4 (verified video/mp4). */
const M = (id: number) =>
  `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`;

/** Mixkit poster thumb matched to the MP4. */
const MT = (id: number) =>
  `https://assets.mixkit.co/videos/${id}/${id}-thumb-360-0.jpg`;

/** Unsplash 4K-ish static fallback (w=2560). */
const U4K = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2560&q=92&fm=jpg`;

export type DemoNiche = {
  slug: string;
  packId: string;
  storeName: string;
  nicheLabel: string;
  cidade: string;
  blurb: string;
  rating: string;
  eta: string;
  socialProof: string[];
  /** Exclusive circular SVG mark */
  logoUrl: string;
  /** Brand accent requested for this fictional store */
  brandColor: string;
  /** Secondary brand tone for gradients / rings */
  brandSecondary: string;
  /** Default Live Studio background theme id (soft page plate) */
  backgroundTheme: string;
  /** Hero / capa motion — sharp & vibrant (distinct from background) */
  bannerMotionUrl: string;
  /** Page backdrop motion — soft plate (blurred + dark overlay in UI) */
  backgroundMotionUrl: string;
  /** Poster for banner motion */
  posterUrl: string;
  /** Poster for background motion */
  backgroundPosterUrl: string;
  /** Higher-res static fallback when Save-Data / 2g */
  still4kUrl: string;
};

export const DEMO_NICHES: readonly DemoNiche[] = [
  {
    slug: "hamburgueria",
    packId: "hamburgueria",
    storeName: "Brava Smash Burger",
    nicheLabel: "Cardápio Digital HD",
    cidade: "",
    blurb:
      "Smash, bacon e milkshake — loja delivery completa com Pix e entrega automática.",
    rating: "4,9",
    eta: "25–40 min",
    socialProof: [
      "Ana pediu Combo Smash agora",
      "Carlos finalizou X-Bacon via Pix",
      "Júlia pediu Milkshake · entrega 99",
    ],
    logoUrl: "/demos/logos/brava-smash-burger.svg",
    brandColor: "#B91C1C",
    brandSecondary: "#F59E0B",
    backgroundTheme: "anim_vapor_burger",
    // Capa: burger na grelha (vibrante) · Fundo: fritas câmera lenta (suave)
    bannerMotionUrl: M(12041),
    backgroundMotionUrl: M(47159),
    posterUrl: MT(12041),
    backgroundPosterUrl: MT(47159),
    still4kUrl: U4K("photo-1553979459-d2229ba7433b"),
  },
  {
    slug: "pizzaria",
    packId: "pizzaria",
    storeName: "Bella Massa Forneria",
    nicheLabel: "Cardápio Digital HD",
    cidade: "",
    blurb: "Calabresa, margherita e quatro queijos com fotos HD e pedido no Pix.",
    rating: "4,8",
    eta: "30–45 min",
    socialProof: [
      "Marina pediu Calabresa agora",
      "Pedro finalizou Quatro Queijos via Pix",
      "Lia pediu Margherita · entrega 99",
    ],
    logoUrl: "/demos/logos/bella-massa-forneria.svg",
    brandColor: "#C2410C",
    brandSecondary: "#EAB308",
    backgroundTheme: "anim_brilho_pizza",
    // Capa: pepperoni close · Fundo: forno wood fire (suave)
    bannerMotionUrl: M(44001),
    backgroundMotionUrl: M(1669),
    posterUrl: MT(44001),
    backgroundPosterUrl: MT(1669),
    still4kUrl: U4K("photo-1513104890138-7c749659a591"),
  },
  {
    slug: "sushi",
    packId: "sushi",
    storeName: "Kuro Sushi House",
    nicheLabel: "Cardápio Digital HD",
    cidade: "",
    blurb: "Combinados frescos, hot rolls e sashimi — vitrine oriental HD.",
    rating: "4,9",
    eta: "35–50 min",
    socialProof: [
      "Rafa pediu Combinado agora",
      "Bia finalizou Hot Roll via Pix",
      "Theo pediu Sashimi · entrega 99",
    ],
    logoUrl: "/demos/logos/kuro-sushi-house.svg",
    brandColor: "#0F766E",
    brandSecondary: "#0F172A",
    backgroundTheme: "anim_vapor_sushi",
    // Capa: platter nigiri · Fundo: sashimi soft (zen)
    bannerMotionUrl: M(26259),
    backgroundMotionUrl: M(5761),
    posterUrl: MT(26259),
    backgroundPosterUrl: MT(5761),
    still4kUrl: U4K("photo-1579871494447-9811cf80d66c"),
  },
  {
    slug: "acai",
    packId: "acai",
    storeName: "Roxo Nativo Açaí",
    nicheLabel: "Cardápio Digital HD",
    cidade: "",
    blurb: "Açaí tropical, Copo Ninho & Morango e milkshake 400ml.",
    rating: "4,8",
    eta: "20–35 min",
    socialProof: [
      "Carol pediu Tropical fruit acai bowl agora",
      "Diego finalizou Copo Ninho & Morango via Pix",
      "Nina pediu Milkshake 400ml · entrega 99",
    ],
    logoUrl: "/demos/logos/roxo-nativo-acai.svg",
    brandColor: "#6B21A8",
    brandSecondary: "#DB2777",
    backgroundTheme: "anim_bubbles_acai",
    // Capa: smoothie berry · Fundo: frost blend (suave)
    bannerMotionUrl: M(43905),
    backgroundMotionUrl: M(988),
    posterUrl: MT(43905),
    backgroundPosterUrl: MT(988),
    still4kUrl: U4K("photo-1654923064926-be7e64267a31"),
  },
  {
    slug: "salao",
    packId: "salao",
    storeName: "Atelier Lumière Beleza",
    nicheLabel: "Vitrine Digital HD",
    cidade: "",
    blurb: "Corte, cor e estética com agenda visual e WhatsApp sem taxa.",
    rating: "5,0",
    eta: "Sob agendamento",
    socialProof: [
      "Paula agendou Corte e Finalização",
      "Helena reservou Coloração via WhatsApp",
      "Mirela marcou Design de Sobrancelha",
    ],
    logoUrl: "/demos/logos/atelier-lumiere-beleza.svg",
    brandColor: "#BE185D",
    brandSecondary: "#D4AF37",
    backgroundTheme: "anim_spotlight_salao",
    // Capa: cut close vibrante · Fundo: salon light suave
    bannerMotionUrl: M(40126),
    backgroundMotionUrl: M(49556),
    posterUrl: MT(40126),
    backgroundPosterUrl: MT(49556),
    still4kUrl: U4K("photo-1560066984-138dadb4c035"),
  },
  {
    slug: "manicure",
    packId: "unhas",
    storeName: "Vibe Nails Studio",
    nicheLabel: "Vitrine Digital HD",
    cidade: "",
    blurb: "Manicure, gel e nail art — catálogo de unhas com edição ao vivo.",
    rating: "4,9",
    eta: "Sob agendamento",
    socialProof: [
      "Camila agendou Manicure Completa",
      "Bruna reservou Alongamento em Gel",
      "Paty marcou Nail Art via WhatsApp",
    ],
    logoUrl: "/demos/logos/vibe-nails-studio.svg",
    brandColor: "#EC4899",
    brandSecondary: "#BE185D",
    backgroundTheme: "anim_glitter_nails",
    // Capa: nail polish vibrante · Fundo: file soft
    bannerMotionUrl: M(23554),
    backgroundMotionUrl: M(7167),
    posterUrl: MT(23554),
    backgroundPosterUrl: MT(7167),
    still4kUrl: U4K("photo-1604654894610-df63bc536371"),
  },
] as const;

export function getDemoNiche(slug: string): DemoNiche | undefined {
  const key = String(slug || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return DEMO_NICHES.find((d) => d.slug === key);
}

export function demoNicheSlugs(): string[] {
  return DEMO_NICHES.map((d) => d.slug);
}

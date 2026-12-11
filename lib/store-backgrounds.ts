/**
 * Niche storefront page backgrounds — 4K photos (w=2560) + soft ~60fps animated
 * atmospheres + real looping Mixkit CDN MP4s for Live Customization Studio
 * (/demo, /previa, /loja, /painel).
 *
 * Groups mirror the product niches (15 categories folded into 12 gallery groups).
 */

const U = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2560&q=92&fm=jpg&sat=12&con=10`;

const P = (id: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=2560`;

/** Mixkit CDN 720p MP4 (verified video/mp4). */
const M = (id: number) =>
  `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`;

/** Mixkit poster thumb matched to the MP4. */
const MT = (id: number) =>
  `https://assets.mixkit.co/videos/${id}/${id}-thumb-360-0.jpg`;

export type StoreBackgroundKind = "solid" | "photo" | "animated" | "video";

/** Gallery niche groups (user list). */
export type StoreBackgroundGroupId =
  | "universal"
  | "hamburgueria_lanches"
  | "pizzaria"
  | "acai"
  | "marmitaria_espetinhos"
  | "bebidas"
  | "sushi"
  | "cafe"
  | "salao"
  | "unhas_sobrancelha"
  | "barbearia"
  | "clinica"
  | "pet"
  | "loja";

export type StoreBackground = {
  id: string;
  label: string;
  blurb: string;
  kind: StoreBackgroundKind;
  group: StoreBackgroundGroupId;
  /** Niche tags for suggestion filtering */
  niches: string[];
  wash: string;
  imageUrl?: string;
  /** Real looping background MP4 (Mixkit / Pexels / Coverr CDN) */
  videoUrl?: string;
  dark: boolean;
  overlay?: number;
  preview: string;
  /** Gallery badge — GIF = niche real-video loops tab */
  badge: "4K" | "Animado" | "GIF" | null;
};

export const STORE_BACKGROUND_GROUPS: {
  id: StoreBackgroundGroupId;
  label: string;
  niches: string[];
}[] = [
  {
    id: "hamburgueria_lanches",
    label: "Hamburgueria / Lanches",
    niches: [
      "hamburgueria",
      "burger",
      "lanchonete",
      "lanches",
      "hotdog",
      "hot dog",
    ],
  },
  {
    id: "pizzaria",
    label: "Pizzaria",
    niches: ["pizzaria", "pizza"],
  },
  {
    id: "acai",
    label: "Açaí",
    niches: ["acai", "açaí", "sorvete", "doceria", "confeitaria"],
  },
  {
    id: "marmitaria_espetinhos",
    label: "Marmitaria / Espetinhos",
    niches: [
      "marmitaria",
      "espetinhos",
      "churrasco",
      "churrascaria",
      "restaurante",
      "grill",
    ],
  },
  {
    id: "bebidas",
    label: "Disk Bebidas",
    niches: [
      "bebidas",
      "disk",
      "cerveja",
      "adega",
      "gelada",
      "whisky",
      "vinho",
    ],
  },
  {
    id: "sushi",
    label: "Sushi",
    niches: ["sushi", "japonesa", "japones", "oriental"],
  },
  {
    id: "cafe",
    label: "Café / Padaria",
    niches: ["cafe", "café", "padaria", "cafeteria", "bakery"],
  },
  {
    id: "salao",
    label: "Salão",
    niches: ["salao", "salão", "beleza", "cabelo", "hair"],
  },
  {
    id: "unhas_sobrancelha",
    label: "Unhas / Sobrancelha",
    niches: [
      "unhas",
      "nails",
      "manicure",
      "sobrancelha",
      "cilios",
      "cílios",
      "estetica",
      "estética",
    ],
  },
  {
    id: "barbearia",
    label: "Barbearia",
    niches: ["barbearia", "barber"],
  },
  {
    id: "clinica",
    label: "Clínica",
    niches: ["clinica", "clínica", "spa", "saude", "saúde", "odontologia"],
  },
  {
    id: "pet",
    label: "Pet",
    niches: ["pet", "petshop", "veterinaria", "veterinária"],
  },
  {
    id: "loja",
    label: "Loja / Varejo",
    niches: ["loja", "varejo", "retail", "comercio", "comércio", "oficina"],
  },
];

function photo(
  partial: Omit<StoreBackground, "kind" | "badge" | "preview"> & {
    imageUrl: string;
  },
): StoreBackground {
  return {
    ...partial,
    kind: "photo",
    badge: "4K",
    preview: `url(${partial.imageUrl}) center/cover`,
  };
}

function anim(
  partial: Omit<StoreBackground, "kind" | "badge" | "preview" | "imageUrl"> & {
    preview: string;
  },
): StoreBackground {
  return {
    ...partial,
    kind: "animated",
    badge: "Animado",
  };
}

/** Niche-exclusive real looping MP4 backgrounds (poster + Mixkit CDN). */
function gif(
  partial: Omit<StoreBackground, "kind" | "badge" | "preview"> & {
    videoUrl: string;
    imageUrl: string;
    preview?: string;
  },
): StoreBackground {
  return {
    ...partial,
    kind: "video",
    badge: "GIF",
    overlay: partial.overlay ?? 0.35,
    preview: partial.preview ?? `url(${partial.imageUrl}) center/cover`,
  };
}

function solid(
  partial: Omit<StoreBackground, "kind" | "badge" | "preview" | "imageUrl"> & {
    preview: string;
  },
): StoreBackground {
  return {
    ...partial,
    kind: "solid",
    badge: null,
  };
}

/** Universal solids + soft animated atmospheres (always available). */
const UNIVERSAL: StoreBackground[] = [
  solid({
    id: "classic_light",
    label: "Classic Light",
    blurb: "Apple white · limpo e comercial",
    group: "universal",
    niches: ["*"],
    wash: "#FAFAFA",
    dark: false,
    preview: "linear-gradient(180deg,#FFFFFF,#F4F4F5)",
  }),
  solid({
    id: "night",
    label: "Night",
    blurb: "#09090B · vitrine noturna",
    group: "universal",
    niches: ["*"],
    wash: "#09090B",
    dark: true,
    preview: "linear-gradient(180deg,#18181B,#09090B)",
  }),
  anim({
    id: "anim_brasa",
    label: "Brasa & Faíscas",
    blurb: "Animação leve 60fps · mobile-safe",
    group: "universal",
    niches: ["*"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 30% 80%,#F97316,transparent 40%),linear-gradient(180deg,#1C0A00,#431407)",
  }),
  anim({
    id: "anim_brilho",
    label: "Brilho Dourado",
    blurb: "Partículas douradas suaves",
    group: "universal",
    niches: ["*"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#FBBF24,transparent 35%),linear-gradient(160deg,#292524,#78350F)",
  }),
  anim({
    id: "anim_ondas",
    label: "Ondas Roxas",
    blurb: "Ondas CSS/SVG fluidas",
    group: "universal",
    niches: ["*"],
    wash: "#2E1065",
    dark: true,
    preview:
      "radial-gradient(circle at 20% 50%,#A855F7,transparent 40%),linear-gradient(180deg,#2E1065,#701A75)",
  }),
  anim({
    id: "anim_aurora",
    label: "Aurora Gradiente",
    blurb: "Aurora boreal em gradiente",
    group: "universal",
    niches: ["*"],
    wash: "#020617",
    dark: true,
    preview:
      "linear-gradient(120deg,#022C22,#1E3A8A 40%,#4C1D95 70%,#831843)",
  }),
  anim({
    id: "anim_vapor",
    label: "Vapor Suave",
    blurb: "Névoa quente 60fps",
    group: "universal",
    niches: ["*"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 100%,rgba(255,255,255,0.25),transparent 55%),linear-gradient(180deg,#292524,#0C0A09)",
  }),
  anim({
    id: "anim_petal",
    label: "Pétalas Soft",
    blurb: "Rosa champagne em drift",
    group: "universal",
    niches: ["*"],
    wash: "#4C0519",
    dark: true,
    preview:
      "radial-gradient(circle at 30% 40%,#FDA4AF,transparent 40%),linear-gradient(160deg,#4C0519,#9F1239)",
  }),
  anim({
    id: "anim_mint",
    label: "Mint Drift",
    blurb: "Verde água calmo",
    group: "universal",
    niches: ["*"],
    wash: "#042F2E",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#5EEAD4,transparent 42%),linear-gradient(180deg,#042F2E,#134E4A)",
  }),
  anim({
    id: "anim_slate",
    label: "Slate Drift",
    blurb: "Azul ardósia comercial",
    group: "universal",
    niches: ["*"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(circle at 40% 60%,#64748B,transparent 45%),linear-gradient(180deg,#0F172A,#1E293B)",
  }),
];

const HAMBURGUERIA_LANCHES: StoreBackground[] = [
  photo({
    id: "bg_burger_slate",
    label: "Grelha Slate",
    blurb: "Pedra escura 4K para burgers",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches", "lanchonete", "burger"],
    wash: "#1C1917",
    imageUrl: U("photo-1499028344343-cd173ffc68a9"),
    dark: true,
    overlay: 0.55,
  }),
  photo({
    id: "bg_burger_wood",
    label: "Mesa de Madeira",
    blurb: "Madeira rústica gastronomia",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#292524",
    imageUrl: U("photo-1414235077428-338989a2e8c0"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_burger_ember",
    label: "Brasa Burger",
    blurb: "Brasas e fogo suave",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#1C1917",
    imageUrl: U("photo-1555939594-58d7cb561ad1"),
    dark: true,
    overlay: 0.52,
  }),
  photo({
    id: "bg_burger_smash",
    label: "Smash Close",
    blurb: "Hambúrguer artesanal em destaque",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#1C1917",
    imageUrl: U("photo-1568901346375-23c9450c58cd"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_burger_bacon",
    label: "Bacon Glow",
    blurb: "Burger com bacon crocante",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#1C1917",
    imageUrl: U("photo-1551782450-a2132b4ba21d"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_burger_combo",
    label: "Combo Night",
    blurb: "Combo smash com batata",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#0C0A09",
    imageUrl: U("photo-1553979459-d2229ba7433b"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_lanches_hotdog",
    label: "Hot Dog Street",
    blurb: "Lanche street-food 4K",
    group: "hamburgueria_lanches",
    niches: ["lanches", "hamburgueria"],
    wash: "#1C1917",
    imageUrl: U("photo-1550547660-d9450f859349"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_burger_fries",
    label: "Batata Rustic",
    blurb: "Porção e textura de mesa",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#292524",
    imageUrl: U("photo-1573080496219-bb080dd4f877"),
    dark: true,
    overlay: 0.48,
  }),
  gif({
    id: "anim_brasa_burger",
    label: "Burger Duplo 4K",
    blurb: "Vídeo real · smash + fritas",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(14010),
    imageUrl: MT(14010),
  }),
  gif({
    id: "anim_vapor_burger",
    label: "Fritas em Câmera Lenta",
    blurb: "Vídeo real · batata caindo",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(47159),
    imageUrl: MT(47159),
  }),
  gif({
    id: "anim_smoke_burger",
    label: "Burger na Grelha",
    blurb: "Vídeo real · chapa quente",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#0C0A09",
    dark: true,
    videoUrl: M(12041),
    imageUrl: MT(12041),
  }),
  gif({
    id: "anim_ember_burger",
    label: "Chicken Burger HD",
    blurb: "Vídeo real · close 4K",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches", "burger"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(3537),
    imageUrl: MT(3537),
  }),
];

const PIZZARIA: StoreBackground[] = [
  photo({
    id: "bg_pizza_wood",
    label: "Forno Wood",
    blurb: "Madeira e forno artesanal",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    imageUrl: U("photo-1513104890138-7c749659a591"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_pizza_margherita",
    label: "Margherita 4K",
    blurb: "Pizza clássica close",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    imageUrl: U("photo-1604382354936-07c5d9983bd3"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_pizza_pepperoni",
    label: "Pepperoni Night",
    blurb: "Calabresa/pepperoni premium",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#0C0A09",
    imageUrl: P(4109111),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_pizza_cheese",
    label: "Quatro Queijos",
    blurb: "Queijo derretido e tomate",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    imageUrl: P(2147491),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_pizza_oven",
    label: "Ember Oven",
    blurb: "Brasas do forno a lenha",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    imageUrl: U("photo-1555939594-58d7cb561ad1"),
    dark: true,
    overlay: 0.52,
  }),
  photo({
    id: "bg_pizza_slate",
    label: "Slate Napoletana",
    blurb: "Pedra escura gastronômica",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    imageUrl: U("photo-1499028344343-cd173ffc68a9"),
    dark: true,
    overlay: 0.55,
  }),
  photo({
    id: "bg_pizza_table",
    label: "Mesa Italiana",
    blurb: "Ambiente de pizzaria",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#292524",
    imageUrl: U("photo-1414235077428-338989a2e8c0"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_pizza_herb",
    label: "Basil Flash",
    blurb: "Ervas e massa artesanal",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    imageUrl: U("photo-1629203851122-3726ecdf080e"),
    dark: true,
    overlay: 0.48,
  }),
  gif({
    id: "anim_brasa_pizza",
    label: "Pepperoni Close 4K",
    blurb: "Vídeo real · pizza no prato",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(44001),
    imageUrl: MT(44001),
  }),
  gif({
    id: "anim_brilho_pizza",
    label: "Pizza Wood Fire",
    blurb: "Vídeo real · forno artesanal",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(1669),
    imageUrl: MT(1669),
  }),
  gif({
    id: "anim_vapor_pizza",
    label: "Fatia Quente HD",
    blurb: "Vídeo real · queijo derretido",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(20913),
    imageUrl: MT(20913),
  }),
  gif({
    id: "anim_ember_pizza",
    label: "Pizza Spin 4K",
    blurb: "Vídeo real · mesa italiana",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(42469),
    imageUrl: MT(42469),
  }),
];

const ACAI: StoreBackground[] = [
  photo({
    id: "bg_acai_fruit",
    label: "Açaí Frutas",
    blurb: "Roxo intenso com frutas 4K",
    group: "acai",
    niches: ["acai", "açaí", "doceria"],
    wash: "#3B0764",
    imageUrl: U("photo-1654923064926-be7e64267a31"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_acai_marble",
    label: "Mármore Doce",
    blurb: "Mármore claro premium",
    group: "acai",
    niches: ["acai", "doceria", "confeitaria"],
    wash: "#FAF5FF",
    imageUrl: U("photo-1610701596007-11502861dcfa"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_acai_bowl",
    label: "Bowl Tropical",
    blurb: "Bowl cremoso com toppings",
    group: "acai",
    niches: ["acai"],
    wash: "#3B0764",
    imageUrl: U("photo-1488477181946-6428a0291777"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_acai_berry",
    label: "Berry Night",
    blurb: "Frutas vermelhas e roxo",
    group: "acai",
    niches: ["acai"],
    wash: "#2E1065",
    imageUrl: U("photo-1621470626617-5cee4f3af434"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_acai_sorvete",
    label: "Sorvete Soft",
    blurb: "Textura gelada premium",
    group: "acai",
    niches: ["acai", "sorvete"],
    wash: "#4C1D95",
    imageUrl: U("photo-1488900128323-21503983a07e"),
    dark: true,
    overlay: 0.42,
  }),
  photo({
    id: "bg_acai_granola",
    label: "Granola Glow",
    blurb: "Granola e frutas frescas",
    group: "acai",
    niches: ["acai"],
    wash: "#3B0764",
    imageUrl: U("photo-1490474418585-ba9bad8fd0ea"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_acai_milkshake",
    label: "Milkshake Roxo",
    blurb: "Shake cremoso açaí",
    group: "acai",
    niches: ["acai"],
    wash: "#2E1065",
    imageUrl: U("photo-1572490122747-3968b75cc699"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_acai_dessert",
    label: "Sobremesa Night",
    blurb: "Doce em destaque 4K",
    group: "acai",
    niches: ["acai", "doceria"],
    wash: "#1C1917",
    imageUrl: U("photo-1551024506-0bccd828d307"),
    dark: true,
    overlay: 0.5,
  }),
  gif({
    id: "anim_ondas_acai",
    label: "Smoothie Berry 4K",
    blurb: "Vídeo real · bowl gelado",
    group: "acai",
    niches: ["acai"],
    wash: "#2E1065",
    dark: true,
    videoUrl: M(43905),
    imageUrl: MT(43905),
  }),
  gif({
    id: "anim_aurora_acai",
    label: "Purple Pour HD",
    blurb: "Vídeo real · copo roxo",
    group: "acai",
    niches: ["acai"],
    wash: "#1E1B4B",
    dark: true,
    videoUrl: M(4589),
    imageUrl: MT(4589),
  }),
  gif({
    id: "anim_bubbles_acai",
    label: "Frost Blend",
    blurb: "Vídeo real · shake gelado",
    group: "acai",
    niches: ["acai", "sorvete"],
    wash: "#3B0764",
    dark: true,
    videoUrl: M(988),
    imageUrl: MT(988),
  }),
  gif({
    id: "anim_glitter_acai",
    label: "Berry Drift 4K",
    blurb: "Vídeo real · frutas & creme",
    group: "acai",
    niches: ["acai", "doceria"],
    wash: "#2E1065",
    dark: true,
    videoUrl: M(43914),
    imageUrl: MT(43914),
  }),
];

const MARMITARIA_ESPETINHOS: StoreBackground[] = [
  photo({
    id: "bg_grill_ember",
    label: "Churrasco Ember",
    blurb: "Brasas e carne na grelha",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco", "marmitaria", "restaurante"],
    wash: "#1C1917",
    imageUrl: U("photo-1555939594-58d7cb561ad1"),
    dark: true,
    overlay: 0.52,
  }),
  photo({
    id: "bg_grill_skewer",
    label: "Espeto Picanha",
    blurb: "Espetos na brasa 4K",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco"],
    wash: "#1C1917",
    imageUrl: U("photo-1529692236671-f1f6cf9683ba"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_grill_feast",
    label: "Mesa Grill",
    blurb: "Banquete de churrasco",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "restaurante", "marmitaria"],
    wash: "#292524",
    imageUrl: U("photo-1555939594-58d7cb561ad1"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_marmita_plate",
    label: "Prato Executivo",
    blurb: "Marmitaria / prato feito",
    group: "marmitaria_espetinhos",
    niches: ["marmitaria", "restaurante"],
    wash: "#1C1917",
    imageUrl: U("photo-1544025162-d76694265947"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_marmita_restaurant",
    label: "Restaurante Soft",
    blurb: "Ambiente gastronômico",
    group: "marmitaria_espetinhos",
    niches: ["marmitaria", "restaurante"],
    wash: "#292524",
    imageUrl: U("photo-1414235077428-338989a2e8c0"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_grill_frango",
    label: "Frango Brasa",
    blurb: "Espeto de frango na brasa",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco"],
    wash: "#1C1917",
    imageUrl: P(2233729),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_grill_combo",
    label: "Combo Churrasco",
    blurb: "Misto na grelha",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco", "marmitaria"],
    wash: "#0C0A09",
    imageUrl: P(533325),
    dark: true,
    overlay: 0.52,
  }),
  photo({
    id: "bg_marmita_salad",
    label: "Fresh Bowl",
    blurb: "Prato leve / acompanhamento",
    group: "marmitaria_espetinhos",
    niches: ["marmitaria", "restaurante"],
    wash: "#14532D",
    imageUrl: U("photo-1512621776951-a57141f2eefd"),
    dark: true,
    overlay: 0.42,
  }),
  gif({
    id: "anim_brasa_grill",
    label: "BBQ Flame 4K",
    blurb: "Vídeo real · brasa viva",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco", "marmitaria"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(25325),
    imageUrl: MT(25325),
  }),
  gif({
    id: "anim_vapor_grill",
    label: "Grill Smoke HD",
    blurb: "Vídeo real · fumaça na grelha",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "marmitaria"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(31741),
    imageUrl: MT(31741),
  }),
  gif({
    id: "anim_smoke_grill",
    label: "Steak Sizzle",
    blurb: "Vídeo real · carne na chapa",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco", "marmitaria"],
    wash: "#0C0A09",
    dark: true,
    videoUrl: M(12035),
    imageUrl: MT(12035),
  }),
  gif({
    id: "anim_ember_grill",
    label: "Espeto Ember 4K",
    blurb: "Vídeo real · churrasco close",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(45718),
    imageUrl: MT(45718),
  }),
  gif({
    id: "anim_kitchen_marmitaria",
    label: "Grill Kitchen 4K",
    blurb: "Vídeo real · carne na grelha",
    group: "marmitaria_espetinhos",
    niches: ["marmitaria", "restaurante", "grill"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(47827),
    imageUrl: MT(47827),
  }),
  gif({
    id: "anim_chef_grill_marmitaria",
    label: "Chef Grill HD",
    blurb: "Vídeo real · cozinha na brasa",
    group: "marmitaria_espetinhos",
    niches: ["marmitaria", "restaurante"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(4678),
    imageUrl: MT(4678),
  }),
  gif({
    id: "anim_stove_marmitaria",
    label: "Kitchen Steam 4K",
    blurb: "Vídeo real · fogão & vapor",
    group: "marmitaria_espetinhos",
    niches: ["marmitaria", "restaurante"],
    wash: "#292524",
    dark: true,
    videoUrl: M(24677),
    imageUrl: MT(24677),
  }),
];

const BEBIDAS: StoreBackground[] = [
  photo({
    id: "bg_bebidas_ice",
    label: "Beers on Ice",
    blurb: "Cervejas no gelo 4K",
    group: "bebidas",
    niches: ["bebidas", "cerveja", "disk", "gelada"],
    wash: "#0C1222",
    imageUrl: U("photo-1608270586620-248524c67de9"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_bebidas_pint",
    label: "Pilsen Close",
    blurb: "Copos de cerveja 4K",
    group: "bebidas",
    niches: ["bebidas", "cerveja", "disk"],
    wash: "#0F172A",
    imageUrl: U("photo-1436076863939-06870fe779c2"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_bebidas_wine",
    label: "Vinho Tinto",
    blurb: "Garrafa e taça 4K",
    group: "bebidas",
    niches: ["bebidas", "vinho", "adega"],
    wash: "#1C1917",
    imageUrl: U("photo-1510812431401-41d2bd2722f3"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_bebidas_cocktail",
    label: "Whisky Night",
    blurb: "Drinks & gelo 4K",
    group: "bebidas",
    niches: ["bebidas", "whisky", "disk"],
    wash: "#082F49",
    imageUrl: U("photo-1514362545857-3bc16c4c7d1b"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_bebidas_soda",
    label: "Refri Gelado",
    blurb: "Lata e garrafa 4K",
    group: "bebidas",
    niches: ["bebidas", "disk"],
    wash: "#0C4A6E",
    imageUrl: U("photo-1629203851122-3726ecdf080e"),
    dark: true,
    overlay: 0.42,
  }),
  photo({
    id: "bg_bebidas_water",
    label: "Água Mineral",
    blurb: "Garrafas cristalinas 4K",
    group: "bebidas",
    niches: ["bebidas", "disk"],
    wash: "#0E7490",
    imageUrl: U("photo-1548839140-29a749e1cf4d"),
    dark: true,
    overlay: 0.4,
  }),
  gif({
    id: "anim_pour_bebidas",
    label: "Beer Pour 4K",
    blurb: "Vídeo real · cerveja servida",
    group: "bebidas",
    niches: ["bebidas", "cerveja", "disk", "gelada"],
    wash: "#082F49",
    dark: true,
    videoUrl: M(43880),
    imageUrl: MT(43880),
  }),
  gif({
    id: "anim_foam_bebidas",
    label: "Foam Cascade 4K",
    blurb: "Vídeo real · espuma & bolhas",
    group: "bebidas",
    niches: ["bebidas", "cerveja", "disk"],
    wash: "#0C1222",
    dark: true,
    videoUrl: M(52413),
    imageUrl: MT(52413),
  }),
  gif({
    id: "anim_dark_pour_bebidas",
    label: "Dark Pour HD",
    blurb: "Vídeo real · cerveja escura",
    group: "bebidas",
    niches: ["bebidas", "cerveja"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(43882),
    imageUrl: MT(43882),
  }),
  gif({
    id: "anim_tap_bebidas",
    label: "Bar Tap 4K",
    blurb: "Vídeo real · torneira do bar",
    group: "bebidas",
    niches: ["bebidas", "disk", "gelada"],
    wash: "#083344",
    dark: true,
    videoUrl: M(40472),
    imageUrl: MT(40472),
  }),
];

const SUSHI: StoreBackground[] = [
  photo({
    id: "bg_sushi_bamboo",
    label: "Sushi Bamboo",
    blurb: "Bambu e textura zen",
    group: "sushi",
    niches: ["sushi", "japonesa"],
    wash: "#0F172A",
    imageUrl: U("photo-1579871494447-9811cf80d66c"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_sushi_zen",
    label: "Sushi Zen",
    blurb: "Pedra molhada e calma",
    group: "sushi",
    niches: ["sushi"],
    wash: "#042F2E",
    imageUrl: U("photo-1617196034796-73dfa7b1fd56"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_sushi_nigiri",
    label: "Nigiri Board",
    blurb: "Nigiri em tábua 4K",
    group: "sushi",
    niches: ["sushi"],
    wash: "#0F172A",
    imageUrl: U("photo-1611143669185-af224c5e3252"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_sushi_ramen",
    label: "Ramen Steam",
    blurb: "Tigela japonesa quente",
    group: "sushi",
    niches: ["sushi", "japonesa"],
    wash: "#1C1917",
    imageUrl: U("photo-1569718212165-3a8278d5f624"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_sushi_roll",
    label: "Hot Roll",
    blurb: "Roll crocante no combinado",
    group: "sushi",
    niches: ["sushi"],
    wash: "#0F172A",
    imageUrl: U("photo-1534422298391-e4f8c172dddb"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_sushi_boat",
    label: "Barca Premium",
    blurb: "Combinado em barca",
    group: "sushi",
    niches: ["sushi"],
    wash: "#042F2E",
    imageUrl: P(2323398),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_sushi_dark",
    label: "Dark Omase",
    blurb: "Fundo escuro gourmet",
    group: "sushi",
    niches: ["sushi"],
    wash: "#020617",
    imageUrl: U("photo-1553621042-f6e147245754"),
    dark: true,
    overlay: 0.52,
  }),
  photo({
    id: "bg_sushi_slate",
    label: "Slate Orient",
    blurb: "Pedra slate oriental",
    group: "sushi",
    niches: ["sushi"],
    wash: "#0F172A",
    imageUrl: U("photo-1499028344343-cd173ffc68a9"),
    dark: true,
    overlay: 0.55,
  }),
  gif({
    id: "anim_mint_sushi",
    label: "Sushi Platter 4K",
    blurb: "Vídeo real · nigiri & rolls",
    group: "sushi",
    niches: ["sushi"],
    wash: "#042F2E",
    dark: true,
    videoUrl: M(26259),
    imageUrl: MT(26259),
  }),
  gif({
    id: "anim_aurora_sushi",
    label: "Chef Roll HD",
    blurb: "Vídeo real · preparo zen",
    group: "sushi",
    niches: ["sushi"],
    wash: "#020617",
    dark: true,
    videoUrl: M(32518),
    imageUrl: MT(32518),
  }),
  gif({
    id: "anim_vapor_sushi",
    label: "Sashimi Soft",
    blurb: "Vídeo real · peixe fresco",
    group: "sushi",
    niches: ["sushi", "japonesa"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(5761),
    imageUrl: MT(5761),
  }),
  gif({
    id: "anim_ondas_sushi",
    label: "Wasabi Drift 4K",
    blurb: "Vídeo real · mesa oriental",
    group: "sushi",
    niches: ["sushi"],
    wash: "#042F2E",
    dark: true,
    videoUrl: M(11774),
    imageUrl: MT(11774),
  }),
];

const CAFE: StoreBackground[] = [
  photo({
    id: "bg_cafe_latte",
    label: "Latte Art",
    blurb: "Café cremoso close 4K",
    group: "cafe",
    niches: ["cafe", "café", "padaria"],
    wash: "#292524",
    imageUrl: U("photo-1495474472287-4d71bcdd2085"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_cafe_espresso",
    label: "Espresso Bar",
    blurb: "Balcão de cafeteria",
    group: "cafe",
    niches: ["cafe", "cafeteria"],
    wash: "#1C1917",
    imageUrl: U("photo-1514432324607-a09d9b4aefdd"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_cafe_pastry",
    label: "Padaria Warm",
    blurb: "Pães e confeitaria",
    group: "cafe",
    niches: ["cafe", "padaria"],
    wash: "#44403C",
    imageUrl: U("photo-1509440159596-0249088772ff"),
    dark: true,
    overlay: 0.42,
  }),
  photo({
    id: "bg_cafe_croissant",
    label: "Croissant Light",
    blurb: "Massa folhada dourada",
    group: "cafe",
    niches: ["cafe", "padaria"],
    wash: "#FFF7ED",
    imageUrl: U("photo-1555507036-ab1f4038808a"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_cafe_matcha",
    label: "Matcha Soft",
    blurb: "Bebida cremosa",
    group: "cafe",
    niches: ["cafe"],
    wash: "#14532D",
    imageUrl: U("photo-1572442388796-11668a67e53d"),
    dark: true,
    overlay: 0.42,
  }),
  photo({
    id: "bg_cafe_iced",
    label: "Iced Coffee",
    blurb: "Café gelado premium",
    group: "cafe",
    niches: ["cafe"],
    wash: "#292524",
    imageUrl: U("photo-1461023058943-07fcbe16d735"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_cafe_brunch",
    label: "Brunch Table",
    blurb: "Mesa de café da manhã",
    group: "cafe",
    niches: ["cafe", "padaria"],
    wash: "#FFFBEB",
    imageUrl: U("photo-1525351484163-7529414344d8"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_cafe_cake",
    label: "Cheesecake",
    blurb: "Doce de vitrine",
    group: "cafe",
    niches: ["cafe", "padaria", "confeitaria"],
    wash: "#44403C",
    imageUrl: U("photo-1578985545062-69928b1d9587"),
    dark: true,
    overlay: 0.42,
  }),
  gif({
    id: "anim_vapor_cafe",
    label: "Steam Latte 4K",
    blurb: "Vídeo real · vapor do café",
    group: "cafe",
    niches: ["cafe", "padaria"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(41865),
    imageUrl: MT(41865),
  }),
  gif({
    id: "anim_brilho_cafe",
    label: "Latte Art HD",
    blurb: "Vídeo real · leite derramado",
    group: "cafe",
    niches: ["cafe"],
    wash: "#292524",
    dark: true,
    videoUrl: M(810),
    imageUrl: MT(810),
  }),
  gif({
    id: "anim_ember_cafe",
    label: "Espresso Warm",
    blurb: "Vídeo real · xícara âmbar",
    group: "cafe",
    niches: ["cafe", "padaria"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(236),
    imageUrl: MT(236),
  }),
  gif({
    id: "anim_smoke_cafe",
    label: "Cake Rotate 4K",
    blurb: "Vídeo real · bolo confeitaria",
    group: "cafe",
    niches: ["cafe"],
    wash: "#0C0A09",
    dark: true,
    videoUrl: M(50018),
    imageUrl: MT(50018),
  }),
];

const SALAO: StoreBackground[] = [
  photo({
    id: "bg_salao_interior",
    label: "Salão Interior",
    blurb: "Ambiente de salão 4K",
    group: "salao",
    niches: ["salao", "salão", "beleza"],
    wash: "#1F1216",
    imageUrl: U("photo-1560066984-138dadb4c035"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_salao_rosegold",
    label: "Rose Gold",
    blurb: "Rose gold suave",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#1F1216",
    imageUrl: U("photo-1522337360788-8b13dee7a37e"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_salao_makeup",
    label: "Beauty Desk",
    blurb: "Bancada de maquiagem",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#4C0519",
    imageUrl: U("photo-1487412947147-5cebf100ffc2"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_salao_hair",
    label: "Hair Studio",
    blurb: "Cabelo e styling",
    group: "salao",
    niches: ["salao", "cabelo"],
    wash: "#1C1917",
    imageUrl: U("photo-1519699047748-de8e457a634e"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_salao_champagne",
    label: "Champagne Soft",
    blurb: "Champanhe luminoso",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#FFF7ED",
    imageUrl: U("photo-1519014816548-bf5fe059798b"),
    dark: false,
    overlay: 0.3,
  }),
  photo({
    id: "bg_salao_spa",
    label: "Spa Glow",
    blurb: "Toalhas e pedras",
    group: "salao",
    niches: ["salao", "spa", "beleza"],
    wash: "#ECFEFF",
    imageUrl: U("photo-1540555700478-4be289fbecef"),
    dark: false,
    overlay: 0.32,
  }),
  photo({
    id: "bg_salao_mirror",
    label: "Espelho Soft",
    blurb: "Espelho e luz quente",
    group: "salao",
    niches: ["salao"],
    wash: "#1F1216",
    imageUrl: U("photo-1632345031435-8727f6897d53"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_salao_tools",
    label: "Tools Luxe",
    blurb: "Ferramentas de beleza",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#44403C",
    imageUrl: U("photo-1522338140262-f46f5913618a"),
    dark: true,
    overlay: 0.45,
  }),
  gif({
    id: "anim_petal_salao",
    label: "Hair Studio 4K",
    blurb: "Vídeo real · salão beauty",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#4C0519",
    dark: true,
    videoUrl: M(43232),
    imageUrl: MT(43232),
  }),
  gif({
    id: "anim_brilho_salao",
    label: "Brush Soft HD",
    blurb: "Vídeo real · escova & brilho",
    group: "salao",
    niches: ["salao"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(14336),
    imageUrl: MT(14336),
  }),
  gif({
    id: "anim_glitter_salao",
    label: "Cut Close 4K",
    blurb: "Vídeo real · corte precision",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#4C0519",
    dark: true,
    videoUrl: M(40126),
    imageUrl: MT(40126),
  }),
  gif({
    id: "anim_spotlight_salao",
    label: "Salon Light",
    blurb: "Vídeo real · luz de studio",
    group: "salao",
    niches: ["salao"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(49556),
    imageUrl: MT(49556),
  }),
];

const UNHAS_SOBRANCELHA: StoreBackground[] = [
  photo({
    id: "bg_nails_desk",
    label: "Nail Desk",
    blurb: "Bancada de unhas 4K",
    group: "unhas_sobrancelha",
    niches: ["unhas", "nails", "manicure"],
    wash: "#1F1216",
    imageUrl: U("photo-1604654894610-df63bc536371"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_nails_art",
    label: "Nail Art",
    blurb: "Nail art em close",
    group: "unhas_sobrancelha",
    niches: ["unhas", "nails"],
    wash: "#4C0519",
    imageUrl: U("photo-1572743686183-729b40b9230e"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_nails_gel",
    label: "Banho de Gel",
    blurb: "Gel + lâmpada LED",
    group: "unhas_sobrancelha",
    niches: ["unhas"],
    wash: "#1F1216",
    imageUrl: P(3997391),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_nails_polish",
    label: "Esmalte Luxe",
    blurb: "Esmaltes e brilho",
    group: "unhas_sobrancelha",
    niches: ["unhas", "manicure"],
    wash: "#FFF7ED",
    imageUrl: U("photo-1519014816548-bf5fe059798b"),
    dark: false,
    overlay: 0.3,
  }),
  photo({
    id: "bg_brow_close",
    label: "Brow Close",
    blurb: "Sobrancelha em destaque",
    group: "unhas_sobrancelha",
    niches: ["sobrancelha", "cilios"],
    wash: "#1C1917",
    imageUrl: P(3373716),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_brow_spa",
    label: "Beauty Spa",
    blurb: "Estética facial suave",
    group: "unhas_sobrancelha",
    niches: ["sobrancelha", "estetica", "unhas"],
    wash: "#ECFEFF",
    imageUrl: U("photo-1540555700478-4be289fbecef"),
    dark: false,
    overlay: 0.32,
  }),
  photo({
    id: "bg_nails_tools",
    label: "Kit Manicure",
    blurb: "Ferramentas e verniz",
    group: "unhas_sobrancelha",
    niches: ["unhas", "manicure"],
    wash: "#292524",
    imageUrl: U("photo-1632345031435-8727f6897d53"),
    dark: true,
    overlay: 0.48,
  }),
  photo({
    id: "bg_brow_glow",
    label: "Glow Facial",
    blurb: "Pele e sobrancelha",
    group: "unhas_sobrancelha",
    niches: ["sobrancelha", "estetica"],
    wash: "#1F1216",
    imageUrl: U("photo-1487412947147-5cebf100ffc2"),
    dark: true,
    overlay: 0.45,
  }),
  gif({
    id: "anim_petal_nails",
    label: "Manicure 4K",
    blurb: "Vídeo real · esmalte close",
    group: "unhas_sobrancelha",
    niches: ["unhas", "sobrancelha"],
    wash: "#4C0519",
    dark: true,
    videoUrl: M(13088),
    imageUrl: MT(13088),
  }),
  gif({
    id: "anim_brilho_nails",
    label: "Nail Polish HD",
    blurb: "Vídeo real · verniz vermelho",
    group: "unhas_sobrancelha",
    niches: ["unhas", "sobrancelha"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(23554),
    imageUrl: MT(23554),
  }),
  gif({
    id: "anim_glitter_nails",
    label: "File Soft 4K",
    blurb: "Vídeo real · lixa & brilho",
    group: "unhas_sobrancelha",
    niches: ["unhas", "manicure"],
    wash: "#4C0519",
    dark: true,
    videoUrl: M(7167),
    imageUrl: MT(7167),
  }),
  gif({
    id: "anim_spotlight_nails",
    label: "UV Cure Glow",
    blurb: "Vídeo real · cabine UV",
    group: "unhas_sobrancelha",
    niches: ["unhas", "sobrancelha"],
    wash: "#292524",
    dark: true,
    videoUrl: M(15806),
    imageUrl: MT(15806),
  }),
];

const BARBEARIA: StoreBackground[] = [
  photo({
    id: "bg_barber_wood",
    label: "Barber Wood",
    blurb: "Madeira clássica de barbearia",
    group: "barbearia",
    niches: ["barbearia", "barber"],
    wash: "#1C1917",
    imageUrl: U("photo-1585747860715-2ba37e788b70"),
    dark: true,
    overlay: 0.55,
  }),
  photo({
    id: "bg_barber_leather",
    label: "Barber Leather",
    blurb: "Couro e metal",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#0C0A09",
    imageUrl: U("photo-1503951914875-452162b0f3f1"),
    dark: true,
    overlay: 0.55,
  }),
  photo({
    id: "bg_barber_concrete",
    label: "Barber Concrete",
    blurb: "Concreto industrial",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#18181B",
    imageUrl: U("photo-1497366216548-37526070297c"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_barber_cut",
    label: "Fade Cut",
    blurb: "Corte em close 4K",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#1C1917",
    imageUrl: U("photo-1621605815971-fbc98d665033"),
    dark: true,
    overlay: 0.52,
  }),
  photo({
    id: "bg_barber_tools",
    label: "Navalha Tools",
    blurb: "Ferramentas clássicas",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#292524",
    imageUrl: U("photo-1521590832167-7bcbfaa6381f"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_barber_chair",
    label: "Cadeira Clássica",
    blurb: "Interior de barbearia",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#0C0A09",
    imageUrl: U("photo-1599351431202-1e0f0137899a"),
    dark: true,
    overlay: 0.52,
  }),
  photo({
    id: "bg_barber_shop",
    label: "Shop Neon Soft",
    blurb: "Fachada / vitrine barber",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#18181B",
    imageUrl: U("photo-1585747860715-2ba37e788b70"),
    dark: true,
    overlay: 0.55,
  }),
  photo({
    id: "bg_barber_beard",
    label: "Beard Care",
    blurb: "Barba e grooming",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#1C1917",
    imageUrl: U("photo-1503951914875-452162b0f3f1"),
    dark: true,
    overlay: 0.55,
  }),
  gif({
    id: "anim_brilho_barber",
    label: "Clipper Close 4K",
    blurb: "Vídeo real · máquina na nuca",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#1C1917",
    dark: true,
    videoUrl: M(43242),
    imageUrl: MT(43242),
  }),
  gif({
    id: "anim_slate_barber",
    label: "Fade Studio HD",
    blurb: "Vídeo real · corte clássico",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(43241),
    imageUrl: MT(43241),
  }),
  gif({
    id: "anim_smoke_barber",
    label: "Beard Line",
    blurb: "Vídeo real · contorno barba",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#0C0A09",
    dark: true,
    videoUrl: M(40127),
    imageUrl: MT(40127),
  }),
  gif({
    id: "anim_ember_barber",
    label: "Barber Chair 4K",
    blurb: "Vídeo real · atendimento",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#1C0A00",
    dark: true,
    videoUrl: M(43243),
    imageUrl: MT(43243),
  }),
];

const CLINICA: StoreBackground[] = [
  photo({
    id: "bg_clinica_spa",
    label: "Clínica Spa",
    blurb: "Spa pedras e toalhas",
    group: "clinica",
    niches: ["clinica", "spa", "saude"],
    wash: "#ECFEFF",
    imageUrl: U("photo-1540555700478-4be289fbecef"),
    dark: false,
    overlay: 0.32,
  }),
  photo({
    id: "bg_clinica_facial",
    label: "Facial Care",
    blurb: "Tratamento facial 4K",
    group: "clinica",
    niches: ["clinica", "estetica"],
    wash: "#F0FDFA",
    imageUrl: U("photo-1570172619644-dfd03ed5d881"),
    dark: false,
    overlay: 0.3,
  }),
  photo({
    id: "bg_clinica_clean",
    label: "Clean White",
    blurb: "Ambiente clínico limpo",
    group: "clinica",
    niches: ["clinica"],
    wash: "#F8FAFC",
    imageUrl: U("photo-1515377905703-c4788e51af15"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_clinica_massage",
    label: "Massagem Soft",
    blurb: "Bem-estar e relax",
    group: "clinica",
    niches: ["clinica", "spa"],
    wash: "#ECFEFF",
    imageUrl: U("photo-1544161515-4ab6ce6db874"),
    dark: false,
    overlay: 0.3,
  }),
  photo({
    id: "bg_clinica_skincare",
    label: "Skincare Desk",
    blurb: "Bancada estética",
    group: "clinica",
    niches: ["clinica", "estetica"],
    wash: "#FFF7ED",
    imageUrl: U("photo-1616394584738-fc6e612e71b9"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_clinica_towels",
    label: "Toalhas Spa",
    blurb: "Toalhas e aromas",
    group: "clinica",
    niches: ["clinica", "spa"],
    wash: "#F0F9FF",
    imageUrl: U("photo-1540555700478-4be289fbecef"),
    dark: false,
    overlay: 0.32,
  }),
  photo({
    id: "bg_clinica_minimal",
    label: "Minimal Clinic",
    blurb: "Minimal claro comercial",
    group: "clinica",
    niches: ["clinica", "loja"],
    wash: "#F8FAFC",
    imageUrl: U("photo-1497366216548-37526070297c"),
    dark: true,
    overlay: 0.45,
  }),
  photo({
    id: "bg_clinica_glow",
    label: "Glow Therapy",
    blurb: "Luz suave terapêutica",
    group: "clinica",
    niches: ["clinica"],
    wash: "#FEF3C7",
    imageUrl: U("photo-1487412947147-5cebf100ffc2"),
    dark: false,
    overlay: 0.3,
  }),
  gif({
    id: "anim_mint_clinica",
    label: "Spa Hands 4K",
    blurb: "Vídeo real · massagem suave",
    group: "clinica",
    niches: ["clinica", "spa"],
    wash: "#042F2E",
    dark: true,
    videoUrl: M(51169),
    imageUrl: MT(51169),
  }),
  gif({
    id: "anim_aurora_clinica",
    label: "Facial Soft HD",
    blurb: "Vídeo real · tratamento facial",
    group: "clinica",
    niches: ["clinica"],
    wash: "#020617",
    dark: true,
    videoUrl: M(51170),
    imageUrl: MT(51170),
  }),
  gif({
    id: "anim_vapor_clinica",
    label: "Oil Ritual",
    blurb: "Vídeo real · óleos spa",
    group: "clinica",
    niches: ["clinica", "spa"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(51180),
    imageUrl: MT(51180),
  }),
  gif({
    id: "anim_spotlight_clinica",
    label: "Wellness Calm 4K",
    blurb: "Vídeo real · clínica zen",
    group: "clinica",
    niches: ["clinica"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(52171),
    imageUrl: MT(52171),
  }),
];

const PET: StoreBackground[] = [
  photo({
    id: "bg_pet_pastel",
    label: "Pet Pastel",
    blurb: "Pastel suave para pet shops",
    group: "pet",
    niches: ["pet", "petshop"],
    wash: "#F0F9FF",
    imageUrl: U("photo-1587300003388-59208cc962cb"),
    dark: false,
    overlay: 0.25,
  }),
  photo({
    id: "bg_pet_dog",
    label: "Dog Soft",
    blurb: "Cão em destaque 4K",
    group: "pet",
    niches: ["pet"],
    wash: "#FEF3C7",
    imageUrl: U("photo-1548199973-03cce0bbc87b"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_pet_cat",
    label: "Cat Lounge",
    blurb: "Gato aconchegante",
    group: "pet",
    niches: ["pet"],
    wash: "#FDF2F8",
    imageUrl: U("photo-1516734212186-a967f81ad0d7"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_pet_groom",
    label: "Grooming Spa",
    blurb: "Banho e tosa",
    group: "pet",
    niches: ["pet", "petshop"],
    wash: "#ECFEFF",
    imageUrl: U("photo-1516734212186-a967f81ad0d7"),
    dark: false,
    overlay: 0.3,
  }),
  photo({
    id: "bg_pet_food",
    label: "Ração Premium",
    blurb: "Pote de ração 4K",
    group: "pet",
    niches: ["pet"],
    wash: "#FFF7ED",
    imageUrl: U("photo-1589924691995-400dc9ecc119"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_pet_walk",
    label: "Passeio Soft",
    blurb: "Pet ao ar livre",
    group: "pet",
    niches: ["pet"],
    wash: "#F0FDF4",
    imageUrl: U("photo-1450778869180-41d0601e046e"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_pet_vet",
    label: "Vet Care",
    blurb: "Cuidado veterinário",
    group: "pet",
    niches: ["pet", "veterinaria"],
    wash: "#EFF6FF",
    imageUrl: U("photo-1628009368231-7bb7cfcb0def"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_pet_toys",
    label: "Toys Pastel",
    blurb: "Brinquedos e carinho",
    group: "pet",
    niches: ["pet"],
    wash: "#FDF4FF",
    imageUrl: U("photo-1548199973-03cce0bbc87b"),
    dark: false,
    overlay: 0.28,
  }),
  gif({
    id: "anim_mint_pet",
    label: "Dog Soft 4K",
    blurb: "Vídeo real · pet carinhoso",
    group: "pet",
    niches: ["pet"],
    wash: "#042F2E",
    dark: true,
    videoUrl: M(1479),
    imageUrl: MT(1479),
  }),
  gif({
    id: "anim_aurora_pet",
    label: "Puppy Play HD",
    blurb: "Vídeo real · energia pet",
    group: "pet",
    niches: ["pet"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(45868),
    imageUrl: MT(45868),
  }),
  gif({
    id: "anim_bubbles_pet",
    label: "Happy Paws",
    blurb: "Vídeo real · passeio & brilho",
    group: "pet",
    niches: ["pet", "petshop"],
    wash: "#064E3B",
    dark: true,
    videoUrl: M(1548),
    imageUrl: MT(1548),
  }),
  gif({
    id: "anim_glitter_pet",
    label: "Pet Portrait 4K",
    blurb: "Vídeo real · close fofo",
    group: "pet",
    niches: ["pet"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(1552),
    imageUrl: MT(1552),
  }),
];

const LOJA: StoreBackground[] = [
  photo({
    id: "bg_loja_minimal",
    label: "Retail Minimal",
    blurb: "Minimal claro para varejo",
    group: "loja",
    niches: ["loja", "varejo", "retail"],
    wash: "#F8FAFC",
    imageUrl: U("photo-1441986300917-64674bd600d8"),
    dark: false,
    overlay: 0.22,
  }),
  photo({
    id: "bg_loja_shelf",
    label: "Prateleira Soft",
    blurb: "Prateleiras organizadas",
    group: "loja",
    niches: ["loja", "comercio"],
    wash: "#F8FAFC",
    imageUrl: U("photo-1472851294608-062f824d29cc"),
    dark: false,
    overlay: 0.25,
  }),
  photo({
    id: "bg_loja_bag",
    label: "Shopping Bag",
    blurb: "Sacola e checkout",
    group: "loja",
    niches: ["loja", "varejo"],
    wash: "#FFF7ED",
    imageUrl: U("photo-1607083206869-4c7672e72a8a"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_loja_counter",
    label: "Balcão Varejo",
    blurb: "Atendimento no balcão",
    group: "loja",
    niches: ["loja"],
    wash: "#F1F5F9",
    imageUrl: U("photo-1556742049-0cfed4f6a45d"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_loja_card",
    label: "Pagamento Soft",
    blurb: "Checkout e cartão",
    group: "loja",
    niches: ["loja"],
    wash: "#EFF6FF",
    imageUrl: U("photo-1556740738-b6a63e27c4df"),
    dark: false,
    overlay: 0.28,
  }),
  photo({
    id: "bg_loja_window",
    label: "Vitrine Day",
    blurb: "Vitrine iluminada",
    group: "loja",
    niches: ["loja", "comercio"],
    wash: "#F8FAFC",
    imageUrl: U("photo-1441986300917-64674bd600d8"),
    dark: false,
    overlay: 0.22,
  }),
  photo({
    id: "bg_loja_concrete",
    label: "Concrete Retail",
    blurb: "Concreto comercial",
    group: "loja",
    niches: ["loja", "oficina"],
    wash: "#18181B",
    imageUrl: U("photo-1497366216548-37526070297c"),
    dark: true,
    overlay: 0.5,
  }),
  photo({
    id: "bg_loja_service",
    label: "Serviço Local",
    blurb: "Comércio de bairro",
    group: "loja",
    niches: ["loja", "comercio", "oficina"],
    wash: "#F1F5F9",
    imageUrl: U("photo-1521791136064-7986c2920216"),
    dark: false,
    overlay: 0.28,
  }),
  gif({
    id: "anim_slate_loja",
    label: "Retail Walk 4K",
    blurb: "Vídeo real · corredor loja",
    group: "loja",
    niches: ["loja", "varejo"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(49137),
    imageUrl: MT(49137),
  }),
  gif({
    id: "anim_aurora_loja",
    label: "Shopping Soft HD",
    blurb: "Vídeo real · sacolas & luz",
    group: "loja",
    niches: ["loja"],
    wash: "#020617",
    dark: true,
    videoUrl: M(4147),
    imageUrl: MT(4147),
  }),
  gif({
    id: "anim_spotlight_loja",
    label: "Vitrine Sweep",
    blurb: "Vídeo real · prateleira viva",
    group: "loja",
    niches: ["loja", "varejo"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(15914),
    imageUrl: MT(15914),
  }),
  gif({
    id: "anim_brilho_loja",
    label: "Checkout Glow 4K",
    blurb: "Vídeo real · varejo premium",
    group: "loja",
    niches: ["loja", "comercio"],
    wash: "#0F172A",
    dark: true,
    videoUrl: M(49381),
    imageUrl: MT(49381),
  }),
];

export const STORE_BACKGROUNDS: StoreBackground[] = [
  ...UNIVERSAL,
  ...HAMBURGUERIA_LANCHES,
  ...PIZZARIA,
  ...ACAI,
  ...MARMITARIA_ESPETINHOS,
  ...BEBIDAS,
  ...SUSHI,
  ...CAFE,
  ...SALAO,
  ...UNHAS_SOBRANCELHA,
  ...BARBEARIA,
  ...CLINICA,
  ...PET,
  ...LOJA,
];

const BY_ID = Object.fromEntries(
  STORE_BACKGROUNDS.map((t) => [t.id, t]),
) as Record<string, StoreBackground>;

export function normalizeNicheKey(raw: string | null | undefined): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function getStoreBackground(
  id: string | null | undefined,
): StoreBackground {
  if (id && BY_ID[id]) return BY_ID[id];
  return BY_ID.classic_light;
}

export function isStoreBackgroundId(value: unknown): value is string {
  return typeof value === "string" && value in BY_ID;
}

export type OfficialNicheMotion = {
  background_type: "video";
  background_video_url: string;
  posterUrl: string;
  themeId: string;
};

const NICHE_MOTION_ALIAS: Record<string, string> = {
  "disk bebidas": "bebidas",
  "salao & beleza": "salao",
  "salao e beleza": "salao",
  beleza: "salao",
  "manicure & unhas": "manicure",
  "manicure e unhas": "manicure",
  unhas: "unhas",
  "pet shop": "pet",
  petshop: "pet",
  generico: "loja",
  generic: "loja",
  geral: "loja",
  outro: "loja",
};

/**
 * Official looping niche video + 4K still poster from this catalog.
 * Generic / unknown niches use the varejo loop.
 */
export function officialNicheLiveBackground(
  nicho?: string | null,
): OfficialNicheMotion {
  const key = normalizeNicheKey(nicho).replace(/&/g, " e ");
  const aliased = NICHE_MOTION_ALIAS[key] || key;
  const group = groupForNiche(aliased) || groupForNiche(key) || "loja";
  const videos = STORE_BACKGROUNDS.filter(
    (item) => item.kind === "video" && item.group === group && item.videoUrl,
  );
  const photos = STORE_BACKGROUNDS.filter(
    (item) => item.kind === "photo" && item.group === group && item.imageUrl,
  );
  const video = videos[0] || STORE_BACKGROUNDS.find((item) => item.kind === "video" && item.videoUrl);
  const poster =
    photos[0]?.imageUrl ||
    video?.imageUrl ||
    "";
  return {
    background_type: "video",
    background_video_url: String(video?.videoUrl || "").trim(),
    posterUrl: poster,
    themeId: video?.id || "classic_light",
  };
}

/** Resolve which gallery group best matches a store niche. */
export function groupForNiche(
  nicho?: string | null,
): StoreBackgroundGroupId | null {
  const n = normalizeNicheKey(nicho);
  if (!n) return null;
  for (const g of STORE_BACKGROUND_GROUPS) {
    if (g.niches.some((tag) => n.includes(tag) || tag.includes(n))) {
      return g.id;
    }
  }
  return null;
}

/** Recommended backgrounds for a niche (universal solids/anims + matching group). */
export function recommendedStoreBackgrounds(
  nicho?: string | null,
): StoreBackground[] {
  const group = groupForNiche(nicho);
  const n = normalizeNicheKey(nicho);
  return STORE_BACKGROUNDS.filter((t) => {
    if (t.group === "universal") return true;
    if (group && t.group === group) return true;
    if (!n) return false;
    return t.niches.some((tag) => n.includes(tag) || tag.includes(n));
  });
}

export function allStoreBackgrounds(): StoreBackground[] {
  return STORE_BACKGROUNDS.slice();
}

/** Map niche-specific animated aliases onto base soft anim engines. */
export function resolveAnimatedEngineId(themeId: string): string {
  if (
    themeId === "anim_brasa" ||
    themeId.startsWith("anim_brasa_")
  ) {
    return "anim_brasa";
  }
  if (
    themeId === "anim_brilho" ||
    themeId.startsWith("anim_brilho_")
  ) {
    return "anim_brilho";
  }
  if (
    themeId === "anim_ondas" ||
    themeId.startsWith("anim_ondas_")
  ) {
    return "anim_ondas";
  }
  if (
    themeId === "anim_aurora" ||
    themeId.startsWith("anim_aurora_")
  ) {
    return "anim_aurora";
  }
  if (
    themeId === "anim_vapor" ||
    themeId.startsWith("anim_vapor_")
  ) {
    return "anim_vapor";
  }
  if (
    themeId === "anim_petal" ||
    themeId.startsWith("anim_petal_")
  ) {
    return "anim_petal";
  }
  if (
    themeId === "anim_mint" ||
    themeId.startsWith("anim_mint_")
  ) {
    return "anim_mint";
  }
  if (
    themeId === "anim_slate" ||
    themeId.startsWith("anim_slate_")
  ) {
    return "anim_slate";
  }
  if (
    themeId === "anim_smoke" ||
    themeId.startsWith("anim_smoke_")
  ) {
    return "anim_smoke";
  }
  if (
    themeId === "anim_ember" ||
    themeId.startsWith("anim_ember_")
  ) {
    return "anim_ember";
  }
  if (
    themeId === "anim_bubbles" ||
    themeId.startsWith("anim_bubbles_")
  ) {
    return "anim_bubbles";
  }
  if (
    themeId === "anim_glitter" ||
    themeId.startsWith("anim_glitter_")
  ) {
    return "anim_glitter";
  }
  if (
    themeId === "anim_spotlight" ||
    themeId.startsWith("anim_spotlight_")
  ) {
    return "anim_spotlight";
  }
  return themeId;
}

/** Niche real MP4 loops for the dedicated gallery tab (3–4 per group). */
export function gifMotionBackgroundsForNiche(
  nicho?: string | null,
): StoreBackground[] {
  const group = groupForNiche(nicho);
  const nicheGifs = STORE_BACKGROUNDS.filter(
    (t) =>
      (t.kind === "video" || t.badge === "GIF") && t.group !== "universal",
  );
  if (group) {
    const matched = nicheGifs.filter((t) => t.group === group);
    if (matched.length) return matched;
  }
  const n = normalizeNicheKey(nicho);
  if (n) {
    const tagged = nicheGifs.filter((t) =>
      t.niches.some((tag) => n.includes(tag) || tag.includes(n)),
    );
    if (tagged.length) return tagged;
  }
  // No niche → show one sample from each group (first GIF per group).
  const seen = new Set<string>();
  const samples: StoreBackground[] = [];
  for (const t of nicheGifs) {
    if (seen.has(t.group)) continue;
    seen.add(t.group);
    samples.push(t);
  }
  return samples;
}

export function isCustomGifThemeId(id: string | null | undefined): boolean {
  return id === "custom_gif" || id === "custom_gif_video";
}

export function isLoopVideoThemeId(id: string | null | undefined): boolean {
  return id === "custom_gif_video";
}

/** Every unique photo URL that should return HTTP 200 at w=2560. */
export function listStoreBackgroundPhotoUrls(): string[] {
  return Array.from(
    new Set(
      STORE_BACKGROUNDS.filter((t) => t.kind === "photo" && t.imageUrl).map(
        (t) => t.imageUrl as string,
      ),
    ),
  );
}

/** Every unique niche MP4 URL that should return HTTP 200 + video/mp4. */
export function listStoreBackgroundVideoUrls(): string[] {
  return Array.from(
    new Set(
      STORE_BACKGROUNDS.filter((t) => t.kind === "video" && t.videoUrl).map(
        (t) => t.videoUrl as string,
      ),
    ),
  );
}

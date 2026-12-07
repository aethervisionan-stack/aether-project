/**
 * Niche storefront page backgrounds — 4K photos (w=2560) + soft ~60fps animated
 * atmospheres for Live Customization Studio (/demo, /previa, /painel).
 *
 * Groups mirror the product niches (15 categories folded into 12 gallery groups).
 */

const U = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2560&q=92&fm=jpg&sat=12&con=10`;

const P = (id: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=2560`;

export type StoreBackgroundKind = "solid" | "photo" | "animated";

/** Gallery niche groups (user list). */
export type StoreBackgroundGroupId =
  | "universal"
  | "hamburgueria_lanches"
  | "pizzaria"
  | "acai"
  | "marmitaria_espetinhos"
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
  dark: boolean;
  overlay?: number;
  preview: string;
  /** Gallery badge — GIF = niche motion loops tab */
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

/** Niche-exclusive GIF / motion loops (CSS · SVG · canvas · light media). */
function gif(
  partial: Omit<StoreBackground, "kind" | "badge" | "preview" | "imageUrl"> & {
    preview: string;
  },
): StoreBackground {
  return {
    ...partial,
    kind: "animated",
    badge: "GIF",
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
    label: "Brasa & Faíscas",
    blurb: "Loop leve 60fps · grelha",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 30% 80%,#F97316,transparent 40%),linear-gradient(180deg,#1C0A00,#431407)",
  }),
  gif({
    id: "anim_vapor_burger",
    label: "Vapor Grill",
    blurb: "Névoa quente da chapa",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 100%,rgba(255,255,255,0.22),transparent 55%),linear-gradient(180deg,#44403C,#1C1917)",
  }),
  gif({
    id: "anim_smoke_burger",
    label: "Fumaça Soft",
    blurb: "Fumaça CSS mobile-safe",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches"],
    wash: "#0C0A09",
    dark: true,
    preview:
      "radial-gradient(ellipse at 40% 90%,rgba(214,211,209,0.28),transparent 50%),linear-gradient(180deg,#292524,#0C0A09)",
  }),
  gif({
    id: "anim_ember_burger",
    label: "Ember Pulse",
    blurb: "Brasas pulsantes leves",
    group: "hamburgueria_lanches",
    niches: ["hamburgueria", "lanches", "burger"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 55% 75%,#FB923C,transparent 38%),linear-gradient(165deg,#1C0A00,#9A3412)",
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
    label: "Forno Brasa",
    blurb: "Faíscas do forno 60fps",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 35% 85%,#FB923C,transparent 42%),linear-gradient(180deg,#1C0A00,#7C2D12)",
  }),
  gif({
    id: "anim_brilho_pizza",
    label: "Queijo Dourado",
    blurb: "Brilho dourado derretido",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(circle at 60% 40%,#FBBF24,transparent 38%),linear-gradient(160deg,#292524,#92400E)",
  }),
  gif({
    id: "anim_vapor_pizza",
    label: "Farinha Drift",
    blurb: "Névoa de farinha suave",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 100%,rgba(255,255,255,0.26),transparent 55%),linear-gradient(180deg,#44403C,#1C1917)",
  }),
  gif({
    id: "anim_ember_pizza",
    label: "Ember Oven",
    blurb: "Brasas do forno a lenha",
    group: "pizzaria",
    niches: ["pizzaria", "pizza"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 45% 80%,#F97316,transparent 40%),linear-gradient(170deg,#1C0A00,#9A3412)",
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
    label: "Ondas Roxas",
    blurb: "Roxo fluido 60fps",
    group: "acai",
    niches: ["acai"],
    wash: "#2E1065",
    dark: true,
    preview:
      "radial-gradient(circle at 25% 55%,#C084FC,transparent 42%),linear-gradient(180deg,#2E1065,#701A75)",
  }),
  gif({
    id: "anim_aurora_acai",
    label: "Aurora Berry",
    blurb: "Aurora roxa e magenta",
    group: "acai",
    niches: ["acai"],
    wash: "#1E1B4B",
    dark: true,
    preview:
      "linear-gradient(125deg,#3B0764,#6B21A8 45%,#9D174D 75%,#831843)",
  }),
  gif({
    id: "anim_bubbles_acai",
    label: "Bolhas Frost",
    blurb: "Bolhas geladas leves",
    group: "acai",
    niches: ["acai", "sorvete"],
    wash: "#3B0764",
    dark: true,
    preview:
      "radial-gradient(circle at 30% 40%,rgba(233,213,255,0.35),transparent 35%),linear-gradient(180deg,#3B0764,#701A75)",
  }),
  gif({
    id: "anim_glitter_acai",
    label: "Purple Shimmer",
    blurb: "Brilho açaí mobile-safe",
    group: "acai",
    niches: ["acai", "doceria"],
    wash: "#2E1065",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#E879F9,transparent 38%),linear-gradient(150deg,#2E1065,#9D174D)",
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
    label: "Brasa Churras",
    blurb: "Faíscas de grelha 60fps",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco", "marmitaria"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 40% 90%,#F97316,transparent 40%),linear-gradient(180deg,#1C0A00,#7C2D12)",
  }),
  gif({
    id: "anim_vapor_grill",
    label: "Fumaça Grill",
    blurb: "Vapor suave da churrasqueira",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "marmitaria"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 110%,rgba(255,255,255,0.2),transparent 50%),linear-gradient(180deg,#44403C,#0C0A09)",
  }),
  gif({
    id: "anim_smoke_grill",
    label: "Heat Wave",
    blurb: "Ondas de calor leves",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco", "marmitaria"],
    wash: "#0C0A09",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 85%,rgba(251,146,60,0.28),transparent 52%),linear-gradient(180deg,#292524,#0C0A09)",
  }),
  gif({
    id: "anim_ember_grill",
    label: "Ember Skewer",
    blurb: "Brasas de espeto",
    group: "marmitaria_espetinhos",
    niches: ["espetinhos", "churrasco"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 60% 78%,#FB923C,transparent 40%),linear-gradient(165deg,#1C0A00,#9A3412)",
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
    label: "Mint Wave",
    blurb: "Drift verde água 60fps",
    group: "sushi",
    niches: ["sushi"],
    wash: "#042F2E",
    dark: true,
    preview:
      "radial-gradient(circle at 65% 35%,#2DD4BF,transparent 42%),linear-gradient(180deg,#042F2E,#0F766E)",
  }),
  gif({
    id: "anim_aurora_sushi",
    label: "Aurora Zen",
    blurb: "Aurora teal e índigo",
    group: "sushi",
    niches: ["sushi"],
    wash: "#020617",
    dark: true,
    preview:
      "linear-gradient(120deg,#042F2E,#1E3A8A 45%,#312E81 75%,#0F172A)",
  }),
  gif({
    id: "anim_vapor_sushi",
    label: "Soft Fog",
    blurb: "Névoa zen leve",
    group: "sushi",
    niches: ["sushi", "japonesa"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 100%,rgba(165,243,252,0.22),transparent 55%),linear-gradient(180deg,#1E293B,#0F172A)",
  }),
  gif({
    id: "anim_ondas_sushi",
    label: "Ocean Drift",
    blurb: "Ondas oceano soft",
    group: "sushi",
    niches: ["sushi"],
    wash: "#042F2E",
    dark: true,
    preview:
      "radial-gradient(circle at 20% 55%,#2DD4BF,transparent 40%),linear-gradient(180deg,#042F2E,#164E63)",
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
    label: "Steam Rise",
    blurb: "Névoa quente 60fps",
    group: "cafe",
    niches: ["cafe", "padaria"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 100%,rgba(253,230,138,0.25),transparent 55%),linear-gradient(180deg,#44403C,#1C1917)",
  }),
  gif({
    id: "anim_brilho_cafe",
    label: "Brilho Creme",
    blurb: "Partículas douradas café",
    group: "cafe",
    niches: ["cafe"],
    wash: "#292524",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#FCD34D,transparent 35%),linear-gradient(160deg,#292524,#78350F)",
  }),
  gif({
    id: "anim_ember_cafe",
    label: "Amber Warm",
    blurb: "Âmbar aconchegante",
    group: "cafe",
    niches: ["cafe", "padaria"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 45% 70%,#F59E0B,transparent 40%),linear-gradient(165deg,#1C1917,#92400E)",
  }),
  gif({
    id: "anim_smoke_cafe",
    label: "Foam Soft",
    blurb: "Espuma / vapor leve",
    group: "cafe",
    niches: ["cafe"],
    wash: "#0C0A09",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 90%,rgba(255,255,255,0.24),transparent 52%),linear-gradient(180deg,#44403C,#0C0A09)",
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
    label: "Pétalas Soft",
    blurb: "Rosa champagne 60fps",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#4C0519",
    dark: true,
    preview:
      "radial-gradient(circle at 35% 40%,#FDA4AF,transparent 42%),linear-gradient(160deg,#4C0519,#9F1239)",
  }),
  gif({
    id: "anim_brilho_salao",
    label: "Brilho Champagne",
    blurb: "Partículas douradas",
    group: "salao",
    niches: ["salao"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#FBBF24,transparent 35%),linear-gradient(160deg,#292524,#78350F)",
  }),
  gif({
    id: "anim_glitter_salao",
    label: "Soft Bokeh",
    blurb: "Bokeh beauty leve",
    group: "salao",
    niches: ["salao", "beleza"],
    wash: "#4C0519",
    dark: true,
    preview:
      "radial-gradient(circle at 30% 30%,#FBCFE8,transparent 36%),linear-gradient(150deg,#4C0519,#BE123C)",
  }),
  gif({
    id: "anim_spotlight_salao",
    label: "Light Sweep",
    blurb: "Varredura de luz soft",
    group: "salao",
    niches: ["salao"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(ellipse at 20% 0%,rgba(253,224,71,0.35),transparent 45%),linear-gradient(180deg,#292524,#0C0A09)",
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
    label: "Rose Petals",
    blurb: "Rosa soft 60fps",
    group: "unhas_sobrancelha",
    niches: ["unhas", "sobrancelha"],
    wash: "#4C0519",
    dark: true,
    preview:
      "radial-gradient(circle at 30% 45%,#FB7185,transparent 40%),linear-gradient(160deg,#4C0519,#BE123C)",
  }),
  gif({
    id: "anim_brilho_nails",
    label: "Pink Sparkle",
    blurb: "Partículas champagne",
    group: "unhas_sobrancelha",
    niches: ["unhas", "sobrancelha"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(circle at 65% 35%,#FDE68A,transparent 36%),linear-gradient(160deg,#292524,#9A3412)",
  }),
  gif({
    id: "anim_glitter_nails",
    label: "Soft Glitter",
    blurb: "Glitter leve mobile-safe",
    group: "unhas_sobrancelha",
    niches: ["unhas", "manicure"],
    wash: "#4C0519",
    dark: true,
    preview:
      "radial-gradient(circle at 40% 35%,#F9A8D4,transparent 38%),linear-gradient(150deg,#4C0519,#DB2777)",
  }),
  gif({
    id: "anim_spotlight_nails",
    label: "Champagne Drift",
    blurb: "Luz champagne suave",
    group: "unhas_sobrancelha",
    niches: ["unhas", "sobrancelha"],
    wash: "#292524",
    dark: true,
    preview:
      "radial-gradient(ellipse at 15% 10%,rgba(253,230,138,0.4),transparent 48%),linear-gradient(180deg,#44403C,#1C1917)",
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
    label: "Steel Sheen",
    blurb: "Dourado clássico 60fps",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#1C1917",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#FBBF24,transparent 35%),linear-gradient(160deg,#292524,#78350F)",
  }),
  gif({
    id: "anim_slate_barber",
    label: "Dark Grain",
    blurb: "Ardósia industrial",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(circle at 40% 60%,#94A3B8,transparent 45%),linear-gradient(180deg,#0F172A,#334155)",
  }),
  gif({
    id: "anim_smoke_barber",
    label: "Smoke Soft",
    blurb: "Fumaça leve de barbearia",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#0C0A09",
    dark: true,
    preview:
      "radial-gradient(ellipse at 45% 90%,rgba(214,211,209,0.26),transparent 50%),linear-gradient(180deg,#292524,#0C0A09)",
  }),
  gif({
    id: "anim_ember_barber",
    label: "Ember Edge",
    blurb: "Toque de brasa dark",
    group: "barbearia",
    niches: ["barbearia"],
    wash: "#1C0A00",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 80%,#F97316,transparent 38%),linear-gradient(165deg,#0C0A09,#7C2D12)",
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
    label: "Mint Calm",
    blurb: "Verde água calmo 60fps",
    group: "clinica",
    niches: ["clinica", "spa"],
    wash: "#042F2E",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#5EEAD4,transparent 42%),linear-gradient(180deg,#042F2E,#134E4A)",
  }),
  gif({
    id: "anim_aurora_clinica",
    label: "Aurora Soft",
    blurb: "Aurora suave wellness",
    group: "clinica",
    niches: ["clinica"],
    wash: "#020617",
    dark: true,
    preview:
      "linear-gradient(120deg,#042F2E,#164E63 40%,#1E3A8A 70%,#312E81)",
  }),
  gif({
    id: "anim_vapor_clinica",
    label: "White Mist",
    blurb: "Névoa spa leve",
    group: "clinica",
    niches: ["clinica", "spa"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(ellipse at 50% 100%,rgba(255,255,255,0.28),transparent 55%),linear-gradient(180deg,#1E293B,#0F172A)",
  }),
  gif({
    id: "anim_spotlight_clinica",
    label: "Calm Drift",
    blurb: "Luz clínica suave",
    group: "clinica",
    niches: ["clinica"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(ellipse at 30% 0%,rgba(165,243,252,0.3),transparent 48%),linear-gradient(180deg,#0F172A,#164E63)",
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
    label: "Mint Bounce",
    blurb: "Verde água amigável",
    group: "pet",
    niches: ["pet"],
    wash: "#042F2E",
    dark: true,
    preview:
      "radial-gradient(circle at 60% 40%,#6EE7B7,transparent 42%),linear-gradient(180deg,#064E3B,#134E4A)",
  }),
  gif({
    id: "anim_aurora_pet",
    label: "Aurora Pastel",
    blurb: "Aurora suave pastel",
    group: "pet",
    niches: ["pet"],
    wash: "#0F172A",
    dark: true,
    preview:
      "linear-gradient(120deg,#064E3B,#0369A1 40%,#7C3AED 70%,#DB2777)",
  }),
  gif({
    id: "anim_bubbles_pet",
    label: "Soft Bubbles",
    blurb: "Bolhas pet leves",
    group: "pet",
    niches: ["pet", "petshop"],
    wash: "#064E3B",
    dark: true,
    preview:
      "radial-gradient(circle at 35% 45%,rgba(167,243,208,0.35),transparent 38%),linear-gradient(180deg,#064E3B,#0F766E)",
  }),
  gif({
    id: "anim_glitter_pet",
    label: "Happy Bokeh",
    blurb: "Bokeh alegre soft",
    group: "pet",
    niches: ["pet"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(circle at 65% 30%,#FDE68A,transparent 36%),linear-gradient(150deg,#0F172A,#0369A1)",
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
    label: "Slate Soft",
    blurb: "Azul ardósia comercial",
    group: "loja",
    niches: ["loja", "varejo"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(circle at 40% 60%,#64748B,transparent 45%),linear-gradient(180deg,#0F172A,#1E293B)",
  }),
  gif({
    id: "anim_aurora_loja",
    label: "Aurora Retail",
    blurb: "Aurora comercial soft",
    group: "loja",
    niches: ["loja"],
    wash: "#020617",
    dark: true,
    preview:
      "linear-gradient(120deg,#0F172A,#1E3A8A 40%,#4C1D95 70%,#0F172A)",
  }),
  gif({
    id: "anim_spotlight_loja",
    label: "Spotlight Sweep",
    blurb: "Holofote vitrine leve",
    group: "loja",
    niches: ["loja", "varejo"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(ellipse at 15% 0%,rgba(248,250,252,0.35),transparent 45%),linear-gradient(180deg,#1E293B,#0F172A)",
  }),
  gif({
    id: "anim_brilho_loja",
    label: "Clean Pulse",
    blurb: "Brilho retail soft",
    group: "loja",
    niches: ["loja", "comercio"],
    wash: "#0F172A",
    dark: true,
    preview:
      "radial-gradient(circle at 70% 30%,#94A3B8,transparent 38%),linear-gradient(160deg,#0F172A,#334155)",
  }),
];

export const STORE_BACKGROUNDS: StoreBackground[] = [
  ...UNIVERSAL,
  ...HAMBURGUERIA_LANCHES,
  ...PIZZARIA,
  ...ACAI,
  ...MARMITARIA_ESPETINHOS,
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

/** Niche GIF / motion loops for the dedicated gallery tab (3–4 per group). */
export function gifMotionBackgroundsForNiche(
  nicho?: string | null,
): StoreBackground[] {
  const group = groupForNiche(nicho);
  const nicheGifs = STORE_BACKGROUNDS.filter(
    (t) => t.badge === "GIF" && t.group !== "universal",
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

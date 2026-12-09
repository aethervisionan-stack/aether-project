/**
 * Curated Unsplash photo bank for Prévia Rápida.
 * Vivid HD heroes (w=2400, sat/con boost) + catalog shots per niche.
 */

export type NicheAccentKind = "food" | "servicos" | "barbearia" | "beleza";

export type NichePhotoItem = {
  key: string;
  label: string;
  descricao: string;
  preco: number;
  categoria: string;
  photoUrl: string;
};

export type NichePhotoPack = {
  id: string;
  label: string;
  accent: NicheAccentKind;
  accentHex: string;
  heroUrl: string;
  heroAlt: string;
  items: NichePhotoItem[];
};

/** Vivid HD Unsplash — unique hero + catalog shots per niche (Ken Burns ready). */
const U = (id: string, kind: "hero" | "item" = "item") => {
  const w = kind === "hero" ? 2560 : 1600;
  const q = kind === "hero" ? 92 : 88;
  // imgix sat/con make banners punchier on storefront Ken Burns
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=${q}&fm=jpg&sat=18&con=12`;
};

const H = (id: string) => U(id, "hero");
/** Pexels HD (w=1600/2560) — used when Unsplash lacks an accurate niche match. */
const P = (id: number, kind: "hero" | "item" = "item") => {
  const w = kind === "hero" ? 2560 : 1600;
  return `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
};
/** Soft SVG placeholder when Unsplash fails (elegant, no neon). */
export const NICHE_PHOTO_PLACEHOLDER =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F4F4F5"/>
          <stop offset="100%" stop-color="#E4E4E7"/>
        </linearGradient>
      </defs>
      <rect width="800" height="500" fill="url(#g)"/>
      <rect x="320" y="200" width="160" height="100" rx="12" fill="#D4D4D8" opacity="0.7"/>
      <circle cx="360" cy="235" r="18" fill="#A1A1AA" opacity="0.55"/>
      <path d="M340 280 L390 250 L440 280 Z" fill="#A1A1AA" opacity="0.45"/>
    </svg>`,
  );

export const NICHE_ACCENT: Record<NicheAccentKind, string> = {
  food: "#DC2626",
  servicos: "#1E3A8A",
  barbearia: "#B45309",
  beleza: "#BE185D",
};

export const NICHE_PHOTO_PACKS: Record<string, NichePhotoPack> = {
  hamburgueria: {
    id: "hamburgueria",
    label: "Hamburgueria / Lanchonete",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1568901346375-23c9450c58cd"),
    heroAlt: "Hambúrguer artesanal em destaque",
    items: [
      {
        key: "combo-smash",
        label: "Combo Smash",
        descricao: "Smash duplo, queijo derretido, batata e refrigerante.",
        preco: 42.9,
        categoria: "Combos",
        photoUrl: U("photo-1553979459-d2229ba7433b"),
      },
      {
        key: "x-bacon",
        label: "X-Bacon",
        descricao: "Burger suculento com bacon crocante e molho da casa.",
        preco: 34.9,
        categoria: "Burgers",
        photoUrl: U("photo-1551782450-a2132b4ba21d"),
      },
      {
        key: "batata-rustica",
        label: "Batata Rústica",
        descricao: "Porção generosa com tempero especial e molho.",
        preco: 22.9,
        categoria: "Acompanhamentos",
        photoUrl: U("photo-1573080496219-bb080dd4f877"),
      },
      {
        key: "milkshake",
        label: "Milkshake",
        descricao: "Cremoso, no ponto — chocolate, ovomaltine ou morango.",
        preco: 19.9,
        categoria: "Bebidas",
        photoUrl: U("photo-1572490122747-3968b75cc699"),
      },
      {
        key: "sobremesa",
        label: "Sobremesa",
        descricao: "Doce do dia para fechar o pedido com chave de ouro.",
        preco: 16.9,
        categoria: "Sobremesas",
        photoUrl: U("photo-1551024506-0bccd828d307"),
      },
    ],
  },

  pizzaria: {
    id: "pizzaria",
    label: "Pizzaria",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1513104890138-7c749659a591"),
    heroAlt: "Pizza saindo do forno",
    items: [
      {
        key: "calabresa",
        label: "Calabresa",
        descricao:
          "Fatias de calabresa crocante, mussarela derretida e molho de tomate.",
        preco: 54.9,
        categoria: "Pizzas",
        photoUrl: P(4109111),
      },
      {
        key: "margherita",
        label: "Margherita",
        descricao: "Molho, mussarela de búfala, manjericão fresco.",
        preco: 49.9,
        categoria: "Pizzas",
        photoUrl: U("photo-1604382354936-07c5d9983bd3"),
      },
      {
        key: "quatro-queijos",
        label: "Quatro Queijos",
        descricao:
          "Mussarela generosa, molho, tomate cereja e manjericão fresco.",
        preco: 59.9,
        categoria: "Pizzas",
        photoUrl: P(2147491),
      },
      {
        key: "portuguesa",
        label: "Portuguesa",
        descricao:
          "Presunto fatiado, mussarela derretida e orégano — clássico da casa.",
        preco: 57.9,
        categoria: "Pizzas",
        photoUrl: P(1653877),
      },
      {
        key: "refrigerante",
        label: "Refrigerante",
        descricao: "Lata gelada 350ml — escolha o sabor no pedido.",
        preco: 7.9,
        categoria: "Bebidas",
        photoUrl: U("photo-1629203851122-3726ecdf080e"),
      },
    ],
  },

  restaurante: {
    id: "restaurante",
    label: "Restaurante / Marmitaria",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1544025162-d76694265947"),
    heroAlt: "Marmitex / prato executivo completo",
    items: [
      {
        key: "marmitex-picanha-g",
        label: "Marmitex Picanha G",
        descricao:
          "Marmitex tamanho G com picanha grelhada, arroz, feijão e salada.",
        preco: 42.9,
        categoria: "Marmitex",
        photoUrl: U("photo-1544025162-d76694265947"),
      },
      {
        key: "frango-grelhado-m",
        label: "Frango Grelhado M",
        descricao:
          "Marmitex M com frango grelhado no ponto e acompanhamentos da casa.",
        preco: 29.9,
        categoria: "Marmitex",
        photoUrl: U("photo-1532550907401-a500c9a57435"),
      },
      {
        key: "strogonoff-batata-palha",
        label: "Strogonoff + batata palha",
        descricao:
          "Strogonoff cremoso com arroz soltinho e batata palha crocante.",
        preco: 34.9,
        categoria: "Pratos",
        photoUrl: P(29935503),
      },
      {
        key: "feijoada-serve-2",
        label: "Feijoada serve 2",
        descricao:
          "Feijoada completa que serve 2 pessoas — acompanhamentos inclusos.",
        preco: 54.9,
        categoria: "Pratos",
        photoUrl: U("photo-1547592166-23ac45744acd"),
      },
      {
        key: "suco-laranja-500ml",
        label: "Suco Laranja 500ml",
        descricao: "Suco de laranja natural 500ml — fresco e feito na hora.",
        preco: 9.9,
        categoria: "Bebidas",
        photoUrl: U("photo-1622597467836-f3285f2131b8"),
      },
    ],
  },

  marmitaria: {
    id: "marmitaria",
    label: "Marmitaria",
    accent: "food",
    accentHex: "#C2410C",
    heroUrl: H("photo-1544025162-d76694265947"),
    heroAlt: "Marmitex picanha e prato executivo",
    items: [
      {
        key: "marmitex-picanha-g",
        label: "Marmitex Picanha G",
        descricao:
          "Marmitex tamanho G com picanha grelhada, arroz, feijão e salada.",
        preco: 42.9,
        categoria: "Marmitex",
        photoUrl: U("photo-1544025162-d76694265947"),
      },
      {
        key: "frango-grelhado-m",
        label: "Frango Grelhado M",
        descricao:
          "Marmitex M com frango grelhado no ponto e acompanhamentos da casa.",
        preco: 29.9,
        categoria: "Marmitex",
        photoUrl: U("photo-1532550907401-a500c9a57435"),
      },
      {
        key: "strogonoff-batata-palha",
        label: "Strogonoff + batata palha",
        descricao:
          "Strogonoff cremoso com arroz soltinho e batata palha crocante.",
        preco: 34.9,
        categoria: "Pratos",
        photoUrl: P(29935503),
      },
      {
        key: "feijoada-serve-2",
        label: "Feijoada serve 2",
        descricao:
          "Feijoada completa que serve 2 pessoas — acompanhamentos inclusos.",
        preco: 54.9,
        categoria: "Pratos",
        photoUrl: U("photo-1547592166-23ac45744acd"),
      },
      {
        key: "suco-laranja-500ml",
        label: "Suco Laranja 500ml",
        descricao: "Suco de laranja natural 500ml — fresco e feito na hora.",
        preco: 9.9,
        categoria: "Bebidas",
        photoUrl: U("photo-1622597467836-f3285f2131b8"),
      },
    ],
  },

  bebidas: {
    id: "bebidas",
    label: "Disk Bebidas",
    accent: "food",
    accentHex: "#0891B2",
    heroUrl: H("photo-1608270586620-248524c67de9"),
    heroAlt: "Cervejas geladas no gelo",
    items: [
      {
        key: "pack-cerveja-pilsen-12x350",
        label: "Pack Cerveja Pilsen 12x350",
        descricao:
          "Doze latas de 350ml bem geladas, prontas pro delivery e pro churrasco.",
        preco: 48.9,
        categoria: "Cervejas",
        photoUrl: U("photo-1436076863939-06870fe779c2"),
      },
      {
        key: "combo-whisky-energetico-gelo",
        label: "Combo Whisky & Energético + Gelo",
        descricao:
          "Whisky, energético e gelo no ponto — combo festa pra beber agora.",
        preco: 39.9,
        categoria: "Combos",
        photoUrl: U("photo-1514362545857-3bc16c4c7d1b"),
      },
      {
        key: "refrigerante-2l",
        label: "Refrigerante 2L",
        descricao: "Garrafa de 2 litros gelada — escolha o sabor no pedido.",
        preco: 12.9,
        categoria: "Refrigerantes",
        photoUrl: U("photo-1629203851122-3726ecdf080e"),
      },
      {
        key: "agua-mineral-fardo-12x500",
        label: "Água Mineral fardo 12x500",
        descricao:
          "Fardo com 12 garrafas de 500ml — hidratação pra casa e escritório.",
        preco: 18.9,
        categoria: "Águas",
        photoUrl: U("photo-1548839140-29a749e1cf4d"),
      },
      {
        key: "vinho-tinto-750ml",
        label: "Vinho Tinto 750ml",
        descricao:
          "Garrafa 750ml selecionada — ideal pra acompanhar carnes e queijos.",
        preco: 59.9,
        categoria: "Vinhos",
        photoUrl: U("photo-1510812431401-41d2bd2722f3"),
      },
    ],
  },

  acai: {
    id: "acai",
    label: "Açaí / Sorveteria / Doceria",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    // Creamy purple açaí bowl: strawberries, banana, blueberries, granola (4K banner)
    heroUrl: H("photo-1654923064926-be7e64267a31"),
    heroAlt:
      "Tigela de açaí cremoso roxo com morango, banana, blueberry e granola",
    items: [
      {
        key: "tropical-fruit-acai",
        label: "Tropical fruit acai bowl",
        descricao:
          "Açaí roxo cremoso com kiwi, banana, morango e frutas tropicais.",
        preco: 26.9,
        categoria: "Açaí",
        photoUrl: P(8805086),
      },
      {
        key: "copo-ninho-morango",
        label: "Copo Ninho & Morango",
        descricao:
          "Creme de Ninho gelado com morango fresco — doce, leve e no ponto.",
        preco: 22.9,
        categoria: "Copos",
        photoUrl: U("photo-1488477181946-6428a0291777"),
      },
      {
        key: "energia-granola-mel",
        label: "Energia granola & mel",
        descricao:
          "Base cremosa com granola crocante, frutas vermelhas e fio de mel.",
        preco: 24.9,
        categoria: "Açaí",
        photoUrl: U("photo-1621470626617-5cee4f3af434"),
      },
      {
        key: "sorvete-frutas-acai",
        label: "Sorvete frutas vermelhas & acai",
        descricao:
          "Sorvete de frutas vermelhas com toque de açaí — gelado e intenso.",
        preco: 16.9,
        categoria: "Sorvetes",
        photoUrl: U("photo-1488900128323-21503983a07e"),
      },
      {
        key: "milkshake-400ml",
        label: "Milkshake 400ml",
        descricao:
          "Milkshake cremoso 400ml de morango — espuma leve e fruta fresca.",
        preco: 19.9,
        categoria: "Bebidas",
        photoUrl: P(103566),
      },
    ],
  },

  sushi: {
    id: "sushi",
    label: "Sushi / Japonesa",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1579871494447-9811cf80d66c"),
    heroAlt: "Combinado de sushi e sashimi",
    items: [
      {
        key: "combinado-salmao",
        label: "Combinado Salmão",
        descricao: "20 peças: sashimi, niguiri e uramaki de salmão.",
        preco: 79.9,
        categoria: "Combinados",
        photoUrl: U("photo-1617196034796-73dfa7b1fd56"),
      },
      {
        key: "temaki",
        label: "Temaki",
        descricao: "Cone crocante recheado — salmão, atum ou hot.",
        preco: 24.9,
        categoria: "Temakis",
        photoUrl: U("photo-1611143669185-af224c5e3252"),
      },
      {
        key: "hot-roll",
        label: "Hot Roll",
        descricao:
          "Hot roll empanado dourado com cream cheese, salmão e tarê.",
        preco: 32.9,
        categoria: "Hot",
        photoUrl: P(2323398),
      },
      {
        key: "yakisoba",
        label: "Yakisoba",
        descricao: "Macarrão salteado com legumes e proteína.",
        preco: 36.9,
        categoria: "Pratos",
        photoUrl: U("photo-1569718212165-3a8278d5f624"),
      },
      {
        key: "guioza",
        label: "Guioza",
        descricao: "6 unidades grelhadas com molho shoyu-gengibre.",
        preco: 22.9,
        categoria: "Entradas",
        photoUrl: U("photo-1534422298391-e4f8c172dddb"),
      },
    ],
  },

  barbearia: {
    id: "barbearia",
    label: "Barbearia",
    accent: "barbearia",
    accentHex: NICHE_ACCENT.barbearia,
    heroUrl: H("photo-1585747860715-2ba37e788b70"),
    heroAlt: "Ambiente de barbearia premium",
    items: [
      {
        key: "corte-degrade",
        label: "Corte Degradê",
        descricao: "Fade preciso, finalização e consultoria de estilo.",
        preco: 55,
        categoria: "Cabelo",
        photoUrl: U("photo-1621605815971-fbc98d665033"),
      },
      {
        key: "barba-terapia",
        label: "Barba Terapia",
        descricao: "Toalha quente, óleo, navalha e hidratação.",
        preco: 45,
        categoria: "Barba",
        photoUrl: U("photo-1503951914875-452162b0f3f1"),
      },
      {
        key: "sobrancelha",
        label: "Sobrancelha",
        descricao: "Design alinhado ao formato do rosto — fios definidos.",
        preco: 25,
        categoria: "Estética",
        photoUrl: P(3373716),
      },
      {
        key: "limpeza-pele",
        label: "Limpeza de Pele",
        descricao: "Limpeza profunda com algodão, máscara e finalização.",
        preco: 89,
        categoria: "Estética",
        photoUrl: P(3985329),
      },
      {
        key: "pacote-vip",
        label: "Pacote VIP",
        descricao: "Corte + barba + sobrancelha no ambiente da barbearia.",
        preco: 110,
        categoria: "Pacotes",
        photoUrl: P(1813272),
      },
    ],
  },

  salao: {
    id: "salao",
    label: "Salão de beleza",
    accent: "beleza",
    accentHex: NICHE_ACCENT.beleza,
    heroUrl: H("photo-1560066984-138dadb4c035"),
    heroAlt: "Salão de beleza com acabamento premium",
    items: [
      {
        key: "corte-finalizacao",
        label: "Corte e Finalização",
        descricao: "Corte, hidratação leve e brush/finalização.",
        preco: 120,
        categoria: "Cabelo",
        photoUrl: U("photo-1522337360788-8b13dee7a37e"),
      },
      {
        key: "escova-modeladora",
        label: "Escova Modeladora",
        descricao: "Volume e brilho com proteção térmica.",
        preco: 90,
        categoria: "Cabelo",
        photoUrl: U("photo-1487412947147-5cebf100ffc2"),
      },
      {
        key: "coloracao-mechas",
        label: "Coloração / Mechas",
        descricao: "Diagnóstico + aplicação + finalização.",
        preco: 280,
        categoria: "Cor",
        photoUrl: U("photo-1519699047748-de8e457a634e"),
      },
      {
        key: "manicure-pedicure",
        label: "Manicure & Pedicure",
        descricao: "Cuidados completos com esmaltação.",
        preco: 75,
        categoria: "Unhas",
        photoUrl: U("photo-1604654894610-df63bc536371"),
      },
      {
        key: "design-sobrancelha",
        label: "Design de Sobrancelha",
        descricao: "Alinhamento e preenchimento sob medida — olhar em evidência.",
        preco: 45,
        categoria: "Estética",
        photoUrl: P(3373716),
      },
    ],
  },

  unhas: {
    id: "unhas",
    label: "Unhas / Nail designer",
    accent: "beleza",
    accentHex: NICHE_ACCENT.beleza,
    heroUrl: H("photo-1604654894610-df63bc536371"),
    heroAlt: "Unhas com esmaltação e nail art",
    items: [
      {
        key: "manicure-completa",
        label: "Manicure Completa",
        descricao: "Cutilagem, esmaltação tradicional e hidratação.",
        preco: 55,
        categoria: "Unhas",
        photoUrl: U("photo-1604654894610-df63bc536371"),
      },
      {
        key: "pedicure-spa",
        label: "Pedicure Spa",
        descricao: "Esfoliação, cutilagem e esmaltação.",
        preco: 75,
        categoria: "Unhas",
        photoUrl: U("photo-1519014816548-bf5fe059798b"),
      },
      {
        key: "alongamento-gel",
        label: "Alongamento em Gel",
        descricao: "Estrutura em gel com formato personalizado.",
        preco: 150,
        categoria: "Alongamento",
        photoUrl: U("photo-1632345031435-8727f6897d53"),
      },
      {
        key: "banho-gel",
        label: "Blindagem / Banho de Gel",
        descricao:
          "Preparação e banho de gel com lâmpada LED — proteção e brilho.",
        preco: 90,
        categoria: "Tratamentos",
        photoUrl: P(3997391),
      },
      {
        key: "nail-art",
        label: "Nail Art",
        descricao: "Arte sob medida — francesinha, foil ou desenho.",
        preco: 40,
        categoria: "Nail art",
        photoUrl: U("photo-1572743686183-729b40b9230e"),
      },
    ],
  },

  sobrancelha: {
    id: "sobrancelha",
    label: "Sobrancelha / Brow",
    accent: "beleza",
    accentHex: NICHE_ACCENT.beleza,
    heroUrl: P(3373716, "hero"),
    heroAlt: "Sobrancelha desenhada em close profissional",
    items: [
      {
        key: "design-sobrancelha",
        label: "Design de Sobrancelha",
        descricao: "Mapeamento facial + pinça/linha e finalização do arco.",
        preco: 45,
        categoria: "Sobrancelha",
        photoUrl: P(3373716),
      },
      {
        key: "design-henna",
        label: "Design com Henna",
        descricao:
          "Design com preenchimento e cor suave — fios definidos e naturais.",
        preco: 65,
        categoria: "Sobrancelha",
        photoUrl: P(3997989),
      },
      {
        key: "brow-lamination",
        label: "Brow Lamination",
        descricao:
          "Alinhamento e nutrição dos fios para um olhar limpo e marcado.",
        preco: 120,
        categoria: "Brow",
        photoUrl: P(3764013),
      },
      {
        key: "buco",
        label: "Buço",
        descricao: "Depilação delicada da região do buço e contorno facial.",
        preco: 25,
        categoria: "Depilação",
        photoUrl: P(3985329),
      },
      {
        key: "pacote-brow-vip",
        label: "Pacote Brow VIP",
        descricao: "Design + henna + lamination — pacote completo do olhar.",
        preco: 160,
        categoria: "Pacotes",
        photoUrl: P(3997989),
      },
    ],
  },

  pet: {
    id: "pet",
    label: "Pet Shop / Vet / Serviços",
    accent: "servicos",
    accentHex: NICHE_ACCENT.servicos,
    heroUrl: H("photo-1548199973-03cce0bbc87b"),
    heroAlt: "Ambiente acolhedor para pets",
    items: [
      {
        key: "banho-completo",
        label: "Banho Completo",
        descricao: "Higiene, secagem e perfume pet.",
        preco: 69.9,
        categoria: "Serviços",
        photoUrl: U("photo-1516734212186-a967f81ad0d7"),
      },
      {
        key: "tosa-higienica",
        label: "Tosa Higiênica",
        descricao: "Acabamento limpo e confortável para o pet.",
        preco: 49.9,
        categoria: "Serviços",
        photoUrl: U("photo-1587300003388-59208cc962cb"),
      },
      {
        key: "consulta-vet",
        label: "Consulta Veterinária",
        descricao: "Avaliação clínica com orientação personalizada.",
        preco: 120,
        categoria: "Saúde",
        photoUrl: U("photo-1628009368231-7bb7cfcb0def"),
      },
      {
        key: "racao-premium",
        label: "Ração Premium",
        descricao:
          "Ração seca premium no pote — linha selecionada por porte e sabor.",
        preco: 89.9,
        categoria: "Produtos",
        photoUrl: U("photo-1589924691995-400dc9ecc119"),
      },
      {
        key: "combo-pet",
        label: "Combo Banho + Tosa",
        descricao: "Pacote completo com desconto da casa.",
        preco: 99.9,
        categoria: "Combos",
        photoUrl: U("photo-1450778869180-41d0601e046e"),
      },
    ],
  },

  padaria: {
    id: "padaria",
    label: "Padaria / Confeitaria",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1509440159596-0249088772ff"),
    heroAlt: "Pães artesanais frescos na vitrine",
    items: [
      {
        key: "pao-frances",
        label: "Pão Francês",
        descricao: "Fornada quentinha — crocante por fora, macio por dentro.",
        preco: 0.9,
        categoria: "Pães",
        photoUrl: U("photo-1549931319-a545dcf3bc73"),
      },
      {
        key: "croissant",
        label: "Croissant",
        descricao: "Manteiga em camadas, folhado no ponto.",
        preco: 12.9,
        categoria: "Folhados",
        photoUrl: U("photo-1555507036-ab1f4038808a"),
      },
      {
        key: "bolo-caseiro",
        label: "Bolo Caseiro",
        descricao: "Fatia generosa — chocolate, cenoura ou fubá.",
        preco: 9.9,
        categoria: "Doces",
        photoUrl: U("photo-1578985545062-69928b1d9587"),
      },
      {
        key: "kit-cafe-da-manha",
        label: "Kit Café da Manhã",
        descricao: "Pães, frios, suco e café — monte o combo.",
        preco: 39.9,
        categoria: "Combos",
        photoUrl: U("photo-1495474472287-4d71bcdd2085"),
      },
      {
        key: "sonho-recheado",
        label: "Sonho Recheado",
        descricao: "Massa fofa com creme ou doce de leite.",
        preco: 8.9,
        categoria: "Doces",
        photoUrl: U("photo-1486427944299-d1955d23e34d"),
      },
    ],
  },

  cafe: {
    id: "cafe",
    label: "Café / Cafeteria",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1495474472287-4d71bcdd2085"),
    heroAlt: "Café espresso em ambiente acolhedor",
    items: [
      {
        key: "espresso",
        label: "Espresso",
        descricao: "Extração curta, crema dourada, grãos selecionados.",
        preco: 8.9,
        categoria: "Cafés",
        photoUrl: U("photo-1514432324607-a09d9b4aefdd"),
      },
      {
        key: "cappuccino",
        label: "Cappuccino",
        descricao: "Espuma aveludada, toque de cacau.",
        preco: 14.9,
        categoria: "Cafés",
        photoUrl: U("photo-1572442388796-11668a67e53d"),
      },
      {
        key: "cold-brew",
        label: "Cold Brew",
        descricao: "Extração a frio, suave e gelado.",
        preco: 16.9,
        categoria: "Gelados",
        photoUrl: U("photo-1461023058943-07fcbe16d735"),
      },
      {
        key: "brunch-plate",
        label: "Brunch Plate",
        descricao: "Ovos, pão artesanal, greens e acompanhamento.",
        preco: 42.9,
        categoria: "Brunch",
        photoUrl: U("photo-1525351484163-7529414344d8"),
      },
      {
        key: "cheesecake",
        label: "Cheesecake",
        descricao: "Fatia cremosa com calda da casa.",
        preco: 18.9,
        categoria: "Doces",
        photoUrl: U("photo-1524351199678-941a58a3df50"),
      },
    ],
  },

  clinica: {
    id: "clinica",
    label: "Clínica Estética",
    accent: "beleza",
    accentHex: NICHE_ACCENT.beleza,
    heroUrl: H("photo-1540555700478-4be289fbecef"),
    heroAlt: "Tratamento estético profissional",
    items: [
      {
        key: "limpeza-de-pele",
        label: "Limpeza de Pele",
        descricao: "Protocolo completo com extração e máscara calmante.",
        preco: 180,
        categoria: "Facial",
        photoUrl: U("photo-1570172619644-dfd03ed5d881"),
      },
      {
        key: "peeling",
        label: "Peeling Químico",
        descricao: "Renovação celular com ácidos selecionados.",
        preco: 250,
        categoria: "Facial",
        photoUrl: U("photo-1616394584738-fc6e612e71b9"),
      },
      {
        key: "massagem-relax",
        label: "Massagem Relax",
        descricao: "60 min de alívio muscular e bem-estar.",
        preco: 160,
        categoria: "Corporal",
        photoUrl: U("photo-1544161515-4ab6ce6db874"),
      },
      {
        key: "drenagem",
        label: "Drenagem Linfática",
        descricao: "Técnica suave para desinchar e tonificar.",
        preco: 140,
        categoria: "Corporal",
        photoUrl: U("photo-1515377905703-c4788e51af15"),
      },
      {
        key: "pacote-glow",
        label: "Pacote Glow VIP",
        descricao: "Limpeza + hidratação + LED terapia.",
        preco: 320,
        categoria: "Pacotes",
        photoUrl: U("photo-1487412947147-5cebf100ffc2"),
      },
    ],
  },

  loja: {
    id: "loja",
    label: "Loja / Varejo Local",
    accent: "servicos",
    accentHex: NICHE_ACCENT.servicos,
    heroUrl: H("photo-1441986300917-64674bd600d8"),
    heroAlt: "Vitrine de loja local premium",
    items: [
      {
        key: "produto-destaque",
        label: "Produto Destaque",
        descricao: "O mais pedido da semana — estoque local.",
        preco: 79.9,
        categoria: "Destaques",
        photoUrl: U("photo-1472851294608-062f824d29cc"),
      },
      {
        key: "kit-promocao",
        label: "Kit Promoção",
        descricao: "Combo com economia para levar mais.",
        preco: 129.9,
        categoria: "Kits",
        photoUrl: U("photo-1607083206869-4c7672e72a8a"),
      },
      {
        key: "encomenda",
        label: "Encomenda Sob Medida",
        descricao: "Reserve, personalize e retire na loja.",
        preco: 99.9,
        categoria: "Encomendas",
        photoUrl: U("photo-1556742049-0cfed4f6a45d"),
      },
      {
        key: "lancamento",
        label: "Lançamento",
        descricao: "Novidade da semana com preço de lançamento.",
        preco: 89.9,
        categoria: "Novidades",
        photoUrl: U("photo-1556740738-b6a63e27c4df"),
      },
      {
        key: "gift-card",
        label: "Vale Presente",
        descricao: "Cartão presente digital — valor à escolha.",
        preco: 50,
        categoria: "Presentes",
        photoUrl: U("photo-1513201099705-a9746e1e201f"),
      },
    ],
  },

  oficina: {
    id: "oficina",
    label: "Oficina / Serviços Técnicos",
    accent: "servicos",
    accentHex: NICHE_ACCENT.servicos,
    heroUrl: H("photo-1486262715619-67b85e0b08d3"),
    heroAlt: "Oficina técnica profissional",
    items: [
      {
        key: "diagnostico",
        label: "Diagnóstico",
        descricao: "Avaliação completa com orçamento no WhatsApp.",
        preco: 80,
        categoria: "Avaliação",
        photoUrl: U("photo-1581092160562-40aa08e78837"),
      },
      {
        key: "revisao",
        label: "Revisão Completa",
        descricao: "Checklist técnico + relatório fotográfico.",
        preco: 220,
        categoria: "Manutenção",
        photoUrl: U("photo-1619642751034-765dfdf7c58e"),
      },
      {
        key: "troca-pecas",
        label: "Troca de Peças",
        descricao: "Peças originais ou equivalentes homologados.",
        preco: 150,
        categoria: "Reparos",
        photoUrl: U("photo-1487754180451-c456f719a1fc"),
      },
      {
        key: "servico-express",
        label: "Serviço Express",
        descricao: "Atendimento ágil — prioridade no mesmo dia.",
        preco: 99,
        categoria: "Express",
        photoUrl: U("photo-1521791136064-7986c2920216"),
      },
      {
        key: "pacote-frota",
        label: "Pacote Frota",
        descricao: "Manutenção recorrente para 2+ veículos.",
        preco: 450,
        categoria: "Pacotes",
        photoUrl: U("photo-1492144534655-ae79c964c9d7"),
      },
    ],
  },

  delivery: {
    id: "delivery",
    label: "Delivery / Multi-cozinha",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1526367790999-0150786686a2"),
    heroAlt: "Entrega rápida embalada com cuidado",
    items: [
      {
        key: "combo-delivery",
        label: "Combo Delivery",
        descricao: "Prato + bebida + sobremesa — taxa zero no site.",
        preco: 44.9,
        categoria: "Combos",
        photoUrl: U("photo-1565299585323-38d6b0865b47"),
      },
      {
        key: "marmita-executiva",
        label: "Marmita Executiva",
        descricao: "Proteína, arroz, salada e acompanhamento.",
        preco: 28.9,
        categoria: "Marmitas",
        photoUrl: U("photo-1546069901-ba9599a7e63c"),
      },
      {
        key: "lanche-rapido",
        label: "Lanche Rápido",
        descricao: "Sanduíche artesanal embalado para entrega.",
        preco: 22.9,
        categoria: "Lanches",
        photoUrl: U("photo-1550547660-d9450f859349"),
      },
      {
        key: "sobremesa-entrega",
        label: "Sobremesa do Dia",
        descricao: "Doce da casa — peça junto e economize frete.",
        preco: 14.9,
        categoria: "Sobremesas",
        photoUrl: U("photo-1551024506-0bccd828d307"),
      },
      {
        key: "bebida-gelada",
        label: "Bebida Gelada",
        descricao: "Refrigerante, suco ou água — gelada na entrega.",
        preco: 7.9,
        categoria: "Bebidas",
        photoUrl: U("photo-1629203851122-3726ecdf080e"),
      },
    ],
  },

  lanches: {
    id: "lanches",
    label: "Lanches & Hot Dog",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1550547660-d9450f859349"),
    heroAlt: "Hot dog e lanches artesanais em destaque",
    items: [
      {
        key: "hot-dog-completo",
        label: "Hot Dog Completo",
        descricao: "Salsicha, milho, batata palha, molhos e queijo.",
        preco: 22.9,
        categoria: "Hot Dog",
        photoUrl: U("photo-1606755962773-d324e0a13086"),
      },
      {
        key: "x-tudo",
        label: "X-Tudo",
        descricao: "Burger, ovo, bacon, queijo, salada e molho especial.",
        preco: 28.9,
        categoria: "Lanches",
        photoUrl: U("photo-1568901346375-23c9450c58cd"),
      },
      {
        key: "misto-quente",
        label: "Misto Quente",
        descricao: "Presunto, mussarela e pão na chapa.",
        preco: 16.9,
        categoria: "Lanches",
        photoUrl: U("photo-1528735602780-2552fd46c7af"),
      },
      {
        key: "batata-frita",
        label: "Batata Frita",
        descricao: "Porção crocante com molho da casa.",
        preco: 18.9,
        categoria: "Acompanhamentos",
        photoUrl: U("photo-1573080496219-bb080dd4f877"),
      },
      {
        key: "refrigerante-lata",
        label: "Refrigerante",
        descricao: "Lata gelada 350 ml.",
        preco: 7.9,
        categoria: "Bebidas",
        photoUrl: U("photo-1629203851122-3726ecdf080e"),
      },
    ],
  },

  espetinhos: {
    id: "espetinhos",
    label: "Espetinhos & Churrasco",
    accent: "food",
    accentHex: NICHE_ACCENT.food,
    heroUrl: H("photo-1555939594-58d7cb561ad1"),
    heroAlt: "Espetinhos e churrasco na brasa",
    items: [
      {
        key: "espeto-picanha",
        label: "Espeto de Picanha",
        descricao: "Picanha grelhada com sal grosso.",
        preco: 18.9,
        categoria: "Espetos",
        photoUrl: U("photo-1529692236671-f1f6cf9683ba"),
      },
      {
        key: "espeto-frango",
        label: "Espeto de Frango",
        descricao: "Cubos de frango temperados na brasa, fogo vivo.",
        preco: 12.9,
        categoria: "Espetos",
        photoUrl: P(2233729),
      },
      {
        key: "espeto-linguica",
        label: "Espeto de Linguiça",
        descricao: "Linguiça artesanal grelhada com tomate e ervas.",
        preco: 14.9,
        categoria: "Espetos",
        photoUrl: P(929137),
      },
      {
        key: "porcao-mandioca",
        label: "Porção de Mandioca",
        descricao: "Mandioca frita crocante com ervas e molho da casa.",
        preco: 24.9,
        categoria: "Porções",
        photoUrl: P(1893555),
      },
      {
        key: "combo-churrasco",
        label: "Combo Churrasco",
        descricao: "Espetos na brasa + porção + refrigerante.",
        preco: 59.9,
        categoria: "Combos",
        photoUrl: P(533325),
      },
    ],
  },

  comercio: {
    id: "comercio",
    label: "Comércio Local / Serviços Gerais",
    accent: "servicos",
    accentHex: NICHE_ACCENT.servicos,
    heroUrl: H("photo-1441986300917-64674bd600d8"),
    heroAlt: "Vitrine acolhedora de comércio local",
    items: [
      {
        key: "produto-destaque",
        label: "Produto Destaque",
        descricao: "O mais pedido da semana — estoque local.",
        preco: 79.9,
        categoria: "Destaques",
        photoUrl: U("photo-1472851294608-062f824d29cc"),
      },
      {
        key: "kit-promocao",
        label: "Kit Promoção",
        descricao: "Combo com economia para levar mais.",
        preco: 129.9,
        categoria: "Kits",
        photoUrl: U("photo-1607083206869-4c7672e72a8a"),
      },
      {
        key: "servico-express",
        label: "Serviço Express",
        descricao: "Atendimento ágil com orçamento no WhatsApp.",
        preco: 59.9,
        categoria: "Serviços",
        photoUrl: U("photo-1521791136064-7986c2920216"),
      },
      {
        key: "encomenda",
        label: "Encomenda Sob Medida",
        descricao: "Reserve, personalize e retire na loja.",
        preco: 99.9,
        categoria: "Encomendas",
        photoUrl: U("photo-1556742049-0cfed4f6a45d"),
      },
      {
        key: "lancamento",
        label: "Lançamento",
        descricao: "Novidade da semana com preço de lançamento.",
        preco: 89.9,
        categoria: "Novidades",
        photoUrl: U("photo-1556740738-b6a63e27c4df"),
      },
    ],
  },
};

/** Aliases: free-text / legacy previa ids → pack id */
const NICHE_ALIASES: Record<string, string> = {
  hamburgueria: "hamburgueria",
  hamburger: "hamburgueria",
  burger: "hamburgueria",
  lanchonete: "hamburgueria",
  lanches: "lanches",
  "hot dog": "lanches",
  hotdog: "lanches",
  delivery: "delivery",
  pizzaria: "pizzaria",
  pizza: "pizzaria",
  restaurante: "restaurante",
  marmitaria: "marmitaria",
  marmita: "marmitaria",
  comida: "restaurante",
  brasileira: "restaurante",
  bebidas: "bebidas",
  "disk bebidas": "bebidas",
  disk: "bebidas",
  gelada: "bebidas",
  cerveja: "bebidas",
  adega: "bebidas",
  churrascaria: "espetinhos",
  churrasco: "espetinhos",
  espetinhos: "espetinhos",
  espetinho: "espetinhos",
  espeto: "espetinhos",
  padaria: "padaria",
  confeitaria: "cafe",
  cafe: "cafe",
  cafeteria: "cafe",
  acai: "acai",
  acaí: "acai",
  sorveteria: "acai",
  doceria: "acai",
  sushi: "sushi",
  japonesa: "sushi",
  japones: "sushi",
  barbearia: "barbearia",
  barbeiro: "barbearia",
  "bar de bebidas": "bebidas",
  salao: "salao",
  "salao de beleza": "salao",
  beleza: "salao",
  unhas: "unhas",
  unha: "unhas",
  nail: "unhas",
  "nail designer": "unhas",
  manicure: "unhas",
  pedicure: "unhas",
  sobrancelha: "sobrancelha",
  brow: "sobrancelha",
  "design de sobrancelha": "sobrancelha",
  clinica: "clinica",
  "clinica estetica": "clinica",
  estetica: "clinica",
  pet: "pet",
  "pet shop": "pet",
  petshop: "pet",
  vet: "pet",
  veterinaria: "pet",
  veterinário: "pet",
  oficina: "oficina",
  loja: "loja",
  comercio: "comercio",
  "comercio local": "comercio",
  servicos: "comercio",
  "servicos gerais": "comercio",
};

function normalizeNichoKey(raw: string): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s/-]+/g, " ")
    .replace(/\s+/g, " ");
}

/** Normalize accents, lowercase, strip punctuation for dish label matching. */
export function normalizeDishLabel(raw: string): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ");
}

function keyAsDishLabel(key: string): string {
  return String(key || "").replace(/-/g, " ");
}

/**
 * Common free-text aliases → canonical dish forms (pack key/label space).
 * Applied after normalizeDishLabel.
 */
const DISH_LABEL_ALIASES: Record<string, string> = {
  marguerita: "margherita",
  margarita: "margherita",
  "pizza marguerita": "margherita",
  "pizza margherita": "margherita",
  "pizza calabresa": "calabresa",
  "calabresa acebolada": "calabresa",
  "pizza portuguesa": "portuguesa",
  "pizza quatro queijos": "quatro queijos",
  "pizza 4 queijos": "quatro queijos",
  "4 queijos": "quatro queijos",
  "quatroqueijos": "quatro queijos",
  "4queijos": "quatro queijos",
  coca: "refrigerante",
  "coca cola": "refrigerante",
  guarana: "refrigerante",
  "guarana antarctica": "refrigerante",
  soda: "refrigerante",
  refri: "refrigerante",
  "refrigerante lata": "refrigerante",
  xbacon: "x bacon",
};

/** Categories whose items are mutually exclusive flavors (never cross-assign). */
const EXCLUSIVE_FLAVOR_CATEGORIES: Record<string, string[]> = {
  pizzaria: ["Pizzas"],
};

function applyDishAliases(normalized: string): string {
  const v = String(normalized || "").trim();
  if (!v) return v;
  if (DISH_LABEL_ALIASES[v]) return DISH_LABEL_ALIASES[v];
  let out = v;
  const entries = Object.entries(DISH_LABEL_ALIASES).sort(
    (a, b) => b[0].length - a[0].length,
  );
  for (const [from, to] of entries) {
    if (from.length < 3) continue;
    if (
      out === from ||
      out.includes(` ${from} `) ||
      out.startsWith(`${from} `) ||
      out.endsWith(` ${from}`)
    ) {
      out = out.split(from).join(to);
    }
  }
  return out.replace(/\s+/g, " ").trim();
}

export type ExactDishPhotoHit = {
  item: NichePhotoItem;
  photoUrl: string;
  match: "exact-key" | "exact-label" | "alias" | "family";
};

export function isFoodNiche(nicho: string | null | undefined): boolean {
  return getNichePhotoPack(nicho).accent === "food";
}

/** Beauty / nail / brow / barbearia — service photos, never food. */
export function isBeautyServiceNiche(
  nicho: string | null | undefined,
): boolean {
  const accent = getNichePhotoPack(nicho).accent;
  return accent === "beleza" || accent === "barbearia";
}

/**
 * Strict dish photo match against NichePhotoPack items.
 * Prefer exact key/label; fuzzy only within the same dish family.
 * NEVER cross-assigns exclusive flavors (Calabresa must not get Margherita).
 */
export function matchExactDishPhoto(
  itemLabel: string,
  nicho: string | null | undefined,
): ExactDishPhotoHit | null {
  const pack = getNichePhotoPack(nicho);
  const needleRaw = normalizeDishLabel(itemLabel);
  if (!needleRaw) return null;
  const needle = applyDishAliases(needleRaw);

  const identityOf = (item: NichePhotoItem) => {
    const labelN = normalizeDishLabel(item.label);
    const keyN = normalizeDishLabel(keyAsDishLabel(item.key));
    return { labelN, keyN, aliases: applyDishAliases(labelN) };
  };

  // 1) Exact key / label (raw or alias-expanded)
  for (const item of pack.items) {
    const { labelN, keyN } = identityOf(item);
    if (needle === labelN || needleRaw === labelN) {
      return { item, photoUrl: item.photoUrl, match: "exact-label" };
    }
    if (
      needle === keyN ||
      needleRaw === keyN ||
      needleRaw === item.key ||
      needle === normalizeDishLabel(item.key)
    ) {
      return { item, photoUrl: item.photoUrl, match: "exact-key" };
    }
  }

  // 2) Alias canonical equals pack identity
  for (const item of pack.items) {
    const { labelN, keyN, aliases } = identityOf(item);
    if (needle === aliases || needle === labelN || needle === keyN) {
      return { item, photoUrl: item.photoUrl, match: "alias" };
    }
  }

  // Exclusive flavor tokens (e.g. pizza flavors) — only assign when named
  const exclusiveCats = EXCLUSIVE_FLAVOR_CATEGORIES[pack.id] || [];
  const exclusiveItems = pack.items.filter((it) =>
    exclusiveCats.includes(it.categoria),
  );
  const exclusiveKeys = new Set(exclusiveItems.map((it) => it.key));

  type ExclusiveHit = { item: NichePhotoItem; tokenLen: number };
  const mentioned: ExclusiveHit[] = [];
  for (const item of exclusiveItems) {
    const { labelN, keyN } = identityOf(item);
    const tokens = [labelN, keyN].filter(Boolean);
    for (const t of tokens) {
      if (!t) continue;
      if (
        needle === t ||
        needleRaw === t ||
        needle.includes(t) ||
        needleRaw.includes(t)
      ) {
        mentioned.push({ item, tokenLen: t.length });
        break;
      }
    }
  }
  if (mentioned.length === 1) {
    const hit = mentioned[0].item;
    return { item: hit, photoUrl: hit.photoUrl, match: "family" };
  }
  if (mentioned.length > 1) {
    mentioned.sort((a, b) => b.tokenLen - a.tokenLen);
    const hit = mentioned[0].item;
    return { item: hit, photoUrl: hit.photoUrl, match: "family" };
  }

  // 3) Family fuzzy for non-exclusive items only (never invent a pizza flavor)
  let best: { item: NichePhotoItem; score: number } | null = null;
  for (const item of pack.items) {
    if (exclusiveKeys.has(item.key)) continue;
    const { labelN, keyN } = identityOf(item);
    let score = 0;
    if (labelN.length >= 4 && needle.includes(labelN)) score = Math.max(score, 80);
    if (keyN.length >= 4 && needle.includes(keyN)) score = Math.max(score, 78);
    if (needle.length >= 5 && labelN.includes(needle)) score = Math.max(score, 70);
    const keyTokens = keyN.split(" ").filter((t) => t.length >= 3);
    if (keyTokens.length > 0 && keyTokens.every((t) => needle.includes(t))) {
      score = Math.max(score, 65);
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { item, score };
    }
  }
  if (best && best.score >= 65) {
    return {
      item: best.item,
      photoUrl: best.item.photoUrl,
      match: "family",
    };
  }

  return null;
}

/** Exact pack photo or niche placeholder — never a wrong dish. */
export function photoUrlForDishLabel(
  itemLabel: string,
  nicho: string | null | undefined,
): string {
  return (
    matchExactDishPhoto(itemLabel, nicho)?.photoUrl || NICHE_PHOTO_PLACEHOLDER
  );
}

export function resolveNichePhotoPackId(nicho: string | null | undefined): string {
  const v = normalizeNichoKey(nicho || "");
  if (!v) return "restaurante";

  if (NICHE_ALIASES[v]) return NICHE_ALIASES[v];

  if (v.includes("hambur") || v.includes("burger")) return "hamburgueria";
  if (v.includes("hot dog") || v.includes("hotdog") || v.includes("lanche"))
    return "lanches";
  if (v.includes("pizz")) return "pizzaria";
  if (v.includes("sushi") || v.includes("japon") || v.includes("temaki"))
    return "sushi";
  if (v.includes("espet") || v.includes("churras")) return "espetinhos";
  if (v.includes("padar")) return "padaria";
  if (v.includes("confeit") || v.includes("cafe") || v.includes("cafeter"))
    return "cafe";
  if (v.includes("acai") || v.includes("sorvete") || v.includes("doce"))
    return "acai";
  if (v.includes("barbe")) return "barbearia";
  if (
    v.includes("unha") ||
    v.includes("nail") ||
    v.includes("manicur") ||
    v.includes("pedicur")
  )
    return "unhas";
  if (
    v.includes("sobrancel") ||
    v.includes("brow") ||
    v.includes("henna") ||
    v.includes("cilio")
  )
    return "sobrancelha";
  if (v.includes("clinic") || v.includes("estetic")) return "clinica";
  if (v.includes("salao") || v.includes("beleza") || v.includes("cabel"))
    return "salao";
  if (v.includes("pet") || v.includes("vet")) return "pet";
  if (v.includes("marmit")) return "marmitaria";
  if (v.includes("restaur") || v.includes("comida")) return "restaurante";
  if (
    v.includes("bebida") ||
    v.includes("cerveja") ||
    v.includes("whisky") ||
    v.includes("whiskey") ||
    v.includes("disk") ||
    v.includes("adega") ||
    v.includes("gelada")
  )
    return "bebidas";
  if (v.includes("deliver")) return "delivery";
  if (v.includes("oficin")) return "oficina";
  if (v.includes("loja") || v.includes("comerc") || v.includes("servic"))
    return v.includes("loja") ? "loja" : "comercio";

  return "restaurante";
}

export function getNichePhotoPack(
  nicho: string | null | undefined,
): NichePhotoPack {
  const id = resolveNichePhotoPackId(nicho);
  return NICHE_PHOTO_PACKS[id] || NICHE_PHOTO_PACKS.restaurante;
}

/**
 * Resilient 4K fallback for broken/expired Unsplash URLs.
 * Always returns a curated niche photo — never the SVG placeholder icon.
 */
export function nichePhotoFallback(
  nicho?: string | null,
  failedUrl?: string | null,
): string {
  const pack = getNichePhotoPack(nicho);
  if (failedUrl && pack.heroUrl !== failedUrl) return pack.heroUrl;
  const alt = pack.items.find(
    (item) => item.photoUrl && item.photoUrl !== failedUrl,
  );
  return alt?.photoUrl || pack.heroUrl;
}

/**
 * Map nicho → hero + unique item photos (no repeats in the same set).
 * Extra slots beyond pack items cycle unused pack photos first, then
 * fall back to hero (never duplicate within the returned slice when possible).
 */
export function photosForPreviaNicho(nicho: string | null | undefined): {
  pack: NichePhotoPack;
  heroUrl: string;
  accentHex: string;
  items: NichePhotoItem[];
} {
  const pack = getNichePhotoPack(nicho);
  const seen = new Set<string>();
  const uniqueItems: NichePhotoItem[] = [];
  for (const item of pack.items) {
    if (seen.has(item.photoUrl)) continue;
    seen.add(item.photoUrl);
    uniqueItems.push(item);
  }
  return {
    pack,
    heroUrl: pack.heroUrl,
    accentHex: pack.accentHex,
    items: uniqueItems,
  };
}

/**
 * Map menu labels → pack photos via strict matching only.
 * Unmatched labels get NICHE_PHOTO_PLACEHOLDER — never a different dish/pizza.
 * Duplicate labels may reuse the same exact dish photo.
 */
export function assignUniquePhotosToLabels(
  nicho: string | null | undefined,
  labels: string[],
): string[] {
  const usedExact = new Set<string>();
  return labels.map((label) => {
    const hit = matchExactDishPhoto(label, nicho);
    if (!hit) return NICHE_PHOTO_PLACEHOLDER;
    if (!usedExact.has(hit.photoUrl)) usedExact.add(hit.photoUrl);
    return hit.photoUrl;
  });
}

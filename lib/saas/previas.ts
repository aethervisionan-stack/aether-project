/** Quick affiliate previews — niche defaults + helpers (pt-BR). */

import {
  estiloFromArquitetura,
  type ArquiteturaSite,
  type ObjetivoSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import {
  matchExactDishPhoto,
  NICHE_PHOTO_PLACEHOLDER,
  photosForPreviaNicho,
  resolveNichePhotoPackId,
} from "@/lib/saas/niche-photos";
import {
  nicheLiveBackgroundFields,
  resolvePreviaDemoMedia,
} from "@/lib/saas/previa-demo-media";
import { stampStoreMedia } from "@/lib/saas/store-media";
import { isReservedSensitiveSlug } from "@/lib/slug-guard";
import {
  withContentDefaults,
  type ConteudoSite,
  type EstiloSite,
} from "@/lib/saas/types";

export const STATUS_PREVIA = "preview" as const;

export type NichoPreviaId =
  | "hamburgueria"
  | "pizzaria"
  | "restaurante"
  | "marmitaria"
  | "bebidas"
  | "acai"
  | "sushi"
  | "lanches"
  | "espetinhos"
  | "barbearia"
  | "salao"
  | "unhas"
  | "sobrancelha"
  | "clinica"
  | "pet"
  | "padaria"
  | "cafe"
  | "oficina"
  | "loja"
  | "delivery";

export type NichoPrevia = {
  id: NichoPreviaId;
  label: string;
  blurb: string;
  objetivo: ObjetivoSite;
  arquitetura: ArquiteturaSite;
  paletaPreset: PaletaPreset;
  modoPrincipal: "site" | "loja";
  headline: (nome: string, cidade: string) => string;
  subheadline: (nome: string, cidade: string) => string;
  sobre: (nome: string, cidade: string) => string;
  servicos: { titulo: string; descricao: string }[];
  diferenciais: string[];
  catalogo?: {
    nome: string;
    preco: number;
    categoria: string;
    descricao?: string;
  }[];
  cta: string;
};

export const NICHOS_PREVIA: readonly NichoPrevia[] = [
  {
    id: "hamburgueria",
    label: "Hamburgueria",
    blurb: "Burgers, combos e delivery sem taxa de app.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — smash e sabor em ${c}`,
    subheadline: () =>
      "Combos, batata rústica e milkshake — peça direto, sem taxas abusivas.",
    sobre: (n, c) =>
      `A ${n} serve burgers no ponto em ${c}: carne suculenta, combos generosos e entrega rápida pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Delivery próprio",
        descricao: "Pedido direto sem comissão de aplicativo.",
      },
      {
        titulo: "Combos do dia",
        descricao: "Smash, X-Bacon e acompanhamentos.",
      },
      {
        titulo: "Retirada rápida",
        descricao: "Peça e retire quentinho.",
      },
    ],
    diferenciais: ["Sem taxa de app", "Entrega rápida", "Combos generosos"],
    catalogo: [
      {
        nome: "Combo Smash",
        preco: 42.9,
        categoria: "Combos",
        descricao: "Smash duplo, queijo derretido, batata e refrigerante.",
      },
      {
        nome: "X-Bacon",
        preco: 34.9,
        categoria: "Burgers",
        descricao: "Burger suculento com bacon crocante e molho da casa.",
      },
      {
        nome: "Batata Rústica",
        preco: 22.9,
        categoria: "Acompanhamentos",
        descricao: "Porção generosa com tempero especial e molho.",
      },
      {
        nome: "Milkshake",
        preco: 19.9,
        categoria: "Bebidas",
        descricao: "Cremoso, no ponto — chocolate, ovomaltine ou morango.",
      },
      {
        nome: "Sobremesa",
        preco: 16.9,
        categoria: "Sobremesas",
        descricao: "Doce do dia para fechar o pedido com chave de ouro.",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "pizzaria",
    label: "Pizzaria",
    blurb: "Forno quente, sabores clássicos e delivery.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — pizza de verdade em ${c}`,
    subheadline: () =>
      "Massa artesanal, forno quente e pedido direto pelo site.",
    sobre: (n, c) =>
      `A ${n} assa pizzas no ponto em ${c}: bordas crocantes, ingredientes frescos e entrega rápida.`,
    servicos: [
      {
        titulo: "Delivery de pizza",
        descricao: "Quentinha na sua porta.",
      },
      {
        titulo: "Meio a meio",
        descricao: "Combine sabores no mesmo pedido.",
      },
      {
        titulo: "Promoções da casa",
        descricao: "Combos com refrigerante.",
      },
    ],
    diferenciais: ["Forno quente", "Sabores clássicos", "Entrega rápida"],
    catalogo: [
      {
        nome: "Calabresa",
        preco: 54.9,
        categoria: "Pizzas",
        descricao:
          "Fatias de calabresa crocante, mussarela derretida e molho de tomate.",
      },
      {
        nome: "Margherita",
        preco: 49.9,
        categoria: "Pizzas",
        descricao: "Molho, mussarela de búfala, manjericão fresco.",
      },
      {
        nome: "Quatro Queijos",
        preco: 59.9,
        categoria: "Pizzas",
        descricao:
          "Mussarela generosa, molho, tomate cereja e manjericão fresco.",
      },
      {
        nome: "Portuguesa",
        preco: 57.9,
        categoria: "Pizzas",
        descricao:
          "Presunto fatiado, mussarela derretida e orégano — clássico da casa.",
      },
      {
        nome: "Refrigerante",
        preco: 7.9,
        categoria: "Bebidas",
        descricao: "Lata gelada 350ml — escolha o sabor no pedido.",
      },
    ],
    cta: "Pedir pizza",
  },
  {
    id: "restaurante",
    label: "Marmitaria & Restaurante",
    blurb: "Cardápio, delivery e reservas pelo WhatsApp.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — sabor de verdade em ${c}`,
    subheadline: () =>
      "Pratos feitos na hora, delivery rápido e atendimento no WhatsApp.",
    sobre: (n, c) =>
      `O ${n} é referência em ${c}: ingredientes frescos, porções generosas e um cardápio pensado para o dia a dia e ocasiões especiais.`,
    servicos: [
      {
        titulo: "Delivery rápido",
        descricao: "Pedidos pelo site com confirmação no WhatsApp.",
      },
      {
        titulo: "Marmitas e combos",
        descricao: "Opções práticas para almoço e jantar.",
      },
      {
        titulo: "Eventos e encomendas",
        descricao: "Cardápio especial sob consulta.",
      },
    ],
    diferenciais: [
      "Cardápio atualizado",
      "Entrega na região",
      "Atendimento humano",
    ],
    catalogo: [
      {
        nome: "Marmitex Picanha G",
        preco: 42.9,
        categoria: "Marmitex",
        descricao:
          "Marmitex tamanho G com picanha grelhada, arroz, feijão e salada.",
      },
      {
        nome: "Frango Grelhado M",
        preco: 29.9,
        categoria: "Marmitex",
        descricao:
          "Marmitex M com frango grelhado no ponto e acompanhamentos da casa.",
      },
      {
        nome: "Strogonoff + batata palha",
        preco: 34.9,
        categoria: "Pratos",
        descricao:
          "Strogonoff cremoso com arroz soltinho e batata palha crocante.",
      },
      {
        nome: "Feijoada serve 2",
        preco: 54.9,
        categoria: "Pratos",
        descricao:
          "Feijoada completa que serve 2 pessoas — acompanhamentos inclusos.",
      },
      {
        nome: "Suco Laranja 500ml",
        preco: 9.9,
        categoria: "Bebidas",
        descricao: "Suco de laranja natural 500ml — fresco e feito na hora.",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "marmitaria",
    label: "Marmitaria",
    blurb: "Marmitex, prato feito e delivery sem taxa de app.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — marmita de verdade em ${c}`,
    subheadline: () =>
      "Picanha, frango, strogonoff e feijoada — peça no Pix sem comissão.",
    sobre: (n, c) =>
      `A ${n} prepara marmitex generosas em ${c}: picanha, frango grelhado, strogonoff e feijoada com fotos 4K e entrega rápida.`,
    servicos: [
      {
        titulo: "Marmitex do dia",
        descricao: "Tamanhos M e G com acompanhamento completo.",
      },
      {
        titulo: "Delivery quentinho",
        descricao: "Pedido pelo site com confirmação no WhatsApp.",
      },
      {
        titulo: "Encomendas",
        descricao: "Feijoada e pratos pra família sob consulta.",
      },
    ],
    diferenciais: ["Porção generosa", "Fotos 4K", "Pix sem taxa"],
    catalogo: [
      {
        nome: "Marmitex Picanha G",
        preco: 42.9,
        categoria: "Marmitex",
        descricao:
          "Marmitex tamanho G com picanha grelhada, arroz, feijão e salada.",
      },
      {
        nome: "Frango Grelhado M",
        preco: 29.9,
        categoria: "Marmitex",
        descricao:
          "Marmitex M com frango grelhado no ponto e acompanhamentos da casa.",
      },
      {
        nome: "Strogonoff + batata palha",
        preco: 34.9,
        categoria: "Pratos",
        descricao:
          "Strogonoff cremoso com arroz soltinho e batata palha crocante.",
      },
      {
        nome: "Feijoada serve 2",
        preco: 54.9,
        categoria: "Pratos",
        descricao:
          "Feijoada completa que serve 2 pessoas — acompanhamentos inclusos.",
      },
      {
        nome: "Suco Laranja 500ml",
        preco: 9.9,
        categoria: "Bebidas",
        descricao: "Suco de laranja natural 500ml — fresco e feito na hora.",
      },
    ],
    cta: "Pedir marmita",
  },
  {
    id: "bebidas",
    label: "Disk Bebidas",
    blurb: "Cerveja, whisky, refri e vinho gelados no delivery.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — gelada na porta em ${c}`,
    subheadline: () =>
      "Pack de cerveja, combos e vinho — disk delivery com Pix sem taxa.",
    sobre: (n, c) =>
      `A ${n} entrega bebidas geladas em ${c}: cerveja, whisky, refrigerante, água e vinho com fotos 4K e pedido no Pix.`,
    servicos: [
      {
        titulo: "Disk delivery",
        descricao: "Bebidas geladas na porta, sem comissão de app.",
      },
      {
        titulo: "Packs e combos",
        descricao: "Cerveja, whisky com energético e gelo.",
      },
      {
        titulo: "Retirada rápida",
        descricao: "Peça e retire no balcão.",
      },
    ],
    diferenciais: ["Bem gelada", "Packs prontos", "Pix direto"],
    catalogo: [
      {
        nome: "Pack Cerveja Pilsen 12x350",
        preco: 48.9,
        categoria: "Cervejas",
        descricao:
          "Doze latas de 350ml bem geladas, prontas pro delivery e pro churrasco.",
      },
      {
        nome: "Combo Whisky & Energético + Gelo",
        preco: 39.9,
        categoria: "Combos",
        descricao:
          "Whisky, energético e gelo no ponto — combo festa pra beber agora.",
      },
      {
        nome: "Refrigerante 2L",
        preco: 12.9,
        categoria: "Refrigerantes",
        descricao: "Garrafa de 2 litros gelada — escolha o sabor no pedido.",
      },
      {
        nome: "Água Mineral fardo 12x500",
        preco: 18.9,
        categoria: "Águas",
        descricao:
          "Fardo com 12 garrafas de 500ml — hidratação pra casa e escritório.",
      },
      {
        nome: "Vinho Tinto 750ml",
        preco: 59.9,
        categoria: "Vinhos",
        descricao:
          "Garrafa 750ml selecionada — ideal pra acompanhar carnes e queijos.",
      },
    ],
    cta: "Pedir gelada",
  },
  {
    id: "acai",
    label: "Açaí & Sorveteria",
    blurb: "Tigelas de açaí, sorvetes e milkshakes de fruta.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — açaí e sorvete em ${c}`,
    subheadline: () =>
      "Açaí cremoso, frutas frescas, granola e sorvetes geladinhos.",
    sobre: (n, c) =>
      `No ${n}, cada tigela é montada na hora em ${c}: açaí roxo cremoso, frutas tropicais, granola e sorvetes artesanais.`,
    servicos: [
      {
        titulo: "Delivery gelado",
        descricao: "Chega no ponto, sem derreter a experiência.",
      },
      {
        titulo: "Tigelas personalizadas",
        descricao: "Monte com frutas, granola e mel.",
      },
      {
        titulo: "Sorveteria da casa",
        descricao: "Sorvetes de frutas vermelhas e milkshakes 400ml.",
      },
    ],
    diferenciais: ["Cremoso de verdade", "Frutas frescas", "Entrega rápida"],
    catalogo: [
      {
        nome: "Tropical fruit acai bowl",
        preco: 26.9,
        categoria: "Açaí",
        descricao:
          "Açaí roxo cremoso com kiwi, banana, morango e frutas tropicais.",
      },
      {
        nome: "Copo Ninho & Morango",
        preco: 22.9,
        categoria: "Copos",
        descricao:
          "Creme de Ninho gelado com morango fresco — doce, leve e no ponto.",
      },
      {
        nome: "Energia granola & mel",
        preco: 24.9,
        categoria: "Açaí",
        descricao:
          "Base cremosa com granola crocante, frutas vermelhas e fio de mel.",
      },
      {
        nome: "Sorvete frutas vermelhas & acai",
        preco: 16.9,
        categoria: "Sorvetes",
        descricao:
          "Sorvete de frutas vermelhas com toque de açaí — gelado e intenso.",
      },
      {
        nome: "Milkshake 400ml",
        preco: 19.9,
        categoria: "Bebidas",
        descricao:
          "Milkshake cremoso 400ml de morango — espuma leve e fruta fresca.",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "sushi",
    label: "Sushi & Oriental",
    blurb: "Combinados, temaki e hot roll.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — combinados frescos em ${c}`,
    subheadline: () =>
      "Salmão, temaki, hot roll e yakisoba — peça direto.",
    sobre: (n, c) =>
      `O ${n} prepara combinados frescos em ${c}: peixe selecionado, hot crocante e delivery cuidadoso.`,
    servicos: [
      {
        titulo: "Combinados",
        descricao: "Montagens prontas para dividir.",
      },
      {
        titulo: "Delivery japonês",
        descricao: "Embalagem que preserva o frescor.",
      },
      {
        titulo: "Hot & temaki",
        descricao: "Os mais pedidos da casa.",
      },
    ],
    diferenciais: ["Peixe fresco", "Montagem cuidadosa", "Entrega rápida"],
    catalogo: [
      {
        nome: "Combinado Salmão",
        preco: 79.9,
        categoria: "Combinados",
        descricao: "20 peças: sashimi, niguiri e uramaki de salmão.",
      },
      {
        nome: "Temaki",
        preco: 24.9,
        categoria: "Temakis",
        descricao: "Cone crocante recheado — salmão, atum ou hot.",
      },
      {
        nome: "Hot Roll",
        preco: 32.9,
        categoria: "Hot",
        descricao:
          "Hot roll empanado dourado com cream cheese, salmão e tarê.",
      },
      {
        nome: "Yakisoba",
        preco: 36.9,
        categoria: "Pratos",
        descricao: "Macarrão salteado com legumes e proteína.",
      },
      {
        nome: "Guioza",
        preco: 22.9,
        categoria: "Entradas",
        descricao: "6 unidades grelhadas com molho shoyu-gengibre.",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "lanches",
    label: "Lanches & Hot Dog",
    blurb: "Lanches, hot dog e combos pra delivery.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — lanches e hot dog em ${c}`,
    subheadline: () =>
      "Hot dog artesanal, X-Tudo e batata — peça direto, sem taxa de app.",
    sobre: (n, c) =>
      `A ${n} serve lanches generosos em ${c}: pão macio, molhos da casa e delivery rápido pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Hot dog artesanal",
        descricao: "Tradicional, catupiry ou completo.",
      },
      {
        titulo: "Combos",
        descricao: "Lanche + batata + refrigerante.",
      },
      {
        titulo: "Delivery próprio",
        descricao: "Pedido direto sem comissão de aplicativo.",
      },
    ],
    diferenciais: ["Sem taxa de app", "Porções generosas", "Entrega rápida"],
    catalogo: [
      {
        nome: "Hot Dog Completo",
        preco: 22.9,
        categoria: "Hot Dog",
        descricao: "Salsicha, milho, batata palha, molhos e queijo.",
      },
      {
        nome: "X-Tudo",
        preco: 28.9,
        categoria: "Lanches",
        descricao: "Burger, ovo, bacon, queijo, salada e molho especial.",
      },
      {
        nome: "Misto Quente",
        preco: 16.9,
        categoria: "Lanches",
        descricao: "Presunto, mussarela e pão na chapa.",
      },
      {
        nome: "Batata Frita",
        preco: 18.9,
        categoria: "Acompanhamentos",
        descricao: "Porção crocante com molho da casa.",
      },
      {
        nome: "Refrigerante",
        preco: 7.9,
        categoria: "Bebidas",
        descricao: "Lata gelada 350 ml.",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "espetinhos",
    label: "Espetinhos & Churrasco",
    blurb: "Espetos, churrasco e porções no ponto.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — espeto e brasa em ${c}`,
    subheadline: () =>
      "Espetinhos no ponto, picanha e porções — peça pelo WhatsApp.",
    sobre: (n, c) =>
      `A ${n} assa na brasa em ${c}: carne selecionada, tempero da casa e delivery fumegante.`,
    servicos: [
      {
        titulo: "Espetinhos",
        descricao: "Carne, frango, linguiça e queijo.",
      },
      {
        titulo: "Porções",
        descricao: "Acompanhamentos generosos pra mesa.",
      },
      {
        titulo: "Delivery na brasa",
        descricao: "Embalagem que preserva o calor.",
      },
    ],
    diferenciais: ["Brasa no ponto", "Temperos da casa", "Entrega rápida"],
    catalogo: [
      {
        nome: "Espeto de Picanha",
        preco: 18.9,
        categoria: "Espetos",
        descricao: "Picanha grelhada com sal grosso.",
      },
      {
        nome: "Espeto de Frango",
        preco: 12.9,
        categoria: "Espetos",
        descricao: "Cubos de frango temperados na brasa, fogo vivo.",
      },
      {
        nome: "Espeto de Linguiça",
        preco: 14.9,
        categoria: "Espetos",
        descricao: "Linguiça artesanal grelhada com tomate e ervas.",
      },
      {
        nome: "Porção de Mandioca",
        preco: 24.9,
        categoria: "Porções",
        descricao: "Mandioca frita crocante com ervas e molho da casa.",
      },
      {
        nome: "Combo Churrasco",
        preco: 59.9,
        categoria: "Combos",
        descricao: "Espetos na brasa + porção + refrigerante.",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "barbearia",
    label: "Barbearia",
    blurb: "Agenda, cortes e combos com visual clean.",
    objetivo: "agendamento",
    arquitetura: "tech_conversao",
    paletaPreset: "preto_gourmet",
    modoPrincipal: "loja",
    headline: (n) => `${n} — corte preciso, estilo seu`,
    subheadline: (n, c) =>
      `Barbearia em ${c} com horário marcado e atendimento sem fila.`,
    sobre: (n, c) =>
      `Na ${n}, cada cliente sai com o visual alinhado. Ambiente moderno em ${c}, produtos de qualidade e profissionais experientes.`,
    servicos: [
      {
        titulo: "Corte Degradê",
        descricao: "Fade preciso e finalização.",
      },
      {
        titulo: "Barba Terapia",
        descricao: "Toalha quente, óleo e alinhamento.",
      },
      {
        titulo: "Pacote VIP",
        descricao: "Corte + barba + sobrancelha.",
      },
    ],
    diferenciais: ["Horário marcado", "Ambiente premium", "Produtos top"],
    catalogo: [
      {
        nome: "Corte Degradê",
        preco: 55,
        categoria: "Cabelo",
        descricao: "Fade preciso, finalização e consultoria de estilo.",
      },
      {
        nome: "Barba Terapia",
        preco: 45,
        categoria: "Barba",
        descricao: "Toalha quente, óleo, navalha e hidratação.",
      },
      {
        nome: "Sobrancelha",
        preco: 25,
        categoria: "Estética",
        descricao: "Design alinhado ao formato do rosto — fios definidos.",
      },
      {
        nome: "Limpeza de Pele",
        preco: 89,
        categoria: "Estética",
        descricao: "Limpeza profunda com algodão, máscara e finalização.",
      },
      {
        nome: "Pacote VIP",
        preco: 110,
        categoria: "Pacotes",
        descricao: "Corte + barba + sobrancelha no ambiente da barbearia.",
      },
    ],
    cta: "Agendar no WhatsApp",
  },
  {
    id: "salao",
    label: "Salão & Cabeleireira",
    blurb: "Beleza, agendamento e pacotes.",
    objetivo: "agendamento",
    arquitetura: "editorial_luxo",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n) => `${n} — beleza com hora marcada`,
    subheadline: () =>
      "Cabelo, unhas e estética com atendimento personalizado.",
    sobre: (n, c) =>
      `O ${n} oferece cuidado completo em ${c}: profissionais especializados, produtos selecionados e agenda organizada pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Corte e finalização",
        descricao: "Corte, hidratação e styling.",
      },
      {
        titulo: "Coloração",
        descricao: "Mechas, tonalização e correção.",
      },
      {
        titulo: "Manicure & pedicure",
        descricao: "Acabamento impecável.",
      },
    ],
    diferenciais: ["Agenda online", "Produtos premium", "Ambiente acolhedor"],
    catalogo: [
      {
        nome: "Corte e Finalização",
        preco: 120,
        categoria: "Cabelo",
        descricao: "Corte, hidratação leve e brush/finalização.",
      },
      {
        nome: "Escova Modeladora",
        preco: 90,
        categoria: "Cabelo",
        descricao: "Volume e brilho com proteção térmica.",
      },
      {
        nome: "Coloração / Mechas",
        preco: 280,
        categoria: "Cor",
        descricao: "Diagnóstico + aplicação + finalização.",
      },
      {
        nome: "Manicure & Pedicure",
        preco: 75,
        categoria: "Unhas",
        descricao: "Cuidados completos com esmaltação.",
      },
      {
        nome: "Design de Sobrancelha",
        preco: 45,
        categoria: "Estética",
        descricao:
          "Alinhamento e preenchimento sob medida — olhar em evidência.",
      },
    ],
    cta: "Agendar horário",
  },
  {
    id: "unhas",
    label: "Manicure, Pedicure & Unhas",
    blurb: "Manicure, alongamento e nail art.",
    objetivo: "agendamento",
    arquitetura: "editorial_luxo",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n) => `${n} — unhas impecáveis`,
    subheadline: () =>
      "Manicure, pedicure, alongamento e nail art com hora marcada.",
    sobre: (n, c) =>
      `A ${n} cuida das suas unhas em ${c}: higiene, acabamento premium e agenda fácil pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Manicure completa",
        descricao: "Cutilagem, esmaltação e finalização.",
      },
      {
        titulo: "Alongamento em gel",
        descricao: "Formato e resistência sob medida.",
      },
      {
        titulo: "Nail art",
        descricao: "Detalhes artísticos e tendências.",
      },
    ],
    diferenciais: ["Higiene rigorosa", "Agenda online", "Produtos premium"],
    catalogo: [
      {
        nome: "Manicure Completa",
        preco: 55,
        categoria: "Unhas",
        descricao: "Cutilagem, esmaltação tradicional e hidratação.",
      },
      {
        nome: "Pedicure Spa",
        preco: 75,
        categoria: "Unhas",
        descricao: "Esfoliação, cutilagem e esmaltação.",
      },
      {
        nome: "Alongamento em Gel",
        preco: 150,
        categoria: "Alongamento",
        descricao: "Estrutura em gel com formato personalizado.",
      },
      {
        nome: "Blindagem / Banho de Gel",
        preco: 90,
        categoria: "Tratamentos",
        descricao:
          "Preparação e banho de gel com lâmpada LED — proteção e brilho.",
      },
      {
        nome: "Nail Art",
        preco: 40,
        categoria: "Nail art",
        descricao: "Arte sob medida — francesinha, foil ou desenho.",
      },
    ],
    cta: "Agendar unhas",
  },
  {
    id: "sobrancelha",
    label: "Design de Sobrancelhas & Cílios",
    blurb: "Design, henna e brow lamination.",
    objetivo: "agendamento",
    arquitetura: "editorial_luxo",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n) => `${n} — olhar em evidência`,
    subheadline: () =>
      "Design de sobrancelha, henna e brow lamination com precisão.",
    sobre: (n, c) =>
      `Na ${n}, o design de sobrancelha em ${c} valoriza o olhar com técnicas modernas e produtos selecionados.`,
    servicos: [
      {
        titulo: "Design de sobrancelha",
        descricao: "Mapeamento e alinhamento do formato.",
      },
      {
        titulo: "Henna",
        descricao: "Cor e preenchimento natural.",
      },
      {
        titulo: "Brow lamination",
        descricao: "Fios alinhados e volume suave.",
      },
    ],
    diferenciais: ["Mapeamento preciso", "Produtos top", "Resultado natural"],
    catalogo: [
      {
        nome: "Design de Sobrancelha",
        preco: 45,
        categoria: "Sobrancelha",
        descricao: "Mapeamento facial + pinça/linha e finalização do arco.",
      },
      {
        nome: "Design com Henna",
        preco: 65,
        categoria: "Sobrancelha",
        descricao:
          "Design com preenchimento e cor suave — fios definidos e naturais.",
      },
      {
        nome: "Brow Lamination",
        preco: 120,
        categoria: "Brow",
        descricao:
          "Alinhamento e nutrição dos fios para um olhar limpo e marcado.",
      },
      {
        nome: "Buço",
        preco: 25,
        categoria: "Depilação",
        descricao: "Depilação delicada da região do buço e contorno facial.",
      },
      {
        nome: "Pacote Brow VIP",
        preco: 160,
        categoria: "Pacotes",
        descricao: "Design + henna + lamination — pacote completo do olhar.",
      },
    ],
    cta: "Agendar brow",
  },
  {
    id: "clinica",
    label: "Clínica & Estética",
    blurb: "Confiança, agendamento e autoridade.",
    objetivo: "agendamento",
    arquitetura: "editorial_luxo",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — cuidado de verdade em ${c}`,
    subheadline: () =>
      "Atendimento humanizado, profissionais qualificados e agenda fácil.",
    sobre: (n, c) =>
      `A ${n} cuida de você em ${c} com foco em acolhimento, clareza e resultados. Agende sua avaliação pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Consulta / avaliação",
        descricao: "Primeiro atendimento com plano personalizado.",
      },
      {
        titulo: "Acompanhamento",
        descricao: "Retornos e suporte contínuo.",
      },
      {
        titulo: "Orientação familiar",
        descricao: "Dúvidas e encaminhamentos.",
      },
    ],
    diferenciais: ["Profissionais qualificados", "Horários flexíveis", "Local acessível"],
    catalogo: [
      {
        nome: "Consulta Inicial",
        preco: 180,
        categoria: "Consultas",
        descricao: "Avaliação completa com plano de cuidado.",
      },
      {
        nome: "Retorno / Acompanhamento",
        preco: 120,
        categoria: "Consultas",
        descricao: "Revisão de evolução e ajustes no plano.",
      },
      {
        nome: "Avaliação Especializada",
        preco: 250,
        categoria: "Especialidades",
        descricao: "Atendimento focado na sua necessidade.",
      },
      {
        nome: "Pacote Mensal",
        preco: 490,
        categoria: "Planos",
        descricao: "4 sessões com prioridade na agenda.",
      },
      {
        nome: "Teleorientação",
        preco: 99,
        categoria: "Online",
        descricao: "Orientação rápida por vídeo/WhatsApp.",
      },
    ],
    cta: "Agendar avaliação",
  },
  {
    id: "pet",
    label: "Pet Shop",
    blurb: "Banho, tosa e produtos com carinho.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n) => `${n} — seu pet bem cuidado`,
    subheadline: (n, c) =>
      `Banho, tosa e produtos em ${c} com horário marcado.`,
    sobre: (n, c) =>
      `No ${n}, cada pet é tratado com carinho. Equipe experiente em ${c}, ambiente seguro e produtos selecionados.`,
    servicos: [
      {
        titulo: "Banho e tosa",
        descricao: "Higiene completa com horário marcado.",
      },
      {
        titulo: "Produtos e rações",
        descricao: "Linha premium e sob consulta.",
      },
      {
        titulo: "Taxi pet",
        descricao: "Buscamos e levamos na região (consulte).",
      },
    ],
    diferenciais: ["Equipe carinhosa", "Horário marcado", "Produtos top"],
    catalogo: [
      {
        nome: "Banho Completo",
        preco: 69.9,
        categoria: "Serviços",
        descricao: "Higiene, secagem e perfume pet.",
      },
      {
        nome: "Tosa Higiênica",
        preco: 49.9,
        categoria: "Serviços",
        descricao: "Acabamento limpo e confortável para o pet.",
      },
      {
        nome: "Consulta Veterinária",
        preco: 120,
        categoria: "Saúde",
        descricao: "Avaliação clínica com orientação personalizada.",
      },
      {
        nome: "Ração Premium",
        preco: 89.9,
        categoria: "Produtos",
        descricao:
          "Ração seca premium no pote — linha selecionada por porte e sabor.",
      },
      {
        nome: "Combo Banho + Tosa",
        preco: 99.9,
        categoria: "Combos",
        descricao: "Pacote completo com desconto da casa.",
      },
    ],
    cta: "Falar no WhatsApp",
  },
  {
    id: "padaria",
    label: "Padaria",
    blurb: "Pães frescos, encomendas e delivery.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — fresquinho todo dia em ${c}`,
    subheadline: () =>
      "Pães, salgados e doces com encomenda pelo WhatsApp.",
    sobre: (n, c) =>
      `A ${n} produz todos os dias em ${c}: massa fresca, café da manhã completo e encomendas para eventos.`,
    servicos: [
      {
        titulo: "Padaria do dia",
        descricao: "Pães, bolos e salgados frescos.",
      },
      {
        titulo: "Encomendas",
        descricao: "Festas e cafés corporativos.",
      },
      {
        titulo: "Delivery",
        descricao: "Entrega na região (consulte).",
      },
    ],
    diferenciais: ["Produção diária", "Encomendas", "Preço justo"],
    catalogo: [
      {
        nome: "Pão Francês (kg)",
        preco: 18.9,
        categoria: "Pães",
        descricao: "Crocante por fora, macio por dentro — fornada do dia.",
      },
      {
        nome: "Pão de Queijo",
        preco: 12.9,
        categoria: "Salgados",
        descricao: "Porção com 6 unidades quentinhas.",
      },
      {
        nome: "Croissant",
        preco: 9.9,
        categoria: "Folhados",
        descricao: "Manteiga, folhagem leve e miolo aerado.",
      },
      {
        nome: "Bolo Caseiro",
        preco: 42.9,
        categoria: "Doces",
        descricao: "Fatia generosa — sabores rotativos da casa.",
      },
      {
        nome: "Café com Leite",
        preco: 7.9,
        categoria: "Bebidas",
        descricao: "Café filtrado com leite cremoso.",
      },
    ],
    cta: "Encomendar no WhatsApp",
  },
  {
    id: "cafe",
    label: "Confeitaria & Café",
    blurb: "Cardápio leve e visual acolhedor.",
    objetivo: "catalogo",
    arquitetura: "editorial_luxo",
    paletaPreset: "preto_gourmet",
    modoPrincipal: "loja",
    headline: (n) => `${n} — café, conversa e sabor`,
    subheadline: () =>
      "Bebidas especiais, lanches e um cantinho pra pausar.",
    sobre: (n, c) =>
      `No ${n}, o café é ritual. Ambiente acolhedor em ${c}, grãos selecionados e cardápio para qualquer hora do dia.`,
    servicos: [
      {
        titulo: "Espressos e especiais",
        descricao: "Métodos e blends da casa.",
      },
      {
        titulo: "Brunch e lanches",
        descricao: "Opções doces e salgadas.",
      },
      {
        titulo: "Para viagem",
        descricao: "Peça pelo WhatsApp e retire.",
      },
    ],
    diferenciais: ["Ambiente aconchegante", "Grãos selecionados", "Wi‑Fi"],
    catalogo: [
      {
        nome: "Espresso",
        preco: 8.9,
        categoria: "Cafés",
        descricao: "Shot intenso com crema dourada.",
      },
      {
        nome: "Cappuccino",
        preco: 14.9,
        categoria: "Cafés",
        descricao: "Espresso, leite vaporizado e microespuma.",
      },
      {
        nome: "Cold Brew",
        preco: 16.9,
        categoria: "Cafés",
        descricao: "Extração a frio, suave e gelado.",
      },
      {
        nome: "Croissant com Queijo",
        preco: 18.9,
        categoria: "Lanches",
        descricao: "Folhado quente com queijo derretido.",
      },
      {
        nome: "Brownie da Casa",
        preco: 14.9,
        categoria: "Doces",
        descricao: "Chocolate intenso, opcional com sorvete.",
      },
    ],
    cta: "Pedir no WhatsApp",
  },
  {
    id: "oficina",
    label: "Oficina / serviços",
    blurb: "Orçamentos rápidos e confiança local.",
    objetivo: "orcamentos",
    arquitetura: "impacto_local",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — solução rápida em ${c}`,
    subheadline: () =>
      "Diagnóstico claro, orçamento no WhatsApp e serviço com garantia.",
    sobre: (n, c) =>
      `A ${n} atende ${c} com transparência: prazo combinado, peças de qualidade e comunicação direta pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Diagnóstico",
        descricao: "Avaliamos e explicamos o problema.",
      },
      {
        titulo: "Manutenção",
        descricao: "Serviço completo com garantia.",
      },
      {
        titulo: "Emergência",
        descricao: "Atendimento ágil (consulte disponibilidade).",
      },
    ],
    diferenciais: ["Orçamento claro", "Garantia", "Atendimento local"],
    catalogo: [
      {
        nome: "Diagnóstico Técnico",
        preco: 79.9,
        categoria: "Avaliação",
        descricao: "Inspeção completa com laudo simples no WhatsApp.",
      },
      {
        nome: "Manutenção Preventiva",
        preco: 189.9,
        categoria: "Serviços",
        descricao: "Revisão, ajustes e checklist de segurança.",
      },
      {
        nome: "Reparo Express",
        preco: 149.9,
        categoria: "Serviços",
        descricao: "Conserto rápido com peças sob consulta.",
      },
      {
        nome: "Troca de Peças",
        preco: 99.9,
        categoria: "Peças",
        descricao: "Mão de obra — peça cotada à parte.",
      },
      {
        nome: "Atendimento Emergencial",
        preco: 249.9,
        categoria: "Urgência",
        descricao: "Prioridade no mesmo dia (sujeito à agenda).",
      },
    ],
    cta: "Pedir orçamento",
  },
  {
    id: "loja",
    label: "Loja & Varejo",
    blurb: "Catálogo digital e vitrine de produtos.",
    objetivo: "catalogo",
    arquitetura: "tech_conversao",
    paletaPreset: "azul_confianca",
    modoPrincipal: "loja",
    headline: (n, c) => `${n} — o melhor de ${c} online`,
    subheadline: () =>
      "Catálogo atualizado, preços claros e pedido no WhatsApp.",
    sobre: (n, c) =>
      `A ${n} leva o varejo de ${c} para o digital: vitrine organizada, atendimento rápido e retirada ou entrega.`,
    servicos: [
      {
        titulo: "Catálogo digital",
        descricao: "Produtos com foto e preço.",
      },
      {
        titulo: "Encomendas",
        descricao: "Reserve e retire na loja.",
      },
      {
        titulo: "Delivery",
        descricao: "Entrega na região (consulte).",
      },
    ],
    diferenciais: ["Preços claros", "Estoque local", "Atendimento ágil"],
    catalogo: [
      {
        nome: "Produto Destaque",
        preco: 79.9,
        categoria: "Destaques",
        descricao: "O mais pedido da semana — estoque local.",
      },
      {
        nome: "Kit Promoção",
        preco: 129.9,
        categoria: "Kits",
        descricao: "Combo com economia para levar mais.",
      },
      {
        nome: "Serviço Express",
        preco: 59.9,
        categoria: "Serviços",
        descricao: "Atendimento ágil com orçamento no WhatsApp.",
      },
      {
        nome: "Encomenda Sob Medida",
        preco: 99.9,
        categoria: "Encomendas",
        descricao: "Reserve, personalize e retire na loja.",
      },
      {
        nome: "Lançamento",
        preco: 89.9,
        categoria: "Novidades",
        descricao: "Novidade da semana com preço de lançamento.",
      },
    ],
    cta: "Comprar no WhatsApp",
  },
  {
    id: "delivery",
    label: "Delivery / iFood style",
    blurb: "Layout Express estilo delivery.",
    objetivo: "catalogo",
    arquitetura: "impacto_local",
    paletaPreset: "vermelho_apetite",
    modoPrincipal: "loja",
    headline: (n) => `${n} — peça agora, receba rápido`,
    subheadline: () =>
      "Cardápio claro, combos e confirmação no WhatsApp.",
    sobre: (n, c) =>
      `O ${n} entrega em ${c} com agilidade: cardápio digital, combos e acompanhamento do pedido pelo WhatsApp.`,
    servicos: [
      {
        titulo: "Delivery próprio",
        descricao: "Sem taxa abusiva de apps (consulte).",
      },
      {
        titulo: "Combos do dia",
        descricao: "Promoções rotativas.",
      },
      {
        titulo: "Pedidos em grupo",
        descricao: "Ideal para escritório e família.",
      },
    ],
    diferenciais: ["Entrega rápida", "Cardápio claro", "Preço justo"],
    catalogo: [
      {
        nome: "Combo Smash",
        preco: 42.9,
        categoria: "Combos",
        descricao: "Smash duplo, queijo derretido, batata e refrigerante.",
      },
      {
        nome: "X-Bacon",
        preco: 34.9,
        categoria: "Burgers",
        descricao: "Burger suculento com bacon crocante e molho da casa.",
      },
      {
        nome: "Batata Rústica",
        preco: 22.9,
        categoria: "Acompanhamentos",
        descricao: "Porção generosa com tempero especial e molho.",
      },
      {
        nome: "Milkshake",
        preco: 19.9,
        categoria: "Bebidas",
        descricao: "Cremoso, no ponto — chocolate, ovomaltine ou morango.",
      },
      {
        nome: "Sobremesa",
        preco: 16.9,
        categoria: "Sobremesas",
        descricao: "Doce do dia para fechar o pedido com chave de ouro.",
      },
    ],
    cta: "Pedir agora",
  },
] as const;

export function getNichoPrevia(id: string | null | undefined): NichoPrevia {
  const found = NICHOS_PREVIA.find((n) => n.id === id);
  return found || NICHOS_PREVIA[0];
}

export function parseNichoPreviaId(raw: unknown): NichoPreviaId {
  const v = String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  const hit = NICHOS_PREVIA.find((n) => n.id === v);
  if (hit) return hit.id;

  const byLabel = NICHOS_PREVIA.find(
    (n) =>
      n.label
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase() === v ||
      n.label
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(v),
  );
  if (byLabel && v.length >= 4) return byLabel.id;

  // Free-text / alias → closest curated previa id via photo pack map.
  const packId = resolveNichePhotoPackId(v);
  const fromPack = NICHOS_PREVIA.find((n) => n.id === packId);
  if (fromPack) return fromPack.id;

  if (packId === "comercio") return "loja";
  if (packId === "padaria") return "padaria";
  if (packId === "cafe") return "cafe";
  if (packId === "clinica") return "clinica";
  if (packId === "oficina") return "oficina";
  if (packId === "delivery") return "delivery";
  if (packId === "loja") return "loja";
  if (packId === "bebidas") return "bebidas";
  if (packId === "marmitaria") return "marmitaria";
  return "restaurante";
}

export function slugifyPrevia(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40);
}

export function makePreviaSlug(nome: string): string {
  let base = slugifyPrevia(nome) || "previa";
  if (isReservedSensitiveSlug(base) || isReservedSensitiveSlug(nome)) {
    base = "previa";
  }
  const alphabet = "abcdefghijklmnopqrstuvwxyz23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  const candidate = `${base}-${suffix}`;
  return isReservedSensitiveSlug(candidate)
    ? `previa-${suffix}`
    : candidate;
}

export type BuildPreviaCatalogItem = {
  nome: string;
  preco: number;
  categoria?: string;
  descricao?: string;
  photoUrl?: string;
  imagemUrl?: string;
  adicionais?: { nome: string; preco: number }[];
};

export type BuildPreviaInput = {
  nomeEmpresa: string;
  nichoId: NichoPreviaId;
  corPrimaria?: string;
  corSecundaria?: string;
  paletaPreset?: PaletaPreset;
  whatsapp?: string;
  cidade?: string;
  afiliadoRef: string;
  afiliadoId: string;
  comissaoCentavos: number;
  previaSlug: string;
  /** Custom affiliate pricing stamped on conteudo_json */
  domainType?: "free" | "paid";
  setupFee?: number;
  customMonthlyPrice?: number;
  firstMonthPrice?: number;
  affiliateSetupProfit?: number;
  /** When set (e.g. clone from competitor menu), replaces curated photo-bank catalog. */
  catalogoOverride?: BuildPreviaCatalogItem[];
  /** Optional banner/hero override (scraped og:image etc.). */
  heroPhotoUrl?: string;
};

export function buildPreviaConteudo(input: BuildPreviaInput): {
  conteudo: ConteudoSite;
  estilo: EstiloSite;
  cidade: string;
  whatsapp: string;
  dominio: string;
  heroUrl: string;
  /** Thematic / demo logo when partner did not upload one */
  logoUrl: string;
  itemPhotoUrls: string[];
} {
  const nicho = getNichoPrevia(input.nichoId);
  const cidade = String(input.cidade || "").trim() || "sua cidade";
  const whatsapp =
    String(input.whatsapp || "")
      .replace(/\D+/g, "")
      .trim() || "5500000000000";
  const nome = String(input.nomeEmpresa || "").trim() || "Seu negócio";
  const estilo = estiloFromArquitetura(nicho.arquitetura);
  const paleta = input.paletaPreset || nicho.paletaPreset;
  const photoBank = photosForPreviaNicho(nicho.id);
  const liveBg = nicheLiveBackgroundFields(nicho.id);
  const demoMedia = resolvePreviaDemoMedia(nicho.id, {
    storeName: nome,
    accentHex: input.corPrimaria || photoBank.accentHex,
  });
  const accentHex =
    input.corPrimaria || demoMedia.brandColor || photoBank.accentHex;
  // Banner: explicit override (clone) → demo 4K still → photo-bank hero
  const heroUrl =
    String(input.heroPhotoUrl || "").trim() ||
    demoMedia.still4kUrl ||
    photoBank.heroUrl;
  const logoUrl = demoMedia.logoUrl;

  // Prefer explicit override (clone), then curated photo-bank, then nicho.catalogo.
  const bankItems = photoBank.items;
  const override = (input.catalogoOverride || [])
    .map((item) => ({
      nome: String(item.nome || "").trim(),
      preco: Number(item.preco) || 0,
      categoria: String(item.categoria || "Cardápio").trim() || "Cardápio",
      descricao: String(item.descricao || "").trim(),
      photoUrl: String(item.photoUrl || item.imagemUrl || "").trim(),
      adicionais: Array.isArray(item.adicionais)
        ? item.adicionais
            .map((addon) => ({
              nome: String(addon?.nome || "").trim(),
              preco: Number(addon?.preco) || 0,
            }))
            .filter((addon) => addon.nome)
            .slice(0, 8)
        : [],
    }))
    .filter((item) => item.nome.length > 0);
  const sourceCatalog =
    override.length > 0
      ? override
      : bankItems.length > 0
        ? bankItems.map((item) => ({
            nome: item.label,
            preco: item.preco,
            categoria: item.categoria,
            descricao: item.descricao,
            photoUrl: item.photoUrl,
            adicionais: [],
          }))
        : (nicho.catalogo || []).map((item) => ({
            ...item,
            descricao: item.descricao || "",
            photoUrl: "",
            adicionais: [],
          }));

  const usedPhotos = new Set<string>();
  const catalogo = sourceCatalog.map((item, i) => {
    let photoUrl = String(item.photoUrl || "").trim();
    // Keep an explicit unique photo; otherwise strict label match only.
    // Never hand out a different pizza/dish just to fill the slot.
    if (!photoUrl || usedPhotos.has(photoUrl)) {
      const exact = matchExactDishPhoto(item.nome, nicho.id);
      photoUrl = exact?.photoUrl || NICHE_PHOTO_PLACEHOLDER;
    }
    if (photoUrl && photoUrl !== NICHE_PHOTO_PLACEHOLDER) {
      usedPhotos.add(photoUrl);
    }
    return {
      id: `previa-${nicho.id}-${i + 1}`,
      nome: item.nome,
      preco: item.preco,
      categoria: item.categoria,
      descricao: item.descricao || "",
      imagemUrl: photoUrl,
      photoUrl,
      destaque: i === 0,
      ...(item.adicionais?.length
        ? {
            adicionais: item.adicionais.map((addon, addonIndex) => ({
              id: `previa-addon-${i + 1}-${addonIndex + 1}`,
              nome: addon.nome,
              preco: addon.preco,
            })),
          }
        : {}),
    };
  });

  const conteudo = withContentDefaults(
    {
      headline: nicho.headline(nome, cidade),
      subheadline: nicho.subheadline(nome, cidade),
      sobreNos: nicho.sobre(nome, cidade),
      servicos: nicho.servicos,
      diferenciais: nicho.diferenciais,
      ctaTexto: nicho.cta,
      objetivo: nicho.objetivo,
      arquitetura: nicho.arquitetura,
      paletaPreset: paleta,
      corPrimaria: accentHex,
      corSecundaria: input.corSecundaria || "#18181B",
      corFundo: "#FAFAFA",
      modoPrincipal: "loja",
      tipoSite: "completo",
      catalogo,
      layout_tipo:
        nicho.id === "delivery" ? "ifood-express" : undefined,
      afiliado_ref: input.afiliadoRef,
      afiliado_id: input.afiliadoId,
      comissao_afiliado_centavos: input.comissaoCentavos,
      comissao_status: "pendente",
      domain_type: input.domainType || "free",
      setup_fee: input.setupFee || 0,
      custom_monthly_price: input.customMonthlyPrice || 70,
      first_month_price: input.firstMonthPrice || 0,
      affiliate_setup_profit: input.affiliateSetupProfit || 0,
      tipo_dominio:
        input.domainType === "paid" ? "dominio_proprio" : "subdominio_gratis",
      is_previa: true,
      previa_slug: input.previaSlug,
      nicho: nicho.id,
      hero_photo_url: heroUrl,
      // Official niche 4K loop — on by default for every affiliate prévia.
      ...liveBg,
      enderecoSugestao: cidade !== "sua cidade" ? cidade : "",
      horarioFuncionamento: "Seg–Sáb · 09h–19h",
      urgenciaTexto: "Prévia demonstrativa — ative para publicar de verdade.",
      delivery_mode: "both",
      own_delivery_fee_type: "fixed",
      own_delivery_fixed_fee: 899,
      own_delivery_estimated_minutes: 40,
      uber_direct_enabled: true,
      uber_direct_mode: "demo",
      uber_pickup_name: nome,
      uber_pickup_address: cidade !== "sua cidade" ? cidade : "",
      uber_pickup_phone: "+5511999999999",
      depoimentos: [
        {
          nome: "Cliente local",
          cargo: `Morador de ${cidade}`,
          texto: `Atendimento excelente da ${nome}. Recomendo!`,
        },
        {
          nome: "Parceiro",
          cargo: "Indicação",
          texto: "Site claro, pedido fácil e resposta rápida no WhatsApp.",
        },
      ],
      faq: [
        {
          pergunta: "Isso é o site oficial?",
          resposta:
            "Esta é uma prévia demonstrativa montada pelo parceiro MYN. Ao ativar, o domínio e o conteúdo passam a ser oficiais.",
        },
        {
          pergunta: "Como ativo?",
          resposta: (() => {
            const mensal = 70;
            const setup = Number(input.setupFee) || 0;
            if (setup > 0) {
              return `Toque em ativar: hoje você paga só a criação do site (R$ ${setup.toFixed(0)} de implantação). A mensalidade R$ ${mensal}/mês começa após 30 dias · 0% por pedido.`;
            }
            return `Toque em ativar: hoje só a criação do site; a mensalidade R$ ${mensal}/mês começa após 30 dias · 0% de comissão por pedido.`;
          })(),
        },
      ],
    } as Partial<ConteudoSite> & {
      afiliado_id?: string;
      is_previa?: boolean;
      previa_slug?: string;
      nicho?: string;
      hero_photo_url?: string;
    },
    { cidade, estilo },
  );

  // Preserve previa metadata even if withContentDefaults strips unknown keys.
  const enriched = {
    ...conteudo,
    catalogo: catalogo.map((item) => ({
      id: item.id,
      nome: item.nome,
      preco: item.preco,
      categoria: item.categoria,
      descricao: item.descricao,
      imagemUrl: item.imagemUrl || item.photoUrl,
      destaque: item.destaque,
      // Persist photoUrl alongside imagemUrl for affiliate API consumers.
      photoUrl: item.photoUrl || item.imagemUrl,
    })),
    afiliado_id: input.afiliadoId,
    is_previa: true,
    previa_slug: input.previaSlug,
    nicho: nicho.id,
    ...liveBg,
    ...stampStoreMedia(
      {
        hero_photo_url: heroUrl,
        banner_url: heroUrl,
        cover_url: heroUrl,
        ...liveBg,
      },
      { nicho: nicho.id, fillDefaults: true },
    ),
    corPrimaria: accentHex,
    corFundo: "#FAFAFA",
    delivery_mode: "both" as const,
    own_delivery_fee_type: "fixed" as const,
    own_delivery_fixed_fee: 899,
    own_delivery_estimated_minutes: 40,
    uber_direct_enabled: true,
    uber_direct_mode: "demo" as const,
  } as ConteudoSite & {
    afiliado_id: string;
    is_previa: boolean;
    previa_slug: string;
    nicho: string;
    hero_photo_url: string;
    catalogo: Array<{
      id: string;
      nome: string;
      preco: number;
      categoria: string;
      descricao: string;
      imagemUrl?: string;
      photoUrl?: string;
      destaque: boolean;
    }>;
  };

  const dominioBase = slugifyPrevia(nome) || "loja";
  return {
    conteudo: enriched,
    estilo,
    cidade: cidade === "sua cidade" ? "" : cidade,
    whatsapp: whatsapp === "5500000000000" ? "" : whatsapp,
    dominio: `${dominioBase}.com.br`,
    heroUrl,
    logoUrl,
    itemPhotoUrls: catalogo.map((c) => c.photoUrl || c.imagemUrl || ""),
  };
}

export function isStatusPrevia(status: string | null | undefined): boolean {
  const v = String(status || "")
    .trim()
    .toLowerCase();
  return v === "preview" || v === "previa";
}

export function previaPublicPath(slug: string, ref?: string): string {
  const base = `/previa/${encodeURIComponent(slug)}`;
  if (!ref) return base;
  return `${base}?ref=${encodeURIComponent(ref)}`;
}

export function previaAtivarPath(slug: string, ref: string): string {
  return `/previa/${encodeURIComponent(slug)}?ref=${encodeURIComponent(ref)}&ativar=1`;
}

export function previaWizardPath(siteId: string, ref: string): string {
  return `/afiliados/previa/${encodeURIComponent(siteId)}/completar?ref=${encodeURIComponent(ref)}`;
}

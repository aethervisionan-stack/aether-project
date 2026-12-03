import type { EstiloSite } from "./types";

export type ObjetivoSite =
  | "orcamentos"
  | "agendamento"
  | "catalogo"
  | "portfolio";

export type ArquiteturaSite =
  | "editorial_luxo"
  | "tech_conversao"
  | "impacto_local";

/** Conversion + legacy palette ids (legacy still parse for old sites). */
export type PaletaPreset =
  | "vermelho_apetite"
  | "laranja_energia"
  | "preto_gourmet"
  | "azul_confianca"
  | "custom"
  | "azul_executivo"
  | "verde_esmeralda"
  | "dourado_preto"
  | "terracota"
  | "vermelho_energia";

export type ModuloSite =
  | "calculadora"
  | "como_funciona"
  | "planos"
  | "localizacao"
  | "urgencia";

export const OBJETIVOS: {
  id: ObjetivoSite;
  title: string;
  blurb: string;
}[] = [
  {
    id: "orcamentos",
    title: "Gerar orçamentos no WhatsApp",
    blurb: "Botões e serviços pensados para pedir preço rápido.",
  },
  {
    id: "agendamento",
    title: "Agendamento de horários",
    blurb: "Escolha de horário que leva direto ao WhatsApp.",
  },
  {
    id: "catalogo",
    title: "Catálogo / cardápio",
    blurb: "Preços, categorias e botões de pedido.",
  },
  {
    id: "portfolio",
    title: "Portfólio e autoridade",
    blurb: "Galeria, números de experiência e prova social.",
  },
];

export const ARQUITETURAS: {
  id: ArquiteturaSite;
  title: string;
  blurb: string;
  estilo: EstiloSite;
}[] = [
  {
    id: "editorial_luxo",
    title: "Editorial e luxo",
    blurb: "Tipografia elegante, respiro e fotos grandes.",
    estilo: "Acolhedor Local",
  },
  {
    id: "tech_conversao",
    title: "Tech e alta conversão",
    blurb: "Cards sutis, ritmo rápido e foco no clique.",
    estilo: "Moderno Escuro",
  },
  {
    id: "impacto_local",
    title: "Impacto local e comercial",
    blurb: "Topo forte com telefone, endereço e prova social.",
    estilo: "Limpo Corporativo",
  },
];

/** Readable ink color on a solid brand fill (WCAG-minded heuristics). */
export function inkOnBackground(hex: string): string {
  const raw = String(hex || "").replace("#", "").trim();
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return "#FFFFFF";
  const r = Number.parseInt(full.slice(0, 2), 16) / 255;
  const g = Number.parseInt(full.slice(2, 4), 16) / 255;
  const b = Number.parseInt(full.slice(4, 6), 16) / 255;
  const lin = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const L = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  // Light fills (gold/yellow) → near-black; dark/saturated (red) → white.
  return L > 0.45 ? "#111827" : "#FFFFFF";
}

/** Top scientific conversion palettes (wizard + Edit Studio). */
export const PALETAS_ALTA_CONVERSAO: {
  id: Exclude<PaletaPreset, "custom">;
  title: string;
  primary: string;
  secondary: string;
  /** Text/icon color on primary fill */
  onPrimary: string;
  /** Text/icon color on secondary fill */
  onSecondary: string;
  psychology: string;
  badge?: string;
}[] = [
  {
    id: "vermelho_apetite",
    title: "Vermelho & Amarelo Apetite",
    primary: "#EA1D2C",
    secondary: "#F59E0B",
    onPrimary: "#FFFFFF",
    onSecondary: "#111827",
    psychology:
      "Combinação clássica do fast-food: o vermelho desperta o apetite e a urgência, enquanto o amarelo estimula a energia e a compra rápida.",
    badge: "Mais Vendido",
  },
  {
    id: "laranja_energia",
    title: "Laranja Urgência",
    primary: "#FF6A00",
    secondary: "#1F2937",
    onPrimary: "#FFFFFF",
    onSecondary: "#FFFFFF",
    psychology:
      "Laranja acelera a decisão; combina com delivery rápido e promoções.",
  },
  {
    id: "preto_gourmet",
    title: "Preto Gourmet",
    primary: "#111827",
    secondary: "#D4A017",
    onPrimary: "#FFFFFF",
    onSecondary: "#111827",
    psychology:
      "Preto e dourado sugerem premium, exclusividade e ticket médio maior.",
  },
  {
    id: "azul_confianca",
    title: "Azul Confiança",
    primary: "#2563EB",
    secondary: "#0F172A",
    onPrimary: "#FFFFFF",
    onSecondary: "#FFFFFF",
    psychology:
      "Azul transmite segurança e profissionalismo — forte em serviços e assinaturas.",
  },
];

/** Alias used across the app — conversion set first. */
export const PALETAS = PALETAS_ALTA_CONVERSAO;

const LEGACY_PALETAS: {
  id: Exclude<PaletaPreset, "custom">;
  primary: string;
  secondary: string;
}[] = [
  { id: "azul_executivo", primary: "#1d4ed8", secondary: "#0f172a" },
  { id: "verde_esmeralda", primary: "#059669", secondary: "#134e4a" },
  { id: "dourado_preto", primary: "#d4a017", secondary: "#111111" },
  { id: "terracota", primary: "#c2410c", secondary: "#7c2d12" },
  { id: "vermelho_energia", primary: "#dc2626", secondary: "#7f1d1d" },
];

export const MODULOS: {
  id: ModuloSite;
  title: string;
  blurb: string;
}[] = [
  {
    id: "calculadora",
    title: "Calculadora / Simulador de orçamento",
    blurb: "Estimativa rápida que abre o WhatsApp.",
  },
  {
    id: "como_funciona",
    title: "Como Funciona em 3 passos",
    blurb: "Jornada clara até a conversão.",
  },
  {
    id: "planos",
    title: "Tabela de Planos / Pacotes",
    blurb: "Preços e pacotes comparáveis.",
  },
  {
    id: "localizacao",
    title: "Localização, horário e mapa",
    blurb: "Endereço visual + horário de funcionamento.",
  },
  {
    id: "urgencia",
    title: "Barra de Urgência / Oferta",
    blurb: "Faixa no topo com oferta especial.",
  },
];

export function isObjetivo(v: unknown): v is ObjetivoSite {
  return OBJETIVOS.some((o) => o.id === v);
}

export function isArquitetura(v: unknown): v is ArquiteturaSite {
  return ARQUITETURAS.some((a) => a.id === v);
}

export function isPaletaPreset(v: unknown): v is PaletaPreset {
  if (v === "custom") return true;
  if (PALETAS_ALTA_CONVERSAO.some((p) => p.id === v)) return true;
  return LEGACY_PALETAS.some((p) => p.id === v);
}

export function isModulo(v: unknown): v is ModuloSite {
  return MODULOS.some((m) => m.id === v);
}

export function parseModulos(raw: unknown): ModuloSite[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isModulo);
}

export function paletteFromPreset(
  preset: PaletaPreset,
  customPrimary?: string,
  customSecondary?: string,
): {
  primary: string;
  secondary: string;
  onPrimary: string;
  onSecondary: string;
} {
  if (preset === "custom" && customPrimary) {
    const secondary = customSecondary || "#0f172a";
    return {
      primary: customPrimary,
      secondary,
      onPrimary: inkOnBackground(customPrimary),
      onSecondary: inkOnBackground(secondary),
    };
  }
  const foundConv = PALETAS_ALTA_CONVERSAO.find((p) => p.id === preset);
  if (foundConv) {
    return {
      primary: foundConv.primary,
      secondary: foundConv.secondary,
      onPrimary: foundConv.onPrimary,
      onSecondary: foundConv.onSecondary,
    };
  }
  const legacy = LEGACY_PALETAS.find((p) => p.id === preset);
  if (legacy) {
    return {
      primary: legacy.primary,
      secondary: legacy.secondary,
      onPrimary: inkOnBackground(legacy.primary),
      onSecondary: inkOnBackground(legacy.secondary),
    };
  }
  const fallback = PALETAS_ALTA_CONVERSAO[0];
  return {
    primary: fallback.primary,
    secondary: fallback.secondary,
    onPrimary: fallback.onPrimary,
    onSecondary: fallback.onSecondary,
  };
}

export function estiloFromArquitetura(arch: ArquiteturaSite): EstiloSite {
  return (
    ARQUITETURAS.find((a) => a.id === arch)?.estilo || "Limpo Corporativo"
  );
}

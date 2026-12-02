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

export type PaletaPreset =
  | "azul_executivo"
  | "verde_esmeralda"
  | "dourado_preto"
  | "terracota"
  | "vermelho_energia"
  | "custom";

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
    title: "Gerar Orçamentos no WhatsApp",
    blurb: "CTAs e serviços pensados para pedir preço rápido.",
  },
  {
    id: "agendamento",
    title: "Agendamento de Horários / Consultas",
    blurb: "Widget de horários que leva direto ao WhatsApp.",
  },
  {
    id: "catalogo",
    title: "Catálogo de Produtos / Cardápio",
    blurb: "Preços, tags e botões de pedido.",
  },
  {
    id: "portfolio",
    title: "Portfólio e Autoridade",
    blurb: "Galeria full, números de experiência e antes/depois.",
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
    title: "Editorial & Luxo",
    blurb: "Serif, respiro, fotos grandes.",
    estilo: "Acolhedor Local",
  },
  {
    id: "tech_conversao",
    title: "Tech & Alta Conversão",
    blurb: "Stripe/Linear: cards sutis, gradientes, velocidade.",
    estilo: "Moderno Escuro",
  },
  {
    id: "impacto_local",
    title: "Impacto Local & Comercial",
    blurb: "Header forte, telefone/endereço e prova social no topo.",
    estilo: "Limpo Corporativo",
  },
];

export const PALETAS: {
  id: Exclude<PaletaPreset, "custom">;
  title: string;
  primary: string;
  secondary: string;
}[] = [
  {
    id: "azul_executivo",
    title: "Azul Executivo",
    primary: "#1d4ed8",
    secondary: "#0f172a",
  },
  {
    id: "verde_esmeralda",
    title: "Verde Esmeralda",
    primary: "#059669",
    secondary: "#134e4a",
  },
  {
    id: "dourado_preto",
    title: "Dourado & Preto",
    primary: "#d4a017",
    secondary: "#111111",
  },
  {
    id: "terracota",
    title: "Terracota Acolhedor",
    primary: "#c2410c",
    secondary: "#7c2d12",
  },
  {
    id: "vermelho_energia",
    title: "Vermelho Energia",
    primary: "#dc2626",
    secondary: "#7f1d1d",
  },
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
  return (
    v === "custom" || PALETAS.some((p) => p.id === v)
  );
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
): { primary: string; secondary: string } {
  if (preset === "custom" && customPrimary) {
    return { primary: customPrimary, secondary: "#0f172a" };
  }
  const found = PALETAS.find((p) => p.id === preset) || PALETAS[0];
  return { primary: found.primary, secondary: found.secondary };
}

export function estiloFromArquitetura(arch: ArquiteturaSite): EstiloSite {
  return (
    ARQUITETURAS.find((a) => a.id === arch)?.estilo || "Limpo Corporativo"
  );
}

import type { TemplateLoja } from "./commerce";
import type { ArquiteturaSite } from "./personalization";

/** Unified visual style for Site and Loja (required wizard pick). */
export type EstiloVisual =
  | "moderno_clean"
  | "delivery_comercial"
  | "gourmet_dark";

export const ESTILOS_VISUAIS: {
  id: EstiloVisual;
  title: string;
  blurb: string;
  badge: string;
}[] = [
  {
    id: "moderno_clean",
    title: "Moderno & Clean",
    blurb: "Visual limpo, produto em destaque e tipografia clara.",
    badge: "Clean",
  },
  {
    id: "delivery_comercial",
    title: "Delivery rápido / comercial",
    blurb: "Botões fortes, categorias e ritmo de pedido rápido.",
    badge: "Delivery",
  },
  {
    id: "gourmet_dark",
    title: "Gourmet & Dark",
    blurb: "Clima premium escuro, com contraste elegante.",
    badge: "Dark",
  },
];

export function isEstiloVisual(v: unknown): v is EstiloVisual {
  return ESTILOS_VISUAIS.some((e) => e.id === v);
}

export function parseEstiloVisual(raw: unknown): EstiloVisual {
  return isEstiloVisual(raw) ? raw : "delivery_comercial";
}

export function estiloToTemplateLoja(estilo: EstiloVisual): TemplateLoja {
  if (estilo === "moderno_clean") return "vitrine_moderna";
  if (estilo === "gourmet_dark") return "cardapio_gourmet";
  return "delivery_rapido";
}

export function estiloToArquitetura(estilo: EstiloVisual): ArquiteturaSite {
  if (estilo === "moderno_clean") return "tech_conversao";
  if (estilo === "gourmet_dark") return "editorial_luxo";
  return "impacto_local";
}

export function templateToEstiloVisual(template: TemplateLoja): EstiloVisual {
  if (template === "vitrine_moderna") return "moderno_clean";
  if (template === "cardapio_gourmet") return "gourmet_dark";
  return "delivery_comercial";
}

/** Delivery-oriented category presets for the organizer */
export const CATEGORIA_PRESETS = [
  "Lanches",
  "Porções",
  "Sucos",
  "Bebidas",
  "Combos",
  "Sobremesas",
] as const;

export function parseCategoriasOrdem(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const name = String(item || "").trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out.slice(0, 24);
}

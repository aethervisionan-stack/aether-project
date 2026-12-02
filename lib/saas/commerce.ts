/** Exclusive product path: institutional site vs delivery storefront */
export type ModoPrincipal = "site" | "loja";

export const MODOS_PRINCIPAIS: {
  id: ModoPrincipal;
  title: string;
  blurb: string;
}[] = [
  {
    id: "site",
    title: "Site Profissional",
    blurb: "Institucional e serviços — autoridade, WhatsApp e presença no Google.",
  },
  {
    id: "loja",
    title: "Loja Virtual / Delivery Completo",
    blurb: "Cardápio, carrinho, Pix e ticket de produção — experiência tipo iFood/Shopify.",
  },
];

export function isModoPrincipal(v: unknown): v is ModoPrincipal {
  return v === "site" || v === "loja";
}

export function parseModoPrincipal(raw: unknown): ModoPrincipal {
  if (isModoPrincipal(raw)) return raw;
  // Legacy: tipoSite completo → loja
  if (raw === "completo" || raw === "vitrine") {
    return raw === "completo" ? "loja" : "site";
  }
  return "site";
}

/** @deprecated prefer modoPrincipal; kept for cart UX flags */
export type TipoSite = "vitrine" | "completo";

export const TIPOS_SITE: {
  id: TipoSite;
  title: string;
  blurb: string;
}[] = [
  {
    id: "vitrine",
    title: "Vitrine",
    blurb: "Catálogo + WhatsApp.",
  },
  {
    id: "completo",
    title: "Completo Automatizado",
    blurb: "Carrinho, Pix e produção.",
  },
];

export function isTipoSite(v: unknown): v is TipoSite {
  return v === "vitrine" || v === "completo";
}

export function parseTipoSite(raw: unknown): TipoSite {
  return isTipoSite(raw) ? raw : "vitrine";
}

export function tipoSiteFromModo(modo: ModoPrincipal): TipoSite {
  return modo === "loja" ? "completo" : "vitrine";
}

export type RecursoVenda =
  | "loja"
  | "agendamento_online"
  | "calculadora_instantanea"
  | "galeria_faq";

export type CatalogoProduto = {
  id: string;
  nome: string;
  descricao: string;
  /** BRL numeric price */
  preco: number;
  categoria: string;
  destaque: boolean;
  /** Optional product photo (storage URL or data URL) */
  imagemUrl?: string;
};

export const RECURSOS_VENDAS: {
  id: RecursoVenda;
  title: string;
  blurb: string;
}[] = [
  {
    id: "loja",
    title: "Loja Virtual / Cardápio Digital com Carrinho e Checkout",
    blurb: "Catálogo, carrinho, entrega/retirada e Pix ou WhatsApp.",
  },
  {
    id: "agendamento_online",
    title: "Sistema de Agendamento Online",
    blurb: "Calendário interativo → serviço, dia e horário no WhatsApp.",
  },
  {
    id: "calculadora_instantanea",
    title: "Calculadora de Orçamento Instantâneo",
    blurb: "Simulador rápido que abre orçamento no WhatsApp.",
  },
  {
    id: "galeria_faq",
    title: "Galeria, Depoimentos e FAQ Inteligente",
    blurb: "Prova social e perguntas frequentes geradas pela IA.",
  },
];

export function isRecursoVenda(v: unknown): v is RecursoVenda {
  return RECURSOS_VENDAS.some((r) => r.id === v);
}

export function parseRecursos(raw: unknown): RecursoVenda[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecursoVenda);
}

export function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function parsePriceInput(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.round(raw * 100) / 100);
  }
  if (typeof raw === "string") {
    const cleaned = raw
      .replace(/R\$\s?/gi, "")
      .replace(/\./g, "")
      .replace(",", ".")
      .replace(/[^\d.]/g, "")
      .trim();
    const n = Number.parseFloat(cleaned);
    if (Number.isFinite(n)) return Math.max(0, Math.round(n * 100) / 100);
  }
  return 0;
}

export function slugId(prefix: string, nome: string, index: number): string {
  const base = nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28);
  return `${prefix}-${base || "item"}-${index + 1}`;
}

export function normalizeCatalogo(
  raw: unknown,
  fallbacks?: { nomeEmpresa?: string },
): CatalogoProduto[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    const brand = fallbacks?.nomeEmpresa || "da casa";
    return [
      {
        id: "ai-1",
        nome: `Mais pedido ${brand}`,
        descricao: "Favorito dos clientes — ideal para começar.",
        preco: 49.9,
        categoria: "Mais Pedidos",
        destaque: true,
      },
      {
        id: "ai-2",
        nome: "Serviço principal",
        descricao: "Atendimento completo com qualidade consistente.",
        preco: 99,
        categoria: "Serviços Principais",
        destaque: true,
      },
      {
        id: "ai-3",
        nome: "Combo inteligente",
        descricao: "Melhor custo-benefício do cardápio.",
        preco: 79.9,
        categoria: "Combos",
        destaque: false,
      },
      {
        id: "ai-4",
        nome: "Extra popular",
        descricao: "Complemento que eleva a experiência.",
        preco: 29.9,
        categoria: "Mais Pedidos",
        destaque: false,
      },
      {
        id: "ai-5",
        nome: "Pacote completo",
        descricao: "Solução premium para quem quer o resultado total.",
        preco: 189,
        categoria: "Serviços Principais",
        destaque: true,
      },
      {
        id: "ai-6",
        nome: "Combo família",
        descricao: "Pensado para grupos e pedidos maiores.",
        preco: 149.9,
        categoria: "Combos",
        destaque: false,
      },
    ];
  }

  return raw.slice(0, 12).map((item, index) => {
    const row = (item || {}) as Record<string, unknown>;
    const nome = String(row.nome || `Item ${index + 1}`);
    const imagemUrl = String(row.imagemUrl || row.imagem || "").trim();
    return {
      id: String(row.id || slugId("item", nome, index)),
      nome,
      descricao: String(row.descricao || ""),
      preco: parsePriceInput(row.preco),
      categoria: String(row.categoria || "Geral"),
      destaque: Boolean(row.destaque),
      ...(imagemUrl ? { imagemUrl } : {}),
    };
  });
}

export type ManualCatalogDraft = {
  nome: string;
  preco: string;
  categoria: string;
  descricao: string;
  /** Local object URL for UI preview only */
  imagemPreviewUrl?: string;
  /** Optional attached File (client-side only; not JSON-serialized) */
  imagemFile?: File | null;
};

export function draftsToCatalog(
  drafts: ManualCatalogDraft[],
): CatalogoProduto[] {
  return drafts
    .filter((d) => d.nome.trim())
    .map((d, i) => ({
      id: slugId("manual", d.nome, i),
      nome: d.nome.trim(),
      descricao: d.descricao.trim(),
      preco: parsePriceInput(d.preco),
      categoria: d.categoria.trim() || "Geral",
      destaque: i < 2,
    }));
}

export function cityToMerchantCity(cidade: string): string {
  const base = cidade
    .split(",")[0]
    ?.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
  return (base || "SAO PAULO").slice(0, 15);
}

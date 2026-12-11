/** Exclusive product path: institutional site vs delivery storefront */
export type ModoPrincipal = "site" | "loja";

export const MODOS_PRINCIPAIS: {
  id: ModoPrincipal;
  title: string;
  blurb: string;
}[] = [
  {
    id: "site",
    title: "Site profissional",
    blurb:
      "Página institucional com serviços, autoridade e contato direto no WhatsApp.",
  },
  {
    id: "loja",
    title: "Loja virtual / delivery",
    blurb:
      "Cardápio digital, carrinho, Pix e aviso no WhatsApp — sem comissão por pedido.",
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

/** Exclusive Loja storefront templates */
export type TemplateLoja =
  | "delivery_rapido"
  | "vitrine_moderna"
  | "cardapio_gourmet";

export const TEMPLATES_LOJA: {
  id: TemplateLoja;
  title: string;
  blurb: string;
  badge: string;
}[] = [
  {
    id: "delivery_rapido",
    title: "Delivery rápido",
    blurb: "Pedidos ágeis, categorias claras e botão de compra em destaque.",
    badge: "Delivery",
  },
  {
    id: "vitrine_moderna",
    title: "Vitrine moderna",
    blurb: "Visual limpo, produto em evidência e checkout leve.",
    badge: "Clean",
  },
  {
    id: "cardapio_gourmet",
    title: "Cardápio gourmet",
    blurb: "Visual escuro e elegante, com cara de restaurante premium.",
    badge: "Dark",
  },
];

export function isTemplateLoja(v: unknown): v is TemplateLoja {
  return TEMPLATES_LOJA.some((t) => t.id === v);
}

export function parseTemplateLoja(raw: unknown): TemplateLoja {
  return isTemplateLoja(raw) ? raw : "delivery_rapido";
}

export type LojaTemplateTheme = {
  shellBg: string;
  headerBg: string;
  headerBorder: string;
  text: string;
  muted: string;
  cardBg: string;
  cardBorder: string;
  accentFallback: string;
  dark: boolean;
  eyebrow: string;
};

/** Neutral delivery layout (Express · estilo iFood). */
export type LayoutTipo = "ifood-express" | "";

export const IFOOD_EXPRESS_COLORS = {
  primary: "#18181B",
  secondary: "#F4F4F5",
  shell: "#F9FAFB",
  surface: "#FFFFFF",
} as const;

export function parseLayoutTipo(raw: unknown): LayoutTipo {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  return v === "ifood-express" ? "ifood-express" : "";
}

export function themeForIfoodExpress(): LojaTemplateTheme {
  return {
    shellBg: IFOOD_EXPRESS_COLORS.shell,
    headerBg: "rgba(255,255,255,0.96)",
    headerBorder: "rgba(24,24,27,0.08)",
    text: IFOOD_EXPRESS_COLORS.primary,
    muted: "#71717A",
    cardBg: IFOOD_EXPRESS_COLORS.surface,
    cardBorder: "rgba(24,24,27,0.08)",
    accentFallback: IFOOD_EXPRESS_COLORS.primary,
    dark: false,
    eyebrow: "Delivery",
  };
}

export function themeForTemplateLoja(id: TemplateLoja): LojaTemplateTheme {
  if (id === "vitrine_moderna") {
    return {
      shellBg: "#fafafa",
      headerBg: "rgba(255,255,255,0.92)",
      headerBorder: "rgba(15,23,42,0.08)",
      text: "#0f172a",
      muted: "#64748b",
      cardBg: "#ffffff",
      cardBorder: "rgba(15,23,42,0.08)",
      accentFallback: "#0f172a",
      dark: false,
      eyebrow: "Loja online",
    };
  }
  if (id === "cardapio_gourmet") {
    return {
      shellBg: "#0a0a0a",
      headerBg: "rgba(18,18,18,0.94)",
      headerBorder: "rgba(255,255,255,0.08)",
      text: "#f5f5f4",
      muted: "#a8a29e",
      cardBg: "#141414",
      cardBorder: "rgba(255,255,255,0.08)",
      accentFallback: "#d4a017",
      dark: true,
      eyebrow: "Cardápio gourmet",
    };
  }
  // delivery_rapido
  return {
    shellBg: "#fff7ed",
    headerBg: "rgba(255,255,255,0.95)",
    headerBorder: "rgba(234,88,12,0.15)",
    text: "#1c1917",
    muted: "#78716c",
    cardBg: "#ffffff",
    cardBorder: "rgba(234,88,12,0.12)",
    accentFallback: "#ea580c",
    dark: false,
    eyebrow: "Delivery rápido",
  };
}

export function themeForStorefront(input: {
  layout_tipo?: string | null;
  templateLoja: TemplateLoja;
}): LojaTemplateTheme {
  if (parseLayoutTipo(input.layout_tipo) === "ifood-express") {
    return themeForIfoodExpress();
  }
  return themeForTemplateLoja(input.templateLoja);
}

export type RecursoVenda =
  | "loja"
  | "agendamento_online"
  | "calculadora_instantanea"
  | "galeria_faq";

export type CatalogAddon = {
  id: string;
  nome: string;
  preco: number;
};

export type ComplementOption = {
  id: string;
  nome: string;
  preco: number;
  pausado?: boolean;
};

export type ComplementGroup = {
  id: string;
  titulo: string;
  obrigatorio: boolean;
  min: number;
  max: number;
  opcoes: ComplementOption[];
};

function normalizeComplementGroups(raw: unknown): ComplementGroup[] {
  if (!Array.isArray(raw)) return [];
  const groups: ComplementGroup[] = [];
  raw.slice(0, 12).forEach((entry, groupIndex) => {
    const row = (entry || {}) as Record<string, unknown>;
    const titulo = String(row.titulo || row.nome || "").trim().slice(0, 60);
    if (!titulo) return;
    const opcoes: ComplementOption[] = [];
    const optionsRaw = Array.isArray(row.opcoes) ? row.opcoes : [];
    optionsRaw.slice(0, 30).forEach((option, optionIndex) => {
      const addon = (option || {}) as Record<string, unknown>;
      const nome = String(addon.nome || "").trim().slice(0, 60);
      if (!nome) return;
      opcoes.push({
        id: String(addon.id || slugId("opt", nome, optionIndex)),
        nome,
        preco: parsePriceInput(addon.preco),
        ...(addon.pausado ? { pausado: true } : {}),
      });
    });
    if (!opcoes.length) return;
    const obrigatorio = Boolean(row.obrigatorio);
    let min = Math.max(0, Math.round(Number(row.min) || 0));
    let max = Math.max(1, Math.round(Number(row.max) || 1));
    if (obrigatorio) min = Math.max(1, min);
    if (max < min) max = min;
    max = Math.min(30, max);
    groups.push({
      id: String(row.id || slugId("grupo", titulo, groupIndex)),
      titulo,
      obrigatorio,
      min,
      max,
      opcoes,
    });
  });
  return groups;
}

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
  /** Alias used by Prévia Rápida / affiliate photo bank */
  photoUrl?: string;
  /** Optional storefront badge override */
  badge?: string;
  /** Optional paid add-ons for the product modal */
  adicionais?: CatalogAddon[];
  /** iFood-style complement groups (required/optional, min/max). */
  complementos_grupos?: ComplementGroup[];
  /** Strikethrough “De R$ X” promotional compare-at price */
  precoDe?: number;
  /** Service duration in minutes (agenda niches) */
  duracaoMin?: number;
  /** Soft-hide item without deleting */
  pausado?: boolean;
};

export const RECURSOS_VENDAS: {
  id: RecursoVenda;
  title: string;
  blurb: string;
}[] = [
  {
    id: "loja",
    title: "Loja Virtual / Cardápio Digital com Carrinho e Finalizar Pedido",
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
  const n =
    typeof value === "number" && Number.isFinite(value)
      ? value
      : Number.parseFloat(String(value ?? "").replace(",", "."));
  const safe = Number.isFinite(n) ? n : 0;
  return safe.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parsePriceInput(raw: unknown): number {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.round(raw * 100) / 100);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return 0;
    // "12,50" / "R$ 12,50" / "1.234,56" (pt-BR) vs "12.50" (US-ish)
    const hasComma = trimmed.includes(",");
    const cleaned = hasComma
      ? trimmed
          .replace(/R\$\s?/gi, "")
          .replace(/\./g, "")
          .replace(",", ".")
          .replace(/[^\d.]/g, "")
      : trimmed
          .replace(/R\$\s?/gi, "")
          .replace(/[^\d.]/g, "");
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
  fallbacks?: { nomeEmpresa?: string; max?: number },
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

  return raw.slice(0, Math.max(1, fallbacks?.max ?? 80)).map((item, index) => {
    const row = (item || {}) as Record<string, unknown>;
    const nome = String(row.nome || `Item ${index + 1}`);
    const photoUrl = String(
      row.photoUrl || row.imagemUrl || row.imagem || "",
    ).trim();
    const badge = String(row.badge || "").trim();
    const adicionaisRaw = Array.isArray(row.adicionais) ? row.adicionais : [];
    const adicionais: CatalogAddon[] = adicionaisRaw
      .map((a, i) => {
        const addon = (a || {}) as Record<string, unknown>;
        const addonNome = String(addon.nome || "").trim();
        if (!addonNome) return null;
        return {
          id: String(addon.id || slugId("addon", addonNome, i)),
          nome: addonNome,
          preco: parsePriceInput(addon.preco),
        };
      })
      .filter(Boolean) as CatalogAddon[];
    const complementos = normalizeComplementGroups(
      row.complementos_grupos ?? row.complementosGrupos,
    );
    const precoDeRaw = parsePriceInput(row.precoDe ?? row.preco_de);
    const duracaoMin = Number(row.duracaoMin ?? row.duracao_min ?? 0);
    return {
      id: String(row.id || slugId("item", nome, index)),
      nome,
      descricao: String(row.descricao || ""),
      preco: parsePriceInput(row.preco),
      categoria: String(row.categoria || "Geral"),
      destaque: Boolean(row.destaque),
      ...(photoUrl ? { imagemUrl: photoUrl, photoUrl } : {}),
      ...(badge ? { badge } : {}),
      ...(adicionais.length ? { adicionais } : {}),
      ...(complementos.length ? { complementos_grupos: complementos } : {}),
      ...(precoDeRaw > 0 ? { precoDe: precoDeRaw } : {}),
      ...(Number.isFinite(duracaoMin) && duracaoMin > 0
        ? { duracaoMin: Math.round(duracaoMin) }
        : {}),
      ...(row.pausado ? { pausado: true } : {}),
    };
  });
}

export type ManualCatalogDraft = {
  nome: string;
  preco: string;
  categoria: string;
  descricao: string;
  /** Soft-hide / sold-out today */
  pausado?: boolean;
  /** Local object URL for UI preview only */
  imagemPreviewUrl?: string;
  /** Optional attached File (client-side only; not JSON-serialized) */
  imagemFile?: File | null;
  complementos_grupos?: ComplementGroup[];
};

export function draftsToCatalog(
  drafts: ManualCatalogDraft[],
): CatalogoProduto[] {
  return drafts
    .filter((d) => String(d?.nome || "").trim())
    .map((d, i) => {
      const nome = String(d.nome || "").trim();
      return {
        id: slugId("manual", nome, i),
        nome,
        descricao: String(d.descricao || "").trim(),
        preco: parsePriceInput(d.preco),
        categoria: String(d.categoria || "").trim() || "Geral",
        destaque: i < 2,
        ...(d.pausado ? { pausado: true } : {}),
        ...(d.complementos_grupos?.length
          ? { complementos_grupos: d.complementos_grupos }
          : {}),
      };
    });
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

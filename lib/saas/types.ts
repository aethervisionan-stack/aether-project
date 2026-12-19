import {
  normalizeCatalogo,
  parseLayoutTipo,
  parseModoPrincipal,
  parseRecursos,
  parseTemplateLoja,
  tipoSiteFromModo,
  type CatalogoProduto,
  type LayoutTipo,
  type ModoPrincipal,
  type RecursoVenda,
  type TemplateLoja,
  type TipoSite,
} from "./commerce";
import {
  parseCategoriasOrdem,
  parseEstiloVisual,
  estiloToArquitetura,
  estiloToTemplateLoja,
  type EstiloVisual,
} from "./estilo-visual";
import {
  parseNeighborhoodFees,
  parseStoreCoupons,
} from "./delivery-ops";

function parseDriverSessions(raw: unknown): ConteudoSite["entregador_sessoes"] {
  if (!Array.isArray(raw)) return [];
  const rows: ConteudoSite["entregador_sessoes"] = [];
  const now = Date.now();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const token = String(row.token || "").trim().slice(0, 160);
    const exp = String(row.exp || "").trim();
    const expMs = Date.parse(exp);
    if (!token || !Number.isFinite(expMs) || expMs <= now) continue;
    rows.push({
      token,
      exp,
      kind: row.kind === "parceiro" ? "parceiro" : "loja",
      driverId: String(row.driverId || "").trim().slice(0, 80),
    });
    if (rows.length >= 40) break;
  }
  return rows;
}

function parsePartnerDrivers(raw: unknown): ConteudoSite["entregadores_parceiros"] {
  if (!Array.isArray(raw)) return [];
  const rows: ConteudoSite["entregadores_parceiros"] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = String(row.id || "").trim();
    const nome = String(row.nome || "").trim();
    const whatsapp = String(row.whatsapp || "").replace(/\D+/g, "");
    const pin = String(row.pin || "").replace(/\D+/g, "").slice(0, 6);
    if (!id || !nome || whatsapp.length < 10 || pin.length < 4) continue;
    const statusRaw = String(row.status || "pendente");
    const status =
      statusRaw === "aprovado" || statusRaw === "pausado" ? statusRaw : "pendente";
    rows.push({
      id,
      nome: nome.slice(0, 80),
      whatsapp: whatsapp.slice(0, 15),
      pin,
      pix: String(row.pix || "").trim().slice(0, 80),
      status,
      online: row.online === true,
      session_token: String(row.session_token || "").trim().slice(0, 160),
      session_exp: String(row.session_exp || "").trim().slice(0, 40),
      createdAt: String(row.createdAt || ""),
      acerto_pago_em: String(row.acerto_pago_em || "").trim().slice(0, 40),
    });
    if (rows.length >= 40) break;
  }
  return rows;
}
import {
  isArquitetura,
  isObjetivo,
  isPaletaPreset,
  parseModulos,
  paletteFromPreset,
  type ArquiteturaSite,
  type ModuloSite,
  type ObjetivoSite,
  type PaletaPreset,
} from "./personalization";

export type {
  CatalogoProduto,
  LayoutTipo,
  ModoPrincipal,
  RecursoVenda,
  TemplateLoja,
  TipoSite,
} from "./commerce";
export type { EstiloVisual } from "./estilo-visual";

export type EstiloSite =
  | "Moderno Escuro"
  | "Limpo Corporativo"
  | "Acolhedor Local";

export type ServicoItem = {
  titulo: string;
  descricao: string;
};

export type DepoimentoItem = {
  nome: string;
  cargo: string;
  texto: string;
};

export type FaqItem = {
  pergunta: string;
  resposta: string;
};

export type PassoItem = {
  titulo: string;
  descricao: string;
};

export type PlanoItem = {
  nome: string;
  preco: string;
  itens: string[];
  destaque?: boolean;
};

/** @deprecated legacy string-price catalog; prefer CatalogoProduto */
export type CatalogoItem = {
  nome: string;
  preco: string;
  tag?: string;
  descricao?: string;
};

export type NumeroAutoridade = {
  label: string;
  valor: string;
};

export type CalculadoraConfig = {
  titulo: string;
  opcoes: { label: string; valorBase: string }[];
};

export type ConteudoSite = {
  headline: string;
  subheadline: string;
  sobreNos: string;
  servicos: ServicoItem[];
  diferenciais: string[];
  ctaTexto: string;
  depoimentos: DepoimentoItem[];
  faq: FaqItem[];
  corPrimaria: string;
  corSecundaria: string;
  /** Soft page / hero wash (often derived from logo) */
  corFundo: string;
  /** Anti-generic personalization (persisted in conteudo_json only) */
  objetivo: ObjetivoSite;
  arquitetura: ArquiteturaSite;
  paletaPreset: PaletaPreset;
  modulos: ModuloSite[];
  comoFunciona: PassoItem[];
  planos: PlanoItem[];
  /** Transactional catalog (numeric BRL prices) */
  catalogo: CatalogoProduto[];
  numerosAutoridade: NumeroAutoridade[];
  urgenciaTexto: string;
  calculadora: CalculadoraConfig;
  horarioFuncionamento: string;
  enderecoSugestao: string;
  /** Brazilian Pix key for instant checkout EMV */
  chavePix: string;
  /** Pix key type: cpf | cnpj | email | telefone | aleatoria */
  pixTipo: string;
  /** Merchant / account holder name for Pix EMV tag 59 */
  pixTitularNome: string;
  /** Merchant city for Pix EMV tag 60 */
  pixCidade: string;
  /** Stripe Connect Express account id (Destination Charges) */
  stripe_account_id: string;
  /**
   * True when the connected Express account can accept charges
   * (charges_enabled from Stripe account.updated / status poll).
   */
  stripe_connect_enabled: boolean;
  /**
   * @deprecated Legacy Asaas wallet — replaced by stripe_account_id.
   * Kept for reading old conteudo_json only; new writes clear it.
   */
  asaas_wallet_id: string;
  /** Lojista KYC for Stripe Connect onboarding */
  lojista_cpf_cnpj: string;
  lojista_razao_social: string;
  lojista_email: string;
  /** Sales/platform modules */
  recursosVendas: RecursoVenda[];
  /** Exclusive path: institutional site vs delivery store */
  modoPrincipal: ModoPrincipal;
  /** Loja storefront template (ignored for Site mode) */
  templateLoja: TemplateLoja;
  /** Unified visual style pick (Site + Loja) */
  estiloVisual: EstiloVisual;
  /** Express / preset storefront layout (e.g. ifood-express) */
  layout_tipo: LayoutTipo;
  /** Owner-ordered active catalog categories */
  categoriasOrdem: string[];
  /** Prefer colors extracted from logo */
  useLogoPalette: boolean;
  /** Derived cart flag (loja → completo) */
  tipoSite: TipoSite;
  /** Optional payment gateway token (Completo) */
  tokenGateway: string;
  /** Optional WhatsApp Business API token (Completo) */
  tokenWhatsappApi: string;
  /** Meta (Facebook) Pixel ID — optional storefront tracking */
  metaPixelId: string;
  /** Google Analytics 4 Measurement ID (G-…) — optional storefront tracking */
  ga4MeasurementId: string;
  /** Domain activation lifecycle after payment */
  dominio_status: "pendente" | "registrando" | "ativo" | "erro";
  /** Free platform subdomain vs paid exclusive .com.br */
  tipo_dominio: "subdominio_gratis" | "dominio_proprio";
  /** Custom affiliate pricing: free subdomain vs paid .com.br */
  domain_type: "free" | "paid";
  /** One-time setup / implantação fee in reais (free ≥0, paid ≥50) */
  setup_fee: number;
  /** Locked mensalidade in reais (always 70) */
  custom_monthly_price: number;
  /** Day-0 charge = setup_fee only (R$70 starts after 30-day trial) */
  first_month_price: number;
  /** Affiliate keeps this of the setup fee (reais) */
  affiliate_setup_profit: number;
  /** 6-digit client area access code (set on payment) */
  codigo_acesso: string;
  /** Next recurring charge date (YYYY-MM-DD) */
  assinatura_proxima_cobranca: string;
  /** Subscription status for Minha Assinatura card */
  assinatura_status: "ativa" | "cancelada" | "pendente";
  /** Supabase Auth owner linkage */
  owner_id: string;
  owner_email: string;
  owner_phone: string;
  /** Affiliate referral code active at site creation / checkout */
  afiliado_ref: string;
  /** Commission amount in centavos (R$ 150 = 15000 when affiliate path) */
  comissao_afiliado_centavos: number;
  /** Commission lifecycle for partner Pix payout */
  comissao_status:
    | "pendente"
    | "em_liberacao"
    | "liberado"
    | "solicitado"
    | "pago";
  /** ISO time when the setup commission may enter the withdrawable balance. */
  comissao_disponivel_em: string;
  /** Gross setup commission before the 10% bank processing fee. */
  comissao_bruta_centavos: number;
  /** 10% bank processing fee withheld from the setup commission. */
  comissao_taxa_stripe_centavos: number;
  /** Idempotency: R$15 network referral bonus already credited to indicator */
  bonus_indicacao_creditado: boolean;
  /** Quick affiliate preview metadata (conteudo_json) */
  is_previa: boolean;
  previa_slug: string;
  afiliado_id: string;
  nicho: string;
  /** Curated Unsplash hero for Prévia Rápida */
  hero_photo_url: string;
  /** Optional mp4/webm/gif hero loop (Test Drive paste or upload URL) */
  hero_video_url: string;
  /** Live studio page background theme id (classic_light, night, niche photos, animated) */
  background_theme: string;
  /** Optional custom / curated page background image or video URL */
  background_url: string;
  /** video = official niche loop is the page background */
  background_type: "" | "video" | "photo" | "animated";
  /** Official niche MP4. Played when background_type is video. */
  background_video_url: string;
  /** 4K still shown behind the video and on cards. */
  poster_url: string;
  /** Same still as hero_photo_url — column/JSON alias the storefront reads first. */
  banner_url: string;
  /** Same still as banner_url. */
  cover_url: string;
  /** Same still as poster_url. */
  background_poster_url: string;
  /** Explicit media block inside conteudo_json so a reload cannot drop the 4K assets. */
  config: {
    banner_url: string;
    cover_url: string;
    background_video_url: string;
    background_poster_url: string;
    background_type: "" | "video" | "photo" | "animated";
  };
  /** Minimum order value in BRL (0 = no minimum) */
  pedido_minimo: number;
  /** Instagram handle or URL (live studio) */
  instagram: string;
  /** Storefront open/closed toggle */
  loja_aberta: boolean;
  /** Intervals while Loja Aberta stayed on. fechouEm null means it is still open. */
  loja_aberta_sessoes: { abriuEm: string; fechouEm: string | null }[];
  /** Operational day starts at this hour in America/Sao_Paulo. 0 = midnight. */
  daily_rollover_hour: number;
  /** Human ETA text (e.g. 25–40 min) */
  eta_texto: string;
  /** Fixed delivery fee in BRL */
  taxa_entrega: number;
  /** Free-delivery threshold in BRL (0 = unset) */
  frete_gratis_min: number;
  /** Neighborhood delivery fees in BRL, stored in conteudo_json. */
  delivery_neighborhoods: { bairro: string; taxa: number }[];
  /** Fee in BRL for neighborhoods that are not in the table. */
  delivery_default_fee: number;
  /** Promo coupons validated at storefront checkout. */
  store_coupons: {
    code: string;
    kind: "percent" | "fixed";
    value: number;
    active: boolean;
  }[];
  /** Fixed rider WhatsApp for 1-click dispatch. */
  motoboy_whatsapp: string;
  /** 4-digit PIN for the public driver portal. */
  entregador_pin: string;
  /** Secret token that opens the driver portal without typing the PIN. */
  entregador_token: string;
  /** Partner riders who asked to join this store. */
  entregadores_parceiros: {
    id: string;
    nome: string;
    whatsapp: string;
    pin: string;
    pix: string;
    status: "pendente" | "aprovado" | "pausado";
      online: boolean;
      session_token: string;
      session_exp: string;
      createdAt: string;
      acerto_pago_em: string;
    }[];
    /** Driver portal sessions issued after PIN, token, or partner login. */
    entregador_sessoes: {
      token: string;
      exp: string;
      kind: "loja" | "parceiro";
      driverId: string;
    }[];
    /** Fallback quando a tabela loja_pedidos ainda não existe no Supabase. */
    loja_pedidos_arquivo: {
      id: string;
      payload: Record<string, unknown>;
      updated_at: string;
    }[];
  /** Send paid delivery orders straight to linked riders. */
  roteamento_automatico: boolean;
  /** all_online = every approved online rider; principal = one main rider. */
  roteamento_modo: "todos_online" | "principal";
  motoboy_principal_id: string;
  /** Accept orders via WhatsApp */
  pedido_whatsapp: boolean;
  /** Accept online Pix/card checkout */
  pagamento_online: boolean;
  /**
   * Storefront + studio card text sharpness.
   * nitido = high-contrast ink (default); medio = balanced; suave = softer muted.
   */
  texto_nitidez: "nitido" | "medio" | "suave";
  /** Hands-on studio typeface: moderna | editorial | impacto */
  fonte_titulo: "moderna" | "editorial" | "impacto";
  /** Uber Direct — mirrored from sites columns for storefront/painel */
  uber_direct_enabled: boolean;
  uber_direct_mode: "demo" | "production";
  uber_customer_id: string;
  uber_client_id: string;
  /** Masked or empty on frontend; never return full secret after save */
  uber_client_secret: string;
  uber_pickup_address: string;
  uber_pickup_phone: string;
  uber_pickup_name: string;
  /** Customer freight rule for Uber Direct pass-through */
  uber_fee_mode:
    | "customer_pays_exact"
    | "customer_pays_with_margin"
    | "free_shipping_above";
  /** Extra margin: BRL (fixed) or percent points */
  uber_fee_margin: number;
  uber_fee_margin_type: "fixed" | "percent";
  /** Min products BRL for free_shipping_above (0 = unset) */
  uber_free_shipping_min_order: number;
  /** Entrega Inteligente Flexível */
  delivery_mode: "uber_auto" | "own_delivery" | "both" | "";
  own_delivery_fee_type: "fixed" | "by_neighborhood" | "free";
  /** Own delivery fixed fee in cents */
  own_delivery_fixed_fee: number;
  own_delivery_estimated_minutes: number;
  /** Independent launch toggles */
  own_delivery_enabled: boolean;
  pickup_enabled: boolean;
  /** Free own-delivery threshold in cents (e.g. 6000 = R$60) */
  own_delivery_free_threshold: number;
  own_delivery_eta_min: number;
  own_delivery_eta_max: number;
  lalamove_enabled: boolean;
  /** Masked or empty on frontend */
  lalamove_api_key: string;
  lalamove_api_secret: string;
  lalamove_market: string;
  /** True when credentials exist (never expose secret) */
  lalamove_configured: boolean;
};

export type SiteRecord = {
  id: string;
  nome_empresa: string;
  dominio: string;
  /** Free subdomain label for https://{slug}.mynewstore.com.br */
  slug?: string | null;
  whatsapp: string;
  cidade: string;
  estilo: EstiloSite;
  conteudo_json: ConteudoSite;
  imagens_urls: string[];
  status_pagamento: "pendente" | "ativo" | string;
  /** Optional top-level columns when present in Supabase */
  owner_id?: string | null;
  owner_email?: string | null;
  owner_phone?: string | null;
  uber_direct_enabled?: boolean | null;
  uber_direct_mode?: "demo" | "production" | null;
  uber_customer_id?: string | null;
  uber_client_id?: string | null;
  uber_client_secret?: string | null;
  uber_pickup_address?: string | null;
  uber_pickup_phone?: string | null;
  uber_pickup_name?: string | null;
  uber_fee_mode?:
    | "customer_pays_exact"
    | "customer_pays_with_margin"
    | "free_shipping_above"
    | null;
  uber_fee_margin?: number | null;
  uber_fee_margin_type?: "fixed" | "percent" | null;
  uber_free_shipping_min_order?: number | null;
  delivery_mode?: "uber_auto" | "own_delivery" | "both" | null;
  own_delivery_fee_type?: "fixed" | "by_neighborhood" | "free" | null;
  own_delivery_fixed_fee?: number | null;
  own_delivery_estimated_minutes?: number | null;
  banner_url?: string | null;
  cover_url?: string | null;
  background_video_url?: string | null;
  background_poster_url?: string | null;
  background_type?: string | null;
  own_delivery_enabled?: boolean | null;
  pickup_enabled?: boolean | null;
  own_delivery_free_threshold?: number | null;
  own_delivery_eta_min?: number | null;
  own_delivery_eta_max?: number | null;
  lalamove_enabled?: boolean | null;
  lalamove_api_key?: string | null;
  lalamove_api_secret?: string | null;
  lalamove_market?: string | null;
  /** Top-level Pix columns (see 20260407_sites_pix_direto) */
  pix_tipo?: string | null;
  pix_chave?: string | null;
  pix_titular_nome?: string | null;
  pix_cidade?: string | null;
  /** Top-level marketing columns (see 20260411_sites_marketing_pixels) */
  meta_pixel_id?: string | null;
  ga4_measurement_id?: string | null;
};

export const ESTILOS: EstiloSite[] = [
  "Moderno Escuro",
  "Limpo Corporativo",
  "Acolhedor Local",
];

const HEX_RE = /^#([0-9a-fA-F]{6})$/;

export function normalizeHex(
  value: unknown,
  fallback: string,
): string {
  if (typeof value !== "string") return fallback;
  const v = value.trim();
  if (HEX_RE.test(v)) return v.toLowerCase();
  if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v.toLowerCase()}`;
  return fallback;
}

function arquiteturaFromEstilo(estilo: EstiloSite): ArquiteturaSite {
  if (estilo === "Moderno Escuro") return "tech_conversao";
  if (estilo === "Acolhedor Local") return "editorial_luxo";
  return "impacto_local";
}

/** Fill missing AI fields so older previews still render. */
function chosenMotionUrl(
  row: {
    background_url?: unknown;
    background_video_url?: unknown;
    background_type?: unknown;
    config?: { background_video_url?: unknown; background_type?: unknown };
  } | null,
): string {
  const background = String(row?.background_url || "").trim();
  const explicit = String(
    row?.background_video_url || row?.config?.background_video_url || "",
  ).trim();
  const type = String(row?.background_type || row?.config?.background_type || "")
    .trim()
    .toLowerCase();
  const motion = (url: string) =>
    /\.(mp4|webm|mov|gif)(\?|#|$)/i.test(url) || url.startsWith("data:video/");
  if (background.startsWith("blob:")) {
    /* drop ephemeral preview */
  } else if (motion(background)) {
    return background;
  } else if (
    background &&
    !background.startsWith("blob:") &&
    background !== explicit
  ) {
    return "";
  }
  if (explicit.startsWith("blob:")) return "";
  if (motion(explicit) || explicit.startsWith("data:")) {
    if (
      type === "photo" &&
      background &&
      !background.startsWith("blob:") &&
      !motion(background)
    ) {
      return "";
    }
    return explicit;
  }
  const stored =
    explicit.startsWith("blob:") || explicit.startsWith("data:") ? "" : explicit;
  if (
    stored &&
    (!background || background === stored || type === "video" || type === "animated")
  ) {
    return stored;
  }
  if (type === "photo" && background) return "";
  return stored;
}

export function withContentDefaults(
  raw: Partial<ConteudoSite> | null | undefined,
  fallbacks?: { cidade?: string; estilo?: EstiloSite },
): ConteudoSite {
  const estilo = fallbacks?.estilo || "Limpo Corporativo";
  const estiloVisualResolved =
    raw?.estiloVisual != null
      ? parseEstiloVisual(raw.estiloVisual)
      : parseEstiloVisual(
          parseTemplateLoja(raw?.templateLoja) === "vitrine_moderna"
            ? "moderno_clean"
            : parseTemplateLoja(raw?.templateLoja) === "cardapio_gourmet"
              ? "gourmet_dark"
              : "delivery_comercial",
        );
  const arquitetura: ArquiteturaSite = isArquitetura(raw?.arquitetura)
    ? raw!.arquitetura!
    : raw?.estiloVisual != null
      ? estiloToArquitetura(estiloVisualResolved)
      : arquiteturaFromEstilo(estilo);
  const objetivo: ObjetivoSite = isObjetivo(raw?.objetivo)
    ? raw!.objetivo!
    : "orcamentos";
  const paletaPreset: PaletaPreset = isPaletaPreset(raw?.paletaPreset)
    ? raw!.paletaPreset!
    : "vermelho_apetite";
  const presetColors = paletteFromPreset(
    paletaPreset,
    typeof raw?.corPrimaria === "string" ? raw.corPrimaria : undefined,
  );
  const fallbackPalette =
    estilo === "Moderno Escuro"
      ? { corPrimaria: "#0f766e", corSecundaria: "#fbbf24" }
      : estilo === "Acolhedor Local"
        ? { corPrimaria: "#0d9488", corSecundaria: "#f59e0b" }
        : { corPrimaria: "#0e7490", corSecundaria: "#64748b" };

  const servicos = Array.isArray(raw?.servicos) ? raw!.servicos : [];
  const diferenciais = Array.isArray(raw?.diferenciais)
    ? raw!.diferenciais
    : [];
  const depoimentos = Array.isArray(raw?.depoimentos)
    ? raw!.depoimentos
    : [];
  const faq = Array.isArray(raw?.faq) ? raw!.faq : [];
  const comoFunciona = Array.isArray(raw?.comoFunciona) ? raw!.comoFunciona : [];
  const planos = Array.isArray(raw?.planos) ? raw!.planos : [];
  const numeros = Array.isArray(raw?.numerosAutoridade)
    ? raw!.numerosAutoridade
    : [];
  const calcOpcoes = Array.isArray(raw?.calculadora?.opcoes)
    ? raw!.calculadora!.opcoes
    : [];
  const recursosVendas = parseRecursos(raw?.recursosVendas);

  return {
    headline: String(
      raw?.headline || "Sua marca no Google, pronta para vender",
    ),
    subheadline: String(
      raw?.subheadline ||
        "Atendimento local, presença profissional e conversão pelo WhatsApp.",
    ),
    sobreNos: String(
      raw?.sobreNos ||
        "Empresa local com atendimento próximo, qualidade consistente e foco em resultado.",
    ),
    servicos: servicos.slice(0, 4).map((s) => ({
      titulo: String(s?.titulo || "Serviço"),
      descricao: String(s?.descricao || ""),
    })),
    diferenciais: (diferenciais.length
      ? diferenciais
      : ["Atendimento rápido", "Qualidade garantida", "Suporte local"]
    )
      .slice(0, 3)
      .map(String),
    ctaTexto: String(raw?.ctaTexto || "Falar no WhatsApp"),
    depoimentos: (
      depoimentos.length
        ? depoimentos
        : [
            {
              nome: "Cliente local",
              cargo: `Morador de ${fallbacks?.cidade || "sua cidade"}`,
              texto:
                "Atendimento ágil e resultado acima do esperado. Recomendo de olhos fechados.",
            },
            {
              nome: "Parceiro comercial",
              cargo: "Empresário",
              texto:
                "Profissionalismo do início ao fim. Ficou fácil indicar para minha rede.",
            },
            {
              nome: "Cliente recorrente",
              cargo: "Cliente frequente",
              texto:
                "Sempre que preciso, resolvem rápido e com cuidado. Virei fã.",
            },
          ]
    )
      .slice(0, 3)
      .map((d) => ({
        nome: String(d?.nome || "Cliente"),
        cargo: String(d?.cargo || "Cliente local"),
        texto: String(d?.texto || ""),
      })),
    faq: (
      faq.length
        ? faq
        : [
            {
              pergunta: "Como faço um orçamento?",
              resposta:
                "Chame no WhatsApp com o serviço desejado e retornamos com valores e prazo.",
            },
            {
              pergunta: "Atendem na minha região?",
              resposta: `Sim — cobrimos ${fallbacks?.cidade || "a região"} e arredores com suporte local.`,
            },
            {
              pergunta: "Qual o prazo médio?",
              resposta:
                "Depende do serviço, mas alinhamos prazo claro antes de começar.",
            },
            {
              pergunta: "Aceitam pagamento parcelado?",
              resposta:
                "Combinamos a melhor forma no atendimento — pergunte no WhatsApp.",
            },
          ]
    )
      .slice(0, 4)
      .map((f) => ({
        pergunta: String(f?.pergunta || "Pergunta"),
        resposta: String(f?.resposta || ""),
      })),
    corPrimaria: normalizeHex(
      raw?.corPrimaria,
      presetColors.primary || fallbackPalette.corPrimaria,
    ),
    corSecundaria: normalizeHex(
      raw?.corSecundaria,
      presetColors.secondary || fallbackPalette.corSecundaria,
    ),
    corFundo: normalizeHex(
      (raw as { corFundo?: unknown } | null | undefined)?.corFundo as
        | string
        | undefined,
      (() => {
        const primary = normalizeHex(
          raw?.corPrimaria,
          presetColors.primary || fallbackPalette.corPrimaria,
        );
        const rgb = primary.replace("#", "");
        if (!/^[0-9a-fA-F]{6}$/.test(rgb)) return "#F5F5F7";
        const r = Number.parseInt(rgb.slice(0, 2), 16);
        const g = Number.parseInt(rgb.slice(2, 4), 16);
        const b = Number.parseInt(rgb.slice(4, 6), 16);
        const mix = 0.12;
        const toHex = (n: number) =>
          Math.round(n).toString(16).padStart(2, "0");
        return `#${toHex(r * mix + 245 * (1 - mix))}${toHex(g * mix + 245 * (1 - mix))}${toHex(b * mix + 247 * (1 - mix))}`;
      })(),
    ),
    objetivo,
    arquitetura,
    paletaPreset,
    modulos: parseModulos(raw?.modulos),
    comoFunciona: (
      comoFunciona.length
        ? comoFunciona
        : [
            {
              titulo: "Conte o que precisa",
              descricao: "Envie detalhes pelo WhatsApp em poucos minutos.",
            },
            {
              titulo: "Receba a proposta",
              descricao: "Alinhamos prazo, escopo e investimento com clareza.",
            },
            {
              titulo: "Começamos juntos",
              descricao: "Execução com acompanhamento e suporte local.",
            },
          ]
    )
      .slice(0, 3)
      .map((p) => ({
        titulo: String(p?.titulo || "Passo"),
        descricao: String(p?.descricao || ""),
      })),
    planos: (
      planos.length
        ? planos
        : [
            {
              nome: "Essencial",
              preco: "Sob consulta",
              itens: ["Atendimento ágil", "Escopo claro", "Suporte local"],
            },
            {
              nome: "Completo",
              preco: "Sob consulta",
              itens: ["Tudo do Essencial", "Prioridade", "Acompanhamento"],
              destaque: true,
            },
            {
              nome: "Premium",
              preco: "Sob consulta",
              itens: ["Tudo do Completo", "Consultoria", "Extras sob medida"],
            },
          ]
    )
      .slice(0, 4)
      .map((p) => ({
        nome: String(p?.nome || "Plano"),
        preco: String(p?.preco || "Sob consulta"),
        itens: Array.isArray(p?.itens)
          ? p.itens.slice(0, 5).map(String)
          : [],
        destaque: Boolean(p?.destaque),
      })),
    catalogo: normalizeCatalogo(raw?.catalogo),
    numerosAutoridade: (
      numeros.length
        ? numeros
        : [
            { label: "Anos de experiência", valor: "10+" },
            { label: "Clientes atendidos", valor: "500+" },
            { label: "Avaliação média", valor: "4.9" },
          ]
    )
      .slice(0, 4)
      .map((n) => ({
        label: String(n?.label || "Número"),
        valor: String(n?.valor || "—"),
      })),
    urgenciaTexto: String(
      raw?.urgenciaTexto ||
        "Oferta especial desta semana — fale agora no WhatsApp e garanta condições exclusivas.",
    ),
    calculadora: {
      titulo: String(
        raw?.calculadora?.titulo || "Simule um orçamento rápido",
      ),
      opcoes: (
        calcOpcoes.length
          ? calcOpcoes
          : [
              { label: "Serviço básico", valorBase: "A partir de R$ 99" },
              { label: "Serviço completo", valorBase: "A partir de R$ 249" },
              { label: "Pacote premium", valorBase: "Sob consulta" },
            ]
      )
        .slice(0, 5)
        .map((o) => ({
          label: String(o?.label || "Opção"),
          valorBase: String(o?.valorBase || "Sob consulta"),
        })),
    },
    horarioFuncionamento: String(
      raw?.horarioFuncionamento || "Seg–Sáb · 08h às 18h",
    ),
    enderecoSugestao: String(
      raw?.enderecoSugestao ||
        `Atendimento em ${fallbacks?.cidade || "sua cidade"} e região`,
    ),
    instagram: String(
      raw?.instagram ||
        (raw as { instagram_url?: string } | null | undefined)?.instagram_url ||
        "",
    ).trim(),
    loja_aberta:
      raw?.loja_aberta === false ||
      (raw as { lojaAberta?: boolean } | null | undefined)?.lojaAberta === false
        ? false
        : true,
    loja_aberta_sessoes: Array.isArray(raw?.loja_aberta_sessoes)
      ? raw.loja_aberta_sessoes.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const row = item as { abriuEm?: unknown; fechouEm?: unknown };
          const abriuEm = String(row.abriuEm || "");
          if (!abriuEm || Number.isNaN(Date.parse(abriuEm))) return [];
          const closed = row.fechouEm ? String(row.fechouEm) : "";
          return [
            {
              abriuEm,
              fechouEm:
                closed && !Number.isNaN(Date.parse(closed)) ? closed : null,
            },
          ];
        }).slice(-400)
      : [],
    daily_rollover_hour: (() => {
      const hour = Number(raw?.daily_rollover_hour);
      return Number.isInteger(hour) && hour >= 0 && hour <= 6 ? hour : 0;
    })(),
    eta_texto: String(
      raw?.eta_texto ||
        (raw as { etaTexto?: string } | null | undefined)?.etaTexto ||
        "",
    ).trim(),
    taxa_entrega: (() => {
      const n = Number(
        raw?.taxa_entrega ??
          (raw as { taxaEntrega?: unknown } | null | undefined)?.taxaEntrega,
      );
      return Number.isFinite(n) && n >= 0 ? n : 0;
    })(),
    frete_gratis_min: (() => {
      const n = Number(
        raw?.frete_gratis_min ??
          (raw as { freteGratisMin?: unknown } | null | undefined)
            ?.freteGratisMin,
      );
      return Number.isFinite(n) && n >= 0 ? n : 0;
    })(),
    delivery_neighborhoods: parseNeighborhoodFees(
      (raw as { delivery_neighborhoods?: unknown } | null | undefined)
        ?.delivery_neighborhoods,
    ),
    delivery_default_fee: (() => {
      const n = Number(
        (raw as { delivery_default_fee?: unknown } | null | undefined)
          ?.delivery_default_fee,
      );
      return Number.isFinite(n) && n >= 0 ? Number(n.toFixed(2)) : 0;
    })(),
    store_coupons: parseStoreCoupons(
      (raw as { store_coupons?: unknown } | null | undefined)?.store_coupons,
    ),
    motoboy_whatsapp: String(
      (raw as { motoboy_whatsapp?: unknown } | null | undefined)
        ?.motoboy_whatsapp || "",
    )
      .trim()
      .slice(0, 20),
    entregador_pin: String(
      (raw as { entregador_pin?: unknown } | null | undefined)?.entregador_pin ||
        "",
    )
      .replace(/\D+/g, "")
      .slice(0, 4),
    entregador_token: String(
      (raw as { entregador_token?: unknown } | null | undefined)
        ?.entregador_token || "",
    )
      .trim()
      .slice(0, 64),
    entregadores_parceiros: parsePartnerDrivers(
      (raw as { entregadores_parceiros?: unknown } | null | undefined)
        ?.entregadores_parceiros,
    ),
    entregador_sessoes: parseDriverSessions(
      (raw as { entregador_sessoes?: unknown } | null | undefined)
        ?.entregador_sessoes,
    ),
    loja_pedidos_arquivo: Array.isArray(
      (raw as { loja_pedidos_arquivo?: unknown } | null | undefined)
        ?.loja_pedidos_arquivo,
    )
      ? (
          (raw as { loja_pedidos_arquivo: unknown[] }).loja_pedidos_arquivo
        )
          .slice(0, 80)
          .flatMap((item) => {
            if (!item || typeof item !== "object") return [];
            const row = item as {
              id?: unknown;
              payload?: unknown;
              updated_at?: unknown;
            };
            const payload =
              row.payload && typeof row.payload === "object"
                ? (row.payload as Record<string, unknown>)
                : null;
            const id = String(row.id || payload?.id || "").trim();
            if (!id || !payload) return [];
            return [
              {
                id,
                payload,
                updated_at: String(row.updated_at || ""),
              },
            ];
          })
      : [],
    roteamento_automatico:
      (raw as { roteamento_automatico?: unknown } | null | undefined)
        ?.roteamento_automatico === true,
    roteamento_modo:
      (raw as { roteamento_modo?: unknown } | null | undefined)?.roteamento_modo ===
      "principal"
        ? "principal"
        : "todos_online",
    motoboy_principal_id: String(
      (raw as { motoboy_principal_id?: unknown } | null | undefined)
        ?.motoboy_principal_id || "",
    ).trim(),
    pedido_whatsapp:
      raw?.pedido_whatsapp === false ||
      (raw as { pedidoWhatsapp?: boolean } | null | undefined)
        ?.pedidoWhatsapp === false
        ? false
        : true,
    pagamento_online: Boolean(
      raw?.pagamento_online ??
        (raw as { pagamentoOnline?: boolean } | null | undefined)
          ?.pagamentoOnline ??
        false,
    ),
    texto_nitidez: (() => {
      const v = String(
        raw?.texto_nitidez ||
          (raw as { textoNitidez?: string } | null | undefined)?.textoNitidez ||
          "",
      )
        .trim()
        .toLowerCase();
      if (v === "suave" || v === "medio" || v === "médio") {
        return v === "médio" ? ("medio" as const) : (v as "suave" | "medio");
      }
      return "nitido" as const;
    })(),
    fonte_titulo: (() => {
      const v = String(
        raw?.fonte_titulo ||
          (raw as { fonteTitulo?: string } | null | undefined)?.fonteTitulo ||
          "",
      )
        .trim()
        .toLowerCase();
      if (v === "editorial" || v === "impacto") {
        return v as "editorial" | "impacto";
      }
      return "moderna" as const;
    })(),
    chavePix: String(
      raw?.chavePix ||
        (raw as { pix_chave?: string } | null | undefined)?.pix_chave ||
        "",
    ).trim(),
    pixTipo: String(
      raw?.pixTipo ||
        (raw as { pix_tipo?: string } | null | undefined)?.pix_tipo ||
        "",
    )
      .trim()
      .toLowerCase(),
    pixTitularNome: String(
      raw?.pixTitularNome ||
        (raw as { pix_titular_nome?: string } | null | undefined)
          ?.pix_titular_nome ||
        "",
    ).trim(),
    pixCidade: String(
      raw?.pixCidade ||
        (raw as { pix_cidade?: string } | null | undefined)?.pix_cidade ||
        "",
    ).trim(),
    stripe_account_id: String(
      raw?.stripe_account_id ||
        (raw as { stripeAccountId?: string } | null | undefined)
          ?.stripeAccountId ||
        "",
    ).trim(),
    stripe_connect_enabled: Boolean(
      raw?.stripe_connect_enabled ??
        (raw as { stripeConnectEnabled?: boolean } | null | undefined)
          ?.stripeConnectEnabled,
    ),
    asaas_wallet_id: String(raw?.asaas_wallet_id || "").trim(),
    lojista_cpf_cnpj: String(raw?.lojista_cpf_cnpj || "").replace(/\D+/g, ""),
    lojista_razao_social: String(raw?.lojista_razao_social || "").trim(),
    lojista_email: String(raw?.lojista_email || "").trim().toLowerCase(),
    recursosVendas:
      recursosVendas.length > 0
        ? recursosVendas
        : (["galeria_faq"] as RecursoVenda[]),
    modoPrincipal: (() => {
      if (raw?.modoPrincipal != null) return parseModoPrincipal(raw.modoPrincipal);
      return parseModoPrincipal(raw?.tipoSite);
    })(),
    templateLoja: (() => {
      if (raw?.estiloVisual != null) {
        return estiloToTemplateLoja(parseEstiloVisual(raw.estiloVisual));
      }
      return parseTemplateLoja(raw?.templateLoja);
    })(),
    estiloVisual: (() => {
      if (raw?.estiloVisual != null) return parseEstiloVisual(raw.estiloVisual);
      return parseEstiloVisual(
        parseTemplateLoja(raw?.templateLoja) === "vitrine_moderna"
          ? "moderno_clean"
          : parseTemplateLoja(raw?.templateLoja) === "cardapio_gourmet"
            ? "gourmet_dark"
            : "delivery_comercial",
      );
    })(),
    layout_tipo: parseLayoutTipo(
      (raw as { layout_tipo?: unknown; layoutTipo?: unknown } | null | undefined)
        ?.layout_tipo ??
        (raw as { layoutTipo?: unknown } | null | undefined)?.layoutTipo,
    ),
    categoriasOrdem: (() => {
      const explicit = parseCategoriasOrdem(raw?.categoriasOrdem);
      if (explicit.length) return explicit;
      const fromCatalog = normalizeCatalogo(raw?.catalogo);
      const seen = new Set<string>();
      const order: string[] = [];
      for (const item of fromCatalog) {
        const c = item.categoria.trim() || "Geral";
        if (seen.has(c.toLowerCase())) continue;
        seen.add(c.toLowerCase());
        order.push(c);
      }
      return order;
    })(),
    useLogoPalette: raw?.useLogoPalette !== false,
    tipoSite: (() => {
      const modo =
        raw?.modoPrincipal != null
          ? parseModoPrincipal(raw.modoPrincipal)
          : parseModoPrincipal(raw?.tipoSite);
      return tipoSiteFromModo(modo);
    })(),
    tokenGateway: String(raw?.tokenGateway || "").trim(),
    tokenWhatsappApi: String(raw?.tokenWhatsappApi || "").trim(),
    metaPixelId: String(
      raw?.metaPixelId ||
        (raw as { meta_pixel_id?: string } | null | undefined)
          ?.meta_pixel_id ||
        "",
    )
      .replace(/\D+/g, "")
      .slice(0, 20),
    ga4MeasurementId: String(
      raw?.ga4MeasurementId ||
        (raw as { ga4_measurement_id?: string } | null | undefined)
          ?.ga4_measurement_id ||
        "",
    )
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "")
      .slice(0, 24),
    dominio_status: (() => {
      const v = String(raw?.dominio_status || "pendente");
      if (
        v === "registrando" ||
        v === "ativo" ||
        v === "erro" ||
        v === "pendente"
      ) {
        return v;
      }
      return "pendente";
    })(),
    tipo_dominio: (() => {
      const rawTipo = String(
        (raw as { tipo_dominio?: unknown } | null | undefined)?.tipo_dominio ||
          "",
      )
        .trim()
        .toLowerCase();
      const domainType = String(
        (raw as { domain_type?: unknown } | null | undefined)?.domain_type ||
          "",
      )
        .trim()
        .toLowerCase();
      if (
        rawTipo === "subdominio_gratis" ||
        rawTipo === "subdominio" ||
        domainType === "free"
      ) {
        return "subdominio_gratis" as const;
      }
      if (
        rawTipo === "dominio_proprio" ||
        rawTipo === "com_br" ||
        domainType === "paid"
      ) {
        return "dominio_proprio" as const;
      }
      return "dominio_proprio" as const;
    })(),
    domain_type: (() => {
      const v = String(
        (raw as { domain_type?: unknown } | null | undefined)?.domain_type ||
          "",
      )
        .trim()
        .toLowerCase();
      if (v === "free" || v === "paid") return v;
      const tipo = String(
        (raw as { tipo_dominio?: unknown } | null | undefined)?.tipo_dominio ||
          "",
      )
        .trim()
        .toLowerCase();
      if (tipo === "subdominio_gratis" || tipo === "subdominio") return "free" as const;
      if (tipo === "dominio_proprio" || tipo === "com_br") return "paid" as const;
      return "free" as const;
    })(),
    setup_fee: (() => {
      const n = Number(
        (raw as { setup_fee?: unknown } | null | undefined)?.setup_fee,
      );
      if (Number.isFinite(n) && n >= 0) return Math.round(n * 100) / 100;
      return 0;
    })(),
    custom_monthly_price: (() => {
      const n = Number(
        (raw as { custom_monthly_price?: unknown } | null | undefined)
          ?.custom_monthly_price,
      );
      // Monthly is locked at R$70; treat any positive legacy value as 70.
      if (Number.isFinite(n) && n > 0) return 70;
      return 70;
    })(),
    first_month_price: (() => {
      const n = Number(
        (raw as { first_month_price?: unknown } | null | undefined)
          ?.first_month_price,
      );
      if (Number.isFinite(n) && n > 0) return Math.round(n * 100) / 100;
      return 0;
    })(),
    affiliate_setup_profit: (() => {
      const n = Number(
        (raw as { affiliate_setup_profit?: unknown } | null | undefined)
          ?.affiliate_setup_profit,
      );
      if (Number.isFinite(n) && n >= 0) return Math.round(n * 100) / 100;
      return 0;
    })(),
    codigo_acesso: (() => {
      const digits = String(raw?.codigo_acesso || "").replace(/\D+/g, "");
      return digits.length === 6 ? digits : "";
    })(),
    assinatura_proxima_cobranca: String(
      raw?.assinatura_proxima_cobranca || "",
    ).slice(0, 10),
    assinatura_status: (() => {
      const v = String(raw?.assinatura_status || "pendente");
      if (v === "ativa" || v === "cancelada" || v === "pendente") return v;
      return "pendente";
    })(),
    owner_id: String(raw?.owner_id || "").trim(),
    owner_email: String(raw?.owner_email || "").trim().toLowerCase(),
    owner_phone: String(raw?.owner_phone || "").trim(),
    afiliado_ref: String(raw?.afiliado_ref || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 32),
    comissao_afiliado_centavos: (() => {
      const n = Number(raw?.comissao_afiliado_centavos);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    })(),
    comissao_status: (() => {
      const v = String(raw?.comissao_status || "pendente")
        .trim()
        .toLowerCase();
      if (
        v === "liberado" ||
        v === "solicitado" ||
        v === "pago" ||
        v === "pendente" ||
        v === "em_liberacao"
      ) {
        return v;
      }
      return "pendente";
    })(),
    comissao_disponivel_em: String(raw?.comissao_disponivel_em || "").trim(),
    comissao_bruta_centavos: (() => {
      const n = Number(raw?.comissao_bruta_centavos);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    })(),
    comissao_taxa_stripe_centavos: (() => {
      const n = Number(raw?.comissao_taxa_stripe_centavos);
      return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
    })(),
    bonus_indicacao_creditado: (() => {
      const v = raw?.bonus_indicacao_creditado as unknown;
      return v === true || v === "true" || v === 1;
    })(),
    is_previa: Boolean(
      raw?.is_previa === true ||
        String((raw as { previa_slug?: unknown } | null | undefined)?.previa_slug || "").trim(),
    ),
    previa_slug: String(
      (raw as { previa_slug?: unknown } | null | undefined)?.previa_slug || "",
    )
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "")
      .slice(0, 64),
    afiliado_id: String(
      (raw as { afiliado_id?: unknown } | null | undefined)?.afiliado_id || "",
    ).trim(),
    nicho: String(
      (raw as { nicho?: unknown } | null | undefined)?.nicho || "",
    )
      .trim()
      .toLowerCase()
      .slice(0, 32),
    hero_photo_url: (() => {
      const row = raw as {
        hero_photo_url?: unknown;
        banner_url?: unknown;
        cover_url?: unknown;
        config?: { banner_url?: unknown; cover_url?: unknown };
      } | null;
      return String(
        row?.hero_photo_url ||
          row?.banner_url ||
          row?.cover_url ||
          row?.config?.banner_url ||
          row?.config?.cover_url ||
          "",
      ).trim();
    })(),
    hero_video_url: String(
      (raw as { hero_video_url?: unknown } | null | undefined)
        ?.hero_video_url || "",
    ).trim(),
    background_theme: String(
      (raw as { background_theme?: unknown } | null | undefined)
        ?.background_theme || "classic_light",
    )
      .trim()
      .toLowerCase()
      .slice(0, 48) || "classic_light",
    background_url: String(
      (raw as { background_url?: unknown } | null | undefined)
        ?.background_url || "",
    ).trim(),
    background_type: (() => {
      const row = raw as {
        background_type?: unknown;
        background_video_url?: unknown;
        background_url?: unknown;
        config?: { background_type?: unknown; background_video_url?: unknown };
      } | null;
      const video = chosenMotionUrl(row);
      if (video) {
        return "video" as const;
      }
      const bg = String(row?.background_url || "").trim();
      if (bg && !bg.startsWith("blob:") && !bg.startsWith("data:")) {
        return "photo" as const;
      }
      const v = String(row?.background_type || row?.config?.background_type || "")
        .trim()
        .toLowerCase();
      if (v === "video" || v === "photo" || v === "animated") return v;
      return "" as const;
    })(),
    background_video_url: chosenMotionUrl(
      raw as {
        background_video_url?: unknown;
        background_url?: unknown;
        config?: { background_video_url?: unknown };
      } | null,
    ),
    poster_url: String(
      (raw as { poster_url?: unknown; posterUrl?: unknown } | null | undefined)
        ?.poster_url ||
        (raw as { posterUrl?: unknown } | null | undefined)?.posterUrl ||
        (raw as { background_poster_url?: unknown } | null | undefined)
          ?.background_poster_url ||
        "",
    ).trim(),
    banner_url: (() => {
      const row = raw as {
        hero_photo_url?: unknown;
        banner_url?: unknown;
        cover_url?: unknown;
        config?: { banner_url?: unknown; cover_url?: unknown };
      } | null;
      return String(
        row?.banner_url ||
          row?.cover_url ||
          row?.hero_photo_url ||
          row?.config?.banner_url ||
          row?.config?.cover_url ||
          "",
      ).trim();
    })(),
    cover_url: (() => {
      const row = raw as {
        hero_photo_url?: unknown;
        banner_url?: unknown;
        cover_url?: unknown;
        config?: { banner_url?: unknown; cover_url?: unknown };
      } | null;
      return String(
        row?.cover_url ||
          row?.banner_url ||
          row?.hero_photo_url ||
          row?.config?.cover_url ||
          row?.config?.banner_url ||
          "",
      ).trim();
    })(),
    background_poster_url: (() => {
      const row = raw as {
        background_poster_url?: unknown;
        poster_url?: unknown;
        posterUrl?: unknown;
        config?: { background_poster_url?: unknown };
      } | null;
      return String(
        row?.background_poster_url ||
          row?.poster_url ||
          row?.posterUrl ||
          row?.config?.background_poster_url ||
          "",
      ).trim();
    })(),
    config: (() => {
      const row = raw as {
        hero_photo_url?: unknown;
        banner_url?: unknown;
        cover_url?: unknown;
        background_video_url?: unknown;
        background_url?: unknown;
        background_poster_url?: unknown;
        poster_url?: unknown;
        background_type?: unknown;
        config?: {
          banner_url?: unknown;
          cover_url?: unknown;
          background_video_url?: unknown;
          background_poster_url?: unknown;
          background_type?: unknown;
        };
      } | null;
      const banner = String(
        row?.banner_url ||
          row?.cover_url ||
          row?.hero_photo_url ||
          row?.config?.banner_url ||
          "",
      ).trim();
      const video = chosenMotionUrl(row);
      const poster = String(
        row?.background_poster_url ||
          row?.poster_url ||
          row?.config?.background_poster_url ||
          "",
      ).trim();
      const typed = String(
        row?.background_type || row?.config?.background_type || "",
      )
        .trim()
        .toLowerCase();
      const bg = String(row?.background_url || "").trim();
      const background_type: "" | "video" | "photo" | "animated" = video
        ? "video"
        : bg
          ? "photo"
          : typed === "photo" || typed === "animated"
            ? (typed as "photo" | "animated")
            : "";
      return {
        banner_url: banner,
        cover_url: banner,
        background_video_url: video,
        background_poster_url: poster,
        background_type,
      };
    })(),
    pedido_minimo: (() => {
      const rawMin = (raw as { pedido_minimo?: unknown } | null | undefined)
        ?.pedido_minimo;
      const n = Number(rawMin);
      if (!Number.isFinite(n) || n < 0) return 0;
      return Math.round(n * 100) / 100;
    })(),
    uber_direct_enabled: (() => {
      const v = (raw as { uber_direct_enabled?: unknown } | null | undefined)
        ?.uber_direct_enabled;
      return v === true || v === "true" || v === 1;
    })(),
    uber_direct_mode: (() => {
      const v = String(
        (raw as { uber_direct_mode?: unknown } | null | undefined)
          ?.uber_direct_mode || "demo",
      )
        .trim()
        .toLowerCase();
      return v === "production" ? ("production" as const) : ("demo" as const);
    })(),
    uber_customer_id: String(
      (raw as { uber_customer_id?: unknown } | null | undefined)
        ?.uber_customer_id || "",
    ).trim(),
    uber_client_id: String(
      (raw as { uber_client_id?: unknown } | null | undefined)?.uber_client_id ||
        "",
    ).trim(),
    uber_client_secret: String(
      (raw as { uber_client_secret?: unknown } | null | undefined)
        ?.uber_client_secret || "",
    ).trim(),
    uber_pickup_address: String(
      (raw as { uber_pickup_address?: unknown } | null | undefined)
        ?.uber_pickup_address || "",
    ).trim(),
    uber_pickup_phone: String(
      (raw as { uber_pickup_phone?: unknown } | null | undefined)
        ?.uber_pickup_phone || "",
    ).trim(),
    uber_pickup_name: String(
      (raw as { uber_pickup_name?: unknown } | null | undefined)
        ?.uber_pickup_name || "",
    ).trim(),
    uber_fee_mode: (() => {
      const v = String(
        (raw as { uber_fee_mode?: unknown } | null | undefined)?.uber_fee_mode ||
          "customer_pays_exact",
      )
        .trim()
        .toLowerCase();
      if (
        v === "customer_pays_with_margin" ||
        v === "free_shipping_above" ||
        v === "customer_pays_exact"
      ) {
        return v;
      }
      return "customer_pays_exact" as const;
    })(),
    uber_fee_margin: (() => {
      const n = Number(
        (raw as { uber_fee_margin?: unknown } | null | undefined)
          ?.uber_fee_margin,
      );
      if (!Number.isFinite(n) || n < 0) return 0;
      return Math.round(n * 100) / 100;
    })(),
    uber_fee_margin_type: (() => {
      const v = String(
        (raw as { uber_fee_margin_type?: unknown } | null | undefined)
          ?.uber_fee_margin_type || "fixed",
      )
        .trim()
        .toLowerCase();
      return v === "percent" ? ("percent" as const) : ("fixed" as const);
    })(),
    uber_free_shipping_min_order: (() => {
      const n = Number(
        (raw as { uber_free_shipping_min_order?: unknown } | null | undefined)
          ?.uber_free_shipping_min_order,
      );
      if (!Number.isFinite(n) || n <= 0) return 0;
      return Math.round(n * 100) / 100;
    })(),
    delivery_mode: (() => {
      const v = String(
        (raw as { delivery_mode?: unknown } | null | undefined)
          ?.delivery_mode || "",
      )
        .trim()
        .toLowerCase();
      if (v === "uber_auto" || v === "own_delivery" || v === "both") return v;
      return "" as const;
    })(),
    own_delivery_fee_type: (() => {
      const v = String(
        (raw as { own_delivery_fee_type?: unknown } | null | undefined)
          ?.own_delivery_fee_type || "fixed",
      )
        .trim()
        .toLowerCase();
      if (v === "by_neighborhood" || v === "free") return v;
      return "fixed" as const;
    })(),
    own_delivery_fixed_fee: (() => {
      const n = Number(
        (raw as { own_delivery_fixed_fee?: unknown } | null | undefined)
          ?.own_delivery_fixed_fee,
      );
      if (!Number.isFinite(n) || n < 0) return 0;
      return Math.round(n);
    })(),
    own_delivery_estimated_minutes: (() => {
      const n = Number(
        (
          raw as { own_delivery_estimated_minutes?: unknown } | null | undefined
        )?.own_delivery_estimated_minutes,
      );
      if (!Number.isFinite(n) || n <= 0) return 40;
      return Math.max(5, Math.min(240, Math.round(n)));
    })(),
    own_delivery_enabled: (() => {
      const v = (raw as { own_delivery_enabled?: unknown } | null | undefined)
        ?.own_delivery_enabled;
      if (v === false || v === "false" || v === 0) return false;
      if (v === true || v === "true" || v === 1) return true;
      const mode = String(
        (raw as { delivery_mode?: unknown } | null | undefined)?.delivery_mode ||
          "",
      )
        .trim()
        .toLowerCase();
      if (mode === "uber_auto") return false;
      return true;
    })(),
    pickup_enabled: (() => {
      const v = (raw as { pickup_enabled?: unknown } | null | undefined)
        ?.pickup_enabled;
      if (v === false || v === "false" || v === 0) return false;
      return true;
    })(),
    own_delivery_free_threshold: (() => {
      const n = Number(
        (
          raw as { own_delivery_free_threshold?: unknown } | null | undefined
        )?.own_delivery_free_threshold,
      );
      if (!Number.isFinite(n) || n < 0) return 6000;
      return Math.round(n);
    })(),
    own_delivery_eta_min: (() => {
      const n = Number(
        (raw as { own_delivery_eta_min?: unknown } | null | undefined)
          ?.own_delivery_eta_min,
      );
      if (!Number.isFinite(n) || n <= 0) return 30;
      return Math.max(5, Math.min(240, Math.round(n)));
    })(),
    own_delivery_eta_max: (() => {
      const n = Number(
        (raw as { own_delivery_eta_max?: unknown } | null | undefined)
          ?.own_delivery_eta_max,
      );
      if (!Number.isFinite(n) || n <= 0) {
        const legacy = Number(
          (
            raw as {
              own_delivery_estimated_minutes?: unknown;
            } | null | undefined
          )?.own_delivery_estimated_minutes,
        );
        if (Number.isFinite(legacy) && legacy > 0) {
          return Math.max(5, Math.min(240, Math.round(legacy)));
        }
        return 45;
      }
      return Math.max(5, Math.min(240, Math.round(n)));
    })(),
    // Lalamove removed — keep schema fields for DB compat, always off.
    lalamove_enabled: false,
    lalamove_api_key: "",
    lalamove_api_secret: "",
    lalamove_market: "BR_SAO",
    lalamove_configured: false,
  };
}

/** Affiliate / partner pricing & tracking helpers (pt-BR). */

import type { TipoDominio } from "@/lib/saas/domain";

export const AFILIADO_REF_KEY = "afiliado_ref";
export const CONVITE_PARCEIRO_KEY = "convite_parceiro";
export const AFILIADO_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Direct sale activation with paid .com.br (no affiliate): R$ 400,00 (tabela cheia). */
export const PRECO_ATIVACAO_DIRETO_CENTAVOS = 40_000;

/**
 * Affiliate sale with paid .com.br (legacy / VIP path):
 * default implant still respects partner floor (R$ 50 platform + lucro).
 */
export const PRECO_ATIVACAO_AFILIADO_CENTAVOS = 10_000;

/**
 * Official Home/direct lojista setup (no affiliate custom implant) — tabela cheia:
 * Plano 1 subdomain R$300 · Plano 2 domain .com.br R$400.
 * Affiliate links keep floors R$0 / R$50 separately.
 */
export const OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS = 300;
export const OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS = 400;
export const OFFICIAL_DIRECT_SETUP_SUBDOMAIN_CENTAVOS =
  OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS * 100;
export const OFFICIAL_DIRECT_SETUP_DOMAIN_CENTAVOS =
  OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS * 100;

/** Base partner commission on paid .com.br (VIP1–VIP2): R$ 150,00 */
export const COMISSAO_AFILIADO_CENTAVOS = 15_000;

/** Free subdomain floor (affiliate): R$ 69,90 */
export const PISO_ATIVACAO_SUBDOMINIO_CENTAVOS = 6_990;
/** Platform retention on free subdomain */
export const RETENCAO_SUBDOMINIO_CENTAVOS = 1_500;
/** Affiliate profit at subdomain floor: R$ 54,90 */
export const COMISSAO_SUBDOMINIO_PISO_CENTAVOS =
  PISO_ATIVACAO_SUBDOMINIO_CENTAVOS - RETENCAO_SUBDOMINIO_CENTAVOS;

/** Paid .com.br floor (affiliate): R$ 120,00 */
export const PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS = 12_000;
/** Platform retention on paid .com.br (Registro.br ~R$40 + fees) */
export const RETENCAO_DOMINIO_PROPRIO_CENTAVOS = 5_000;
/** Affiliate profit at .com.br floor: R$ 70,00 */
export const COMISSAO_DOMINIO_PROPRIO_PISO_CENTAVOS =
  PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS - RETENCAO_DOMINIO_PROPRIO_CENTAVOS;

/**
 * 1-level sub-affiliate referral: 10% of the referred partner's
 * net affiliate commission (setup profit or recurring R$20), not of GMV.
 * Legacy fixed example (10% of R$150 base) kept for copy/back-compat.
 */
export const BONUS_INDICACAO_PCT = 10;
export const BONUS_INDICACAO_CENTAVOS = 1_500;

export const COMMISSION_TYPE_AFFILIATE = "affiliate_commission";
export const COMMISSION_TYPE_SUB_AFFILIATE_BONUS = "sub_affiliate_bonus";

export type PartnerCommissionType =
  | typeof COMMISSION_TYPE_AFFILIATE
  | typeof COMMISSION_TYPE_SUB_AFFILIATE_BONUS;

/** 10% of net affiliate commission (floor). Never negative. */
export function subAffiliateBonusCents(
  netAffiliateCommissionCents: number,
): number {
  const net = Math.max(
    0,
    Math.round(Number(netAffiliateCommissionCents) || 0),
  );
  if (net <= 0) return 0;
  return Math.floor((net * BONUS_INDICACAO_PCT) / 100);
}

/** Idempotent invoice key for the referrer's 10% row. */
export function subAffiliateBonusInvoiceId(sourceInvoiceId: string): string {
  const id = String(sourceInvoiceId || "").trim();
  return id ? `${id}__sub_affiliate_bonus` : "";
}

export function parsePartnerCommissionType(
  raw: unknown,
): PartnerCommissionType {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === COMMISSION_TYPE_SUB_AFFILIATE_BONUS) {
    return COMMISSION_TYPE_SUB_AFFILIATE_BONUS;
  }
  return COMMISSION_TYPE_AFFILIATE;
}

/** Official invite URL: https://mynewstore.com.br/parceiros?ref={code} */
export function buildParceiroInviteUrl(
  codigo: string,
  origin = "https://mynewstore.com.br",
): string {
  const code = normalizeAfiliadoCodigo(codigo);
  const base = String(origin || "https://mynewstore.com.br").replace(/\/$/, "");
  return `${base}/parceiros?ref=${encodeURIComponent(code || "CODIGO")}`;
}

/** Minimum Pix balance required to request a withdrawal: R$ 150,00 */
export const MIN_SAQUE_CENTAVOS = COMISSAO_AFILIADO_CENTAVOS;

/**
 * Legal hold before recurring commission enters withdrawable balance.
 * CDC Art. 49 — direito de arrependimento (7 dias).
 */
export const COMISSAO_GARANTIA_DIAS = 7;

/** Bank processing fee withheld from affiliate setup profit. */
export const STRIPE_TAXA_OPERACIONAL = 0.1;

/** Net = gross × 0.90. Example: R$ 10,00 → R$ 9,00. */
export function aplicarTaxaStripeCentavos(brutoCentavos: number): {
  bruto: number;
  taxa: number;
  liquido: number;
} {
  const bruto = Math.max(0, Math.round(Number(brutoCentavos) || 0));
  const liquido = Math.round(bruto * (1 - STRIPE_TAXA_OPERACIONAL));
  const taxa = Math.max(0, bruto - liquido);
  return { bruto, taxa, liquido };
}

/** True while the commission must stay out of the withdrawable balance. */
export function comissaoEstaEmLiberacao(opts: {
  status?: string | null;
  disponivelEm?: string | null;
  now?: Date;
}): boolean {
  const status = String(opts.status || "")
    .trim()
    .toLowerCase();
  if (status === "pago" || status === "solicitado") return false;
  const now = opts.now ?? new Date();
  const at = opts.disponivelEm ? new Date(opts.disponivelEm) : null;
  const future = Boolean(
    at && !Number.isNaN(at.getTime()) && at.getTime() > now.getTime(),
  );
  if (
    status === "em_liberacao" ||
    status === "pendente_garantia" ||
    status === "pendente"
  ) {
    return true;
  }
  return status === "liberado" && future;
}

/**
 * Setup profit is stored on the site row and also inserted in partner_commissions.
 * Skip the partner row when it is the same amount so the wallet does not double it.
 */
export function partnerCommissionDuplicatesSiteSetup(
  row: { site_id?: string; valor_centavos?: number },
  sites: Array<{ id: string; comissao_centavos: number }>,
): boolean {
  const site = sites.find((item) => item.id === String(row.site_id || ""));
  if (!site || site.comissao_centavos <= 0) return false;
  const valor = Math.round(Number(row.valor_centavos) || 0);
  const delta = Math.abs(valor - site.comissao_centavos);
  return delta <= Math.max(1, Math.round(site.comissao_centavos * 0.02));
}

/** Exact CDC Art. 49 text (Lei 8.078/90) — wallet / painel parceiro. */
export const CDC_ART_49_TEXTO =
  "Art. 49. O consumidor pode desistir do contrato, no prazo de 7 dias a contar de sua assinatura ou do ato de recebimento do produto ou serviço, sempre que a contratação de fornecimento de produtos e serviços ocorrer fora do estabelecimento comercial, especialmente por telefone ou a domicílio.";

export const CDC_ART_49_PARAGRAFO_UNICO =
  "Parágrafo único. Se o consumidor exercitar o direito de arrependimento previsto neste artigo, os valores eventualmente pagos, a qualquer título, durante o prazo de reflexão, serão devolvidos, de imediato, monetariamente atualizados.";

/** Partner-facing explanation tying the hold to Art. 49. */
export const CDC_ART_49_EXPLICACAO_SAQUE =
  "Por isso, comissões recorrentes ficam em liberação por 7 dias (CDC Art. 49) antes de entrar no saldo disponível para saque.";

export function availableAtFromCreatedAt(
  createdAt: string | Date | null | undefined,
  dias = COMISSAO_GARANTIA_DIAS,
): Date {
  const base =
    createdAt instanceof Date
      ? new Date(createdAt.getTime())
      : new Date(createdAt || Date.now());
  if (Number.isNaN(base.getTime())) {
    const fallback = new Date();
    fallback.setUTCDate(fallback.getUTCDate() + dias);
    return fallback;
  }
  const out = new Date(base.getTime());
  out.setUTCDate(out.getUTCDate() + dias);
  return out;
}

export function isComissaoDisponivelParaSaque(
  availableAt: string | Date | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!availableAt) return false;
  const at =
    availableAt instanceof Date ? availableAt : new Date(availableAt);
  if (Number.isNaN(at.getTime())) return false;
  return at.getTime() <= now.getTime();
}

/** Countdown label for history badges (pt-BR). */
export function formatGarantiaCountdown(
  availableAt: string | Date | null | undefined,
  now: Date = new Date(),
): string {
  if (!availableAt) return "Em liberação";
  const at =
    availableAt instanceof Date ? availableAt : new Date(availableAt);
  if (Number.isNaN(at.getTime())) return "Em liberação";
  const ms = at.getTime() - now.getTime();
  if (ms <= 0) return "Disponível";
  const totalMin = Math.ceil(ms / 60_000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) {
    return hours > 0
      ? `Libera em ${days}d ${hours}h`
      : `Libera em ${days} dia${days === 1 ? "" : "s"}`;
  }
  if (hours > 0) {
    return mins > 0 ? `Libera em ${hours}h ${mins}min` : `Libera em ${hours}h`;
  }
  return `Libera em ${Math.max(1, mins)}min`;
}

/**
 * Recurring subscription is ALWAYS R$ 70,00 / month.
 * Split: R$ 50 platform + R$ 20 eternal affiliate.
 * Affiliate cannot change monthly price — only the setup (implantação) fee.
 */
export const PRECO_MENSAL_CENTAVOS = 7_000;

/** Locked mensalidade charged to the merchant (reais). */
export const PLATFORM_FLOOR_MENSAL_REAIS = 70;

/** Platform share of every recurring month (R$ 50,00). */
export const PLATFORM_SHARE_MENSAL_REAIS = 50;
export const PLATFORM_SHARE_MENSAL_CENTAVOS = 5_000;

/** Affiliate eternal recurring commission (R$ 20,00). */
export const COMISSAO_MENSAL_RECORRENTE_REAIS = 20;
export const COMISSAO_MENSAL_RECORRENTE_CENTAVOS = 2_000;

/**
 * Paid-domain platform cost floor (Registro.br etc.) — R$ 50,00.
 * Affiliate keeps setup − 50 on paid domains; 100% of setup on free.
 */
export const DOMAIN_SETUP_FEE_REAIS = 50;
export const DOMAIN_SETUP_FEE_CENTAVOS = 5_000;
export const SETUP_FLOOR_FREE_REAIS = 0;
export const SETUP_FLOOR_PAID_REAIS = DOMAIN_SETUP_FEE_REAIS;
/** Affiliate activation ceiling — Low Ticket up to R$ 1.000,00 */
export const SETUP_FEE_CAP_REAIS = 1_000;

/** Default setup examples for calculator / tools. */
export const DEFAULT_SETUP_FEE_FREE_REAIS = 0;
export const DEFAULT_SETUP_FEE_PAID_REAIS = 50;

/**
 * @deprecated Monthly is locked at R$70 — kept as alias for call sites.
 */
export const DEFAULT_MENSALIDADE_COBRADA_REAIS = PLATFORM_FLOOR_MENSAL_REAIS;

/** localStorage key for partner pricing prefs on /parceiros */
export const AFILIADO_PRICING_PREFS_KEY = "afiliado_pricing_prefs";

/** Affiliate domain type for setup pricing (maps to TipoDominio). */
export type AffiliateDomainType = "free" | "paid";

/** Quick Low Ticket presets shown after prévia creation / on Minhas Prévias. */
export const LOW_TICKET_SETUP_PRESETS: Record<
  AffiliateDomainType,
  ReadonlyArray<{ value: number; label: string }>
> = {
  free: [
    { value: 0, label: "R$0 Grátis" },
    { value: 97, label: "R$97" },
    { value: 197, label: "R$197" },
    { value: 500, label: "R$500" },
    { value: 800, label: "R$800" },
    { value: 1000, label: "R$1.000" },
  ],
  paid: [
    { value: 50, label: "R$50 piso" },
    { value: 197, label: "R$197" },
    { value: 500, label: "R$500" },
    { value: 800, label: "R$800" },
    { value: 1000, label: "R$1.000" },
  ],
};

/** Platform retention of the R$70 monthly fee (R$50). */
export const RETENCAO_MENSAL_PLATAFORMA_CENTAVOS = PLATFORM_SHARE_MENSAL_CENTAVOS;

/** Mensalidade is locked — always returns R$70. */
export function normalizeMensalidadeCobrada(_raw?: unknown): number {
  return PLATFORM_FLOOR_MENSAL_REAIS;
}

/** Setup fee floor: free ≥ 0, paid ≥ 50. */
export function setupFeeFloorReais(domainType: AffiliateDomainType): number {
  return domainType === "paid" ? SETUP_FLOOR_PAID_REAIS : SETUP_FLOOR_FREE_REAIS;
}

export function normalizeSetupFee(
  raw: unknown,
  domainType: AffiliateDomainType,
): number {
  const floor = setupFeeFloorReais(domainType);
  const n = Number(raw);
  if (!Number.isFinite(n)) return floor;
  const rounded = Math.round(n * 100) / 100;
  return Math.min(SETUP_FEE_CAP_REAIS, Math.max(floor, rounded));
}

/** Affiliate recurring profit is always R$20 (locked monthly). */
export function affiliateMonthlyProfitReais(_mensalidadeCobrada?: unknown): number {
  return COMISSAO_MENSAL_RECORRENTE_REAIS;
}

export function affiliateMonthlyProfitCentavos(
  _mensalidadeCobrada?: unknown,
): number {
  return COMISSAO_MENSAL_RECORRENTE_CENTAVOS;
}

/**
 * Free: affiliate keeps 100% of setup.
 * Paid: affiliate keeps setup − 50 (platform domain cost).
 */
export function affiliateSetupProfitReais(
  setupFee: unknown,
  domainType: AffiliateDomainType,
): number {
  const setup = normalizeSetupFee(setupFee, domainType);
  if (domainType === "paid") {
    return Math.max(0, setup - SETUP_FLOOR_PAID_REAIS);
  }
  return setup;
}

export function affiliateSetupProfitCentavos(
  setupFee: unknown,
  domainType: AffiliateDomainType,
): number {
  return Math.round(affiliateSetupProfitReais(setupFee, domainType) * 100);
}

/**
 * Day-0 charge = setup only (mensalidade R$70 starts after 30-day trial).
 * Free floor setup 0 → today R$0.
 * Paid floor setup 50 → today ≥ R$50.
 */
export function firstMonthPriceReais(
  setupFee: unknown,
  domainType: AffiliateDomainType,
): number {
  return normalizeSetupFee(setupFee, domainType);
}

/** Stripe subscription trial before first R$70 invoice. */
export const TRIAL_PERIOD_DAYS = 30;

export function parseAffiliateDomainType(raw: unknown): AffiliateDomainType {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (
    v === "free" ||
    v === "subdominio_gratis" ||
    v === "subdominio" ||
    v === "a"
  ) {
    return "free";
  }
  if (
    v === "paid" ||
    v === "dominio_proprio" ||
    v === "com_br" ||
    v === "b"
  ) {
    return "paid";
  }
  return "free";
}

export function domainTypeToTipoDominio(
  domainType: AffiliateDomainType,
): TipoDominio {
  return domainType === "free" ? "subdominio_gratis" : "dominio_proprio";
}

export function tipoDominioToDomainType(
  tipo: TipoDominio | string | null | undefined,
): AffiliateDomainType {
  return parseAffiliateDomainType(tipo);
}

export type AffiliatePricingSnapshot = {
  domainType: AffiliateDomainType;
  /** One-time setup / implantação fee in reais */
  setupFee: number;
  /** Locked mensalidade in reais (always 70) */
  customMonthlyPrice: number;
  /** Day-0 charge = setup only (R$70 deferred 30 days) */
  firstMonthPrice: number;
  /** Merchant monthly charge (70) */
  platformFloorReais: number;
  /** Platform keeps R$50 of every renewal */
  platformShareReais: number;
  /** Affiliate recurring profit (always R$20) */
  affiliateMonthlyProfit: number;
  /** Affiliate keeps this of the setup fee */
  affiliateSetupProfit: number;
  tipoDominio: TipoDominio;
  monthlyCentavos: number;
  firstMonthCentavos: number;
  setupFeeCentavos: number;
  /** Alias of setupFeeCentavos (Stripe one-time line) */
  domainFeeCentavos: number;
  /** Days before first R$70 invoice */
  trialPeriodDays: number;
};

export function resolveAffiliateCustomPricing(opts: {
  setupFee?: unknown;
  setup_fee?: unknown;
  /** @deprecated ignored — monthly locked at 70 */
  customMonthlyPrice?: unknown;
  custom_monthly_price?: unknown;
  domainType?: unknown;
  domain_type?: unknown;
}): AffiliatePricingSnapshot {
  const domainType = parseAffiliateDomainType(
    opts.domainType ?? opts.domain_type,
  );
  const setupRaw =
    opts.setupFee ??
    opts.setup_fee ??
    (domainType === "paid"
      ? DEFAULT_SETUP_FEE_PAID_REAIS
      : DEFAULT_SETUP_FEE_FREE_REAIS);
  const setupFee = normalizeSetupFee(setupRaw, domainType);
  const customMonthlyPrice = PLATFORM_FLOOR_MENSAL_REAIS;
  const firstMonthPrice = firstMonthPriceReais(setupFee, domainType);
  const affiliateMonthlyProfit = COMISSAO_MENSAL_RECORRENTE_REAIS;
  const affiliateSetupProfit = affiliateSetupProfitReais(setupFee, domainType);
  const setupFeeCentavos = Math.round(setupFee * 100);
  return {
    domainType,
    setupFee,
    customMonthlyPrice,
    firstMonthPrice,
    platformFloorReais: PLATFORM_FLOOR_MENSAL_REAIS,
    platformShareReais: PLATFORM_SHARE_MENSAL_REAIS,
    affiliateMonthlyProfit,
    affiliateSetupProfit,
    tipoDominio: domainTypeToTipoDominio(domainType),
    monthlyCentavos: PRECO_MENSAL_CENTAVOS,
    firstMonthCentavos: Math.round(firstMonthPrice * 100),
    setupFeeCentavos,
    domainFeeCentavos: setupFeeCentavos,
    trialPeriodDays: TRIAL_PERIOD_DAYS,
  };
}

/**
 * Official direct lojista pricing (Home / no affiliate ref).
 * Ignores partner-adjustable implant — always R$300 subdomain or R$400 domain.
 */
export function resolveOfficialDirectPricing(opts: {
  domainType?: unknown;
  domain_type?: unknown;
}): AffiliatePricingSnapshot {
  const domainType = parseAffiliateDomainType(
    opts.domainType ?? opts.domain_type,
  );
  const setupFee =
    domainType === "paid"
      ? OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS
      : OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS;
  return resolveAffiliateCustomPricing({
    domainType,
    setupFee,
  });
}

/** Merchant-facing activation chip (prévia CTA / sticky bar). */
export function formatAffiliateActivationPriceLabel(
  pricing: AffiliatePricingSnapshot,
): string {
  if (pricing.domainType === "free" && pricing.setupFee <= 0) {
    return "R$ 0 Grátis";
  }
  if (
    pricing.domainType === "paid" &&
    Math.round(pricing.setupFee * 100) === SETUP_FLOOR_PAID_REAIS * 100
  ) {
    return "R$ 50 domínio incluso";
  }
  return formatBRLFromCentavos(pricing.setupFeeCentavos);
}

export function formatAffiliatePricingWhatsApp(
  pricing: AffiliatePricingSnapshot,
): string {
  const mensal = formatBRLFromCentavos(pricing.monthlyCentavos);
  const dias = pricing.trialPeriodDays || TRIAL_PERIOD_DAYS;
  if (pricing.setupFee <= 0) {
    return pricing.domainType === "paid"
      ? `hoje só a criação do site (R$ 50 domínio incluso); ${mensal}/mês começa após ${dias} dias · 0% por pedido`
      : `hoje só a criação do site (R$ 0 Grátis no endereço gratuito); ${mensal}/mês começa após ${dias} dias · 0% por pedido`;
  }
  const setup = formatBRLFromCentavos(pricing.setupFeeCentavos);
  if (
    pricing.domainType === "paid" &&
    Math.round(pricing.setupFee * 100) === SETUP_FLOOR_PAID_REAIS * 100
  ) {
    return `hoje só a criação do site (R$ 50 domínio incluso); ${mensal}/mês começa após ${dias} dias · 0% por pedido`;
  }
  if (pricing.domainType === "paid") {
    return `hoje só a criação do site (${setup} de implantação · domínio .com.br); ${mensal}/mês começa após ${dias} dias · 0% por pedido`;
  }
  return `hoje só a criação do site (${setup} de implantação no endereço gratuito); ${mensal}/mês começa após ${dias} dias · 0% por pedido`;
}

export type AfiliadoPricingPrefs = {
  domainType: AffiliateDomainType;
  setupFee: number;
  /** @deprecated always 70 — kept for older localStorage readers */
  customMonthlyPrice: number;
};

export function readAfiliadoPricingPrefsClient(): AfiliadoPricingPrefs {
  const fallbackDomain: AffiliateDomainType = "free";
  const fallback: AfiliadoPricingPrefs = {
    domainType: fallbackDomain,
    setupFee: DEFAULT_SETUP_FEE_FREE_REAIS,
    customMonthlyPrice: PLATFORM_FLOOR_MENSAL_REAIS,
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(AFILIADO_PRICING_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AfiliadoPricingPrefs> & {
      customMonthlyPrice?: number;
    };
    const domainType = parseAffiliateDomainType(parsed.domainType);
    const setupFee = normalizeSetupFee(
      parsed.setupFee ?? setupFeeFloorReais(domainType),
      domainType,
    );
    return {
      domainType,
      setupFee,
      customMonthlyPrice: PLATFORM_FLOOR_MENSAL_REAIS,
    };
  } catch {
    return fallback;
  }
}

export function persistAfiliadoPricingPrefsClient(
  prefs: Partial<AfiliadoPricingPrefs>,
): AfiliadoPricingPrefs {
  const current = readAfiliadoPricingPrefsClient();
  const domainType = parseAffiliateDomainType(
    prefs.domainType ?? current.domainType,
  );
  const next: AfiliadoPricingPrefs = {
    domainType,
    setupFee: normalizeSetupFee(
      prefs.setupFee ?? current.setupFee,
      domainType,
    ),
    customMonthlyPrice: PLATFORM_FLOOR_MENSAL_REAIS,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        AFILIADO_PRICING_PREFS_KEY,
        JSON.stringify(next),
      );
    } catch {
      /* private mode */
    }
  }
  return next;
}

/** Partners career VIP 1–7 — visual status only. No cash or extra commission. */
export type VipNivelId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type VipNivel = {
  id: VipNivelId;
  nome: string;
  metal: string;
  /** Inclusive minimum activated sales to unlock this level */
  minVendas: number;
  /** Exclusive upper bound; null = open-ended (Tier VII) */
  maxVendas: number | null;
  comissaoCentavos: number;
  recompensa: string;
  accent: string;
};

export const VIP_NIVEIS: readonly VipNivel[] = [
  {
    id: 1,
    nome: "VIP 1",
    metal: "Associate",
    minVendas: 0,
    maxVendas: 5,
    comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
    recompensa: "Selo Oficial no Ranking",
    accent: "#6B7280",
  },
  {
    id: 2,
    nome: "VIP 2",
    metal: "Senior Associate",
    minVendas: 5,
    maxVendas: 15,
    comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
    recompensa: "Patente Desbloqueada",
    accent: "#B87333",
  },
  {
    id: 3,
    nome: "VIP 3",
    metal: "Executive",
    minVendas: 15,
    maxVendas: 30,
    comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
    recompensa: "Destaque de Elite na Temporada",
    accent: "#8E9AAF",
  },
  {
    id: 4,
    nome: "VIP 4",
    metal: "Director",
    minVendas: 30,
    maxVendas: 60,
    comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
    recompensa: "Emblema de Director",
    accent: "#C9A227",
  },
  {
    id: 5,
    nome: "VIP 5",
    metal: "Managing Director",
    minVendas: 60,
    maxVendas: 120,
    comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
    recompensa: "Patente de Managing Director",
    accent: "#7B8CDE",
  },
  {
    id: 6,
    nome: "VIP 6",
    metal: "Senior Partner",
    minVendas: 120,
    maxVendas: 250,
    comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
    recompensa: "Selo Senior Partner",
    accent: "#059669",
  },
  {
    id: 7,
    nome: "VIP 7",
    metal: "Black Chairman",
    minVendas: 250,
    maxVendas: null,
    comissaoCentavos: COMISSAO_AFILIADO_CENTAVOS,
    recompensa: "Coroa Black Chairman",
    accent: "#1C1917",
  },
] as const;

/** Visual banner tokens per VIP level — distinct gradients, not shared blue. */
export type VipBannerStyle = {
  gradient: string;
  accent: string;
  /** Soft wash for chips / progress bars */
  accentSoft: string;
  label: string;
  textOnBanner: string;
  mutedOnBanner: string;
  icon: "hexagon" | "shield" | "medal" | "star" | "gem" | "leaf" | "crown";
};

const VIP_BANNER_STYLES: Record<VipNivelId, VipBannerStyle> = {
  1: {
    label: "Graphite",
    accent: "#6B7280",
    accentSoft: "rgba(107,114,128,0.16)",
    gradient:
      "linear-gradient(135deg, #3F3F46 0%, #52525B 42%, #71717A 72%, #A1A1AA 100%)",
    textOnBanner: "#FAFAFA",
    mutedOnBanner: "rgba(250,250,250,0.68)",
    icon: "hexagon",
  },
  2: {
    label: "Bronze",
    accent: "#B87333",
    accentSoft: "rgba(184,115,51,0.18)",
    gradient:
      "linear-gradient(135deg, #5C3A1E 0%, #8B5A2B 38%, #C48A4A 70%, #E8C39E 100%)",
    textOnBanner: "#FFF8F1",
    mutedOnBanner: "rgba(255,248,241,0.7)",
    icon: "shield",
  },
  3: {
    label: "Silver",
    accent: "#8E9AAF",
    accentSoft: "rgba(142,154,175,0.2)",
    gradient:
      "linear-gradient(135deg, #4B5563 0%, #6B7280 28%, #9CA3AF 58%, #E5E7EB 88%, #F8FAFC 100%)",
    textOnBanner: "#111827",
    mutedOnBanner: "rgba(17,24,39,0.58)",
    icon: "medal",
  },
  4: {
    label: "Gold",
    accent: "#C9A227",
    accentSoft: "rgba(201,162,39,0.2)",
    gradient:
      "linear-gradient(135deg, #7A5A10 0%, #B8860B 36%, #E0B84A 68%, #F5E6A8 100%)",
    textOnBanner: "#1C1408",
    mutedOnBanner: "rgba(28,20,8,0.62)",
    icon: "star",
  },
  5: {
    label: "Platinum",
    accent: "#7B8CDE",
    accentSoft: "rgba(123,140,222,0.2)",
    gradient:
      "linear-gradient(135deg, #2A3348 0%, #4A5568 32%, #8B9DC3 62%, #D7DEEA 88%, #F4F7FB 100%)",
    textOnBanner: "#0F172A",
    mutedOnBanner: "rgba(15,23,42,0.58)",
    icon: "gem",
  },
  6: {
    label: "Emerald",
    accent: "#059669",
    accentSoft: "rgba(5,150,105,0.18)",
    gradient:
      "linear-gradient(135deg, #064E3B 0%, #047857 40%, #10B981 72%, #A7F3D0 100%)",
    textOnBanner: "#ECFDF5",
    mutedOnBanner: "rgba(236,253,245,0.7)",
    icon: "leaf",
  },
  7: {
    label: "Obsidian",
    accent: "#1C1917",
    accentSoft: "rgba(28,25,23,0.2)",
    gradient:
      "linear-gradient(135deg, #0A0A0B 0%, #1C1917 38%, #292524 68%, #44403C 100%)",
    textOnBanner: "#FAFAF9",
    mutedOnBanner: "rgba(250,250,249,0.62)",
    icon: "crown",
  },
};

export function normalizeVipNivelId(raw: unknown): VipNivelId {
  const n = Math.min(7, Math.max(1, Math.round(Number(raw) || 1)));
  return n as VipNivelId;
}

/** CSS/visual tokens for VIP 1–7 banners, badges, and chat chips. */
export function vipBannerStyle(nivelId: unknown): VipBannerStyle {
  return VIP_BANNER_STYLES[normalizeVipNivelId(nivelId)];
}

/** Dynamic 4K mesh theme tokens for VIP 1–7 (parceiros / badges). */
export type VipMeshTheme = {
  gradient: string;
  meshCss: string;
  glow: string;
  pinNeon: string;
};

const VIP_MESH_THEMES: Record<VipNivelId, VipMeshTheme> = {
  1: {
    gradient: VIP_BANNER_STYLES[1].gradient,
    meshCss:
      "repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0 1px, transparent 1px 18px), repeating-linear-gradient(90deg, rgba(255,255,255,0.05) 0 1px, transparent 1px 18px)",
    glow: "rgba(161,161,170,0.35)",
    pinNeon: "#A1A1AA",
  },
  2: {
    gradient: VIP_BANNER_STYLES[2].gradient,
    meshCss:
      "repeating-linear-gradient(25deg, rgba(255,220,180,0.12) 0 2px, transparent 2px 16px), radial-gradient(circle at 20% 30%, rgba(255,200,140,0.25), transparent 55%)",
    glow: "rgba(196,138,74,0.4)",
    pinNeon: "#E8C39E",
  },
  3: {
    gradient: VIP_BANNER_STYLES[3].gradient,
    meshCss:
      "repeating-linear-gradient(135deg, rgba(255,255,255,0.18) 0 1px, transparent 1px 14px), radial-gradient(circle at 80% 20%, rgba(248,250,252,0.55), transparent 50%)",
    glow: "rgba(229,231,235,0.55)",
    pinNeon: "#E5E7EB",
  },
  4: {
    gradient: VIP_BANNER_STYLES[4].gradient,
    meshCss:
      "repeating-linear-gradient(45deg, rgba(255,236,160,0.16) 0 2px, transparent 2px 15px), radial-gradient(circle at 30% 70%, rgba(245,230,168,0.35), transparent 55%)",
    glow: "rgba(224,184,74,0.45)",
    pinNeon: "#F5E6A8",
  },
  5: {
    gradient: VIP_BANNER_STYLES[5].gradient,
    meshCss:
      "repeating-linear-gradient(60deg, rgba(215,222,234,0.2) 0 1px, transparent 1px 12px), radial-gradient(circle at 70% 40%, rgba(244,247,251,0.45), transparent 50%)",
    glow: "rgba(139,157,195,0.45)",
    pinNeon: "#D7DEEA",
  },
  6: {
    gradient: VIP_BANNER_STYLES[6].gradient,
    meshCss:
      "repeating-linear-gradient(0deg, rgba(167,243,208,0.14) 0 1px, transparent 1px 14px), radial-gradient(circle at 50% 0%, rgba(16,185,129,0.35), transparent 60%)",
    glow: "rgba(16,185,129,0.5)",
    pinNeon: "#34D399",
  },
  7: {
    gradient: VIP_BANNER_STYLES[7].gradient,
    meshCss:
      "repeating-linear-gradient(90deg, rgba(255,255,255,0.06) 0 1px, transparent 1px 10px), radial-gradient(circle at 50% 50%, rgba(68,64,60,0.55), transparent 65%)",
    glow: "rgba(250,250,249,0.25)",
    pinNeon: "#FAFAF9",
  },
};

export function vipMeshTheme(nivelId: unknown): VipMeshTheme {
  return VIP_MESH_THEMES[normalizeVipNivelId(nivelId)];
}

/** VIP levels pay no cash bonus. Kept so older callers sum to zero. */
export const VIP_BONUS_CENTAVOS: Record<VipNivelId, number | null> = {
  1: null,
  2: null,
  3: null,
  4: null,
  5: null,
  6: null,
  7: null,
};

/** Quarterly ranking prizes (Top 1–3) — Premiação Trimestral */
export const PODIO_PREMIOS = [
  { posicao: 1 as const, label: "1º lugar", premioCentavos: 300_000 },
  { posicao: 2 as const, label: "2º lugar", premioCentavos: 150_000 },
  { posicao: 3 as const, label: "3º lugar", premioCentavos: 75_000 },
] as const;

/** Badge + rewards notice + empty-state (pt-BR exact). */
export const RANKING_PREMIACAO_BADGE = "🏆 Premiação Trimestral";
export const RANKING_PREMIACAO_COPY =
  "1º R$ 3.000 · 2º R$ 1.500 · 3º R$ 750";
export const RANKING_EMPTY_STATE_PT =
  "Nenhum parceiro no pódio deste trimestre ainda — faça sua primeira venda e conquiste o 1º lugar do ranking!";

/** Calendar quarter start (local) for ranking aggregation. */
export function startOfCurrentQuarter(now: Date = new Date()): Date {
  const d = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** e.g. "1º trimestre de 2026" */
export function labelTrimestreAtual(now: Date = new Date()): string {
  const q = Math.floor(now.getMonth() / 3) + 1;
  return `${q}º trimestre de ${now.getFullYear()}`;
}

export type VipProgresso = {
  nivel: VipNivel;
  vendasAtivadas: number;
  proximo: VipNivel | null;
  vendasParaProximo: number | null;
  progressoPct: number;
  niveisDesbloqueados: VipNivelId[];
  niveisPendentesResgate: VipNivelId[];
};

export type VipResgateRecord = {
  nivel: VipNivelId;
  resgatado_em: string;
  status: "solicitado" | "pago";
};

export type RankingAfiliadoRow = {
  posicao: number;
  codigo: string;
  nome: string;
  cidade: string;
  vipNivel: VipNivelId;
  vipLabel: string;
  sitesVendidos: number;
  faturamentoCentavos: number;
  faturamentoLabel: string;
  isYou: boolean;
};

export function resolveVipNivel(vendasAtivadas: number): VipNivel {
  const n = Math.max(0, Math.floor(Number(vendasAtivadas) || 0));
  let current = VIP_NIVEIS[0];
  for (const nivel of VIP_NIVEIS) {
    if (n >= nivel.minVendas) current = nivel;
  }
  return current;
}

/** Level-up does not change commission. Sales pay the defined activation + R$20/mês. */
export function comissaoCentavosParaVendas(_vendasAtivadas: number): number {
  return COMISSAO_AFILIADO_CENTAVOS;
}

export function vipNiveisDesbloqueados(vendasAtivadas: number): VipNivelId[] {
  const n = Math.max(0, Math.floor(Number(vendasAtivadas) || 0));
  return VIP_NIVEIS.filter((v) => n >= v.minVendas).map((v) => v.id);
}

export function buildVipProgresso(
  vendasAtivadas: number,
  resgates: VipResgateRecord[] = [],
): VipProgresso {
  const nivel = resolveVipNivel(vendasAtivadas);
  const idx = VIP_NIVEIS.findIndex((v) => v.id === nivel.id);
  const proximo = idx >= 0 && idx < VIP_NIVEIS.length - 1 ? VIP_NIVEIS[idx + 1] : null;
  const desbloqueados = vipNiveisDesbloqueados(vendasAtivadas);
  const resgatados = new Set(resgates.map((r) => r.nivel));
  // VIP1 Kit Pro unlocks at start — treat as claimable once, then persist.
  const niveisPendentesResgate = desbloqueados.filter((id) => !resgatados.has(id));

  let vendasParaProximo: number | null = null;
  let progressoPct = 100;
  if (proximo) {
    const span = Math.max(1, proximo.minVendas - nivel.minVendas);
    const done = Math.max(0, vendasAtivadas - nivel.minVendas);
    progressoPct = Math.min(100, Math.round((done / span) * 100));
    vendasParaProximo = Math.max(0, proximo.minVendas - vendasAtivadas);
  }

  return {
    nivel,
    vendasAtivadas: Math.max(0, Math.floor(Number(vendasAtivadas) || 0)),
    proximo,
    vendasParaProximo,
    progressoPct,
    niveisDesbloqueados: desbloqueados,
    niveisPendentesResgate,
  };
}

export function parseVipResgates(raw: unknown): VipResgateRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: VipResgateRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const nivel = Number(row.nivel);
    if (!Number.isInteger(nivel) || nivel < 1 || nivel > 7) continue;
    const status =
      String(row.status || "solicitado").toLowerCase() === "pago"
        ? "pago"
        : "solicitado";
    const resgatado_em = String(row.resgatado_em || new Date().toISOString());
    out.push({
      nivel: nivel as VipNivelId,
      resgatado_em,
      status,
    });
  }
  return out;
}

export type PixTipo = "cpf" | "email" | "telefone" | "aleatoria";

export type ComissaoStatus =
  | "pendente"
  | "em_liberacao"
  | "pendente_garantia"
  | "liberado"
  | "solicitado"
  | "pago";

export type PartnerCommissionStatus =
  | "pendente_garantia"
  | "liberado"
  | "solicitado"
  | "pago"
  | "cancelado";

export type PartnerCommissionHistoryItem = {
  id: string;
  invoice_id: string;
  ref_code: string;
  site_id: string;
  valor_centavos: number;
  status: PartnerCommissionStatus;
  commission_type?: PartnerCommissionType;
  net_affiliate_commission_cents?: number;
  source_ref_code?: string;
  created_at?: string;
  available_at?: string;
  valor_bruto_centavos?: number;
  taxa_stripe_centavos?: number;
  /** True when available_at <= now (withdrawable if still liberado/pendente_garantia). */
  disponivel: boolean;
  /** Badge label: countdown or "Disponível". */
  badge_label: string;
  /** amber = em liberação; emerald = disponível. */
  badge_tone: "amber" | "emerald" | "blue" | "slate";
};

export type ExtratoRedeEntry = {
  tipo: "bonus_indicacao" | "saque_rede" | string;
  descricao: string;
  valor_centavos: number;
  site_id?: string;
  indicado_codigo?: string;
  indicado_user_id?: string;
  created_at: string;
};

export type AfiliadoConvidadoRow = {
  codigo: string;
  label: string;
  created_label: string;
  vendas_ativadas: number;
};

export type AfiliadoRecord = {
  id: string;
  user_id: string;
  codigo: string;
  email: string;
  pix_tipo: PixTipo | "";
  pix_chave: string;
  nome?: string;
  sobrenome?: string;
  avatar_url?: string;
  bio_curta?: string;
  cidade_estado?: string;
  whatsapp?: string;
  indicado_por_codigo?: string;
  indicado_por_user_id?: string;
  /** Canonical 1-level referrer code (sync with indicado_por_codigo). */
  referred_by?: string;
  ganhos_rede?: number;
  extrato_rede?: ExtratoRedeEntry[];
  created_at?: string;
  updated_at?: string;
};

/** Display "Nome Sobrenome" from profile fields or a fallback. */
export function displayNomeAfiliado(
  a: Pick<AfiliadoRecord, "nome" | "sobrenome" | "email" | "codigo"> | null | undefined,
  fallback = "Parceiro",
): string {
  const nome = String(a?.nome || "").trim();
  const sobrenome = String(a?.sobrenome || "").trim();
  const full = [nome, sobrenome].filter(Boolean).join(" ").trim();
  if (full) return full;
  const email = String(a?.email || "").trim();
  if (email.includes("@")) return email.split("@")[0] || fallback;
  const codigo = String(a?.codigo || "").trim();
  return codigo || fallback;
}

export function iniciaisNome(nome: string): string {
  const parts = String(nome || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

export type AfiliadoSaqueRecord = {
  id: string;
  afiliado_id: string;
  user_id: string;
  codigo: string;
  valor_centavos: number;
  pix_tipo: PixTipo | "";
  pix_chave: string;
  status: "solicitado" | "pago" | "cancelado";
  created_at?: string;
};

export type AfiliadoClienteRow = {
  id: string;
  nome_empresa: string;
  dominio: string;
  status_pagamento: string;
  comissao_status: ComissaoStatus;
  comissao_centavos: number;
  comissao_bruta_centavos?: number;
  comissao_taxa_stripe_centavos?: number;
  comissao_disponivel_em?: string;
  created_label: string;
};

export function normalizeAfiliadoCodigo(raw: unknown): string {
  const v = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 32);
  return v;
}

export function isAfiliadoCodigoAtivo(codigo: string): boolean {
  return normalizeAfiliadoCodigo(codigo).length >= 3;
}

/** Generate exclusive partner code, e.g. PARCEIRO-A7K2 */
export function gerarCodigoAfiliado(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `PARCEIRO-${suffix}`;
}

export function pricingForAfiliadoRef(
  ref: string | null | undefined,
  vendasAtivadasDoParceiro = 0,
  tipoDominio: TipoDominio = "dominio_proprio",
): {
  afiliadoAtivo: boolean;
  tipoDominio: TipoDominio;
  ativacaoCentavos: number;
  mensalCentavos: number;
  comissaoCentavos: number;
  retencaoPlataformaCentavos: number;
  vipNivel: VipNivel | null;
  ativacaoLabel: string;
  ativacaoDescricao: string;
  checkoutSubmitMessage: string;
  bannerHtmlParts: { preco: string; detalhe: string };
} {
  const codigo = normalizeAfiliadoCodigo(ref);
  const afiliadoAtivo = isAfiliadoCodigoAtivo(codigo);
  const tipo: TipoDominio =
    tipoDominio === "subdominio_gratis" ? "subdominio_gratis" : "dominio_proprio";

  if (afiliadoAtivo) {
    const vip = resolveVipNivel(vendasAtivadasDoParceiro);

    if (tipo === "subdominio_gratis") {
      const ativacaoCentavos = PISO_ATIVACAO_SUBDOMINIO_CENTAVOS;
      const retencaoPlataformaCentavos = RETENCAO_SUBDOMINIO_CENTAVOS;
      const comissaoCentavos = COMISSAO_SUBDOMINIO_PISO_CENTAVOS;
      const preco = formatBRLFromCentavos(ativacaoCentavos);
      const lucro = formatBRLFromCentavos(comissaoCentavos);
      return {
        afiliadoAtivo: true,
        tipoDominio: tipo,
        ativacaoCentavos,
        mensalCentavos: PRECO_MENSAL_CENTAVOS,
        comissaoCentavos,
        retencaoPlataformaCentavos,
        vipNivel: vip,
        ativacaoLabel:
          "Ativação + Endereço Gratuito Incluso (sualoja.mynewstore.com.br) + SSL",
        ativacaoDescricao: `Via parceiro (${vip.nome}): ativação ${preco} no endereço gratuito da loja (plataforma retém R$ 15; você ${lucro}) e ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias (você ganha ${formatBRLFromCentavos(COMISSAO_MENSAL_RECORRENTE_CENTAVOS)}/mês enquanto a loja estiver ativa).`,
        checkoutSubmitMessage: `Hoje você paga ${preco} (ativação + endereço gratuito incluso + SSL). + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias no cartão.`,
        bannerHtmlParts: {
          preco,
          detalhe: `Endereço Gratuito Incluso (*.mynewstore.com.br) + SSL · + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias`,
        },
      };
    }

    // Domínio .com.br: flat base commission + R$50 retention. VIP does not raise it.
    const retencaoPlataformaCentavos = RETENCAO_DOMINIO_PROPRIO_CENTAVOS;
    const comissaoCentavos = Math.max(
      COMISSAO_DOMINIO_PROPRIO_PISO_CENTAVOS,
      COMISSAO_AFILIADO_CENTAVOS,
    );
    const ativacaoCentavos = Math.max(
      PISO_ATIVACAO_DOMINIO_PROPRIO_CENTAVOS,
      comissaoCentavos + retencaoPlataformaCentavos,
    );
    const preco = formatBRLFromCentavos(ativacaoCentavos);
    const comissaoLabel = formatBRLFromCentavos(comissaoCentavos);
    return {
      afiliadoAtivo: true,
      tipoDominio: tipo,
      ativacaoCentavos,
      mensalCentavos: PRECO_MENSAL_CENTAVOS,
      comissaoCentavos,
      retencaoPlataformaCentavos,
      vipNivel: vip,
      ativacaoLabel:
        "Ativação + Domínio Oficial Exclusivo .com.br (1º Ano) + Suporte",
      ativacaoDescricao: `Via parceiro (${vip.nome}): ativação ${preco} (domínio .com.br + taxas + comissão ${comissaoLabel}) e ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias (você ganha ${formatBRLFromCentavos(COMISSAO_MENSAL_RECORRENTE_CENTAVOS)}/mês eterno por loja ativa). Piso R$ 120.`,
      checkoutSubmitMessage: `Hoje você paga ${preco} (Ativação + Domínio .com.br 1º ano + Suporte). + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias no cartão.`,
      bannerHtmlParts: {
        preco,
        detalhe: `Domínio Oficial Exclusivo .com.br (1º Ano) + Suporte · + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias`,
      },
    };
  }

  if (tipo === "subdominio_gratis") {
    const ativacaoCentavos = OFFICIAL_DIRECT_SETUP_SUBDOMAIN_CENTAVOS;
    const preco = formatBRLFromCentavos(ativacaoCentavos);
    return {
      afiliadoAtivo: false,
      tipoDominio: tipo,
      ativacaoCentavos,
      mensalCentavos: PRECO_MENSAL_CENTAVOS,
      comissaoCentavos: 0,
      retencaoPlataformaCentavos: RETENCAO_SUBDOMINIO_CENTAVOS,
      vipNivel: null,
      ativacaoLabel: "Ativação + endereço grátis incluso",
      ativacaoDescricao: `Ativação ${preco} no endereço gratuito da loja (SSL incluso) e + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias.`,
      checkoutSubmitMessage: `Hoje você paga ${preco} (ativação + endereço gratuito). + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias no cartão.`,
      bannerHtmlParts: {
        preco,
        detalhe: `Endereço grátis *.mynewstore.com.br + SSL · + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias`,
      },
    };
  }

  const precoDireto = formatBRLFromCentavos(PRECO_ATIVACAO_DIRETO_CENTAVOS);
  return {
    afiliadoAtivo: false,
    tipoDominio: tipo,
    ativacaoCentavos: PRECO_ATIVACAO_DIRETO_CENTAVOS,
    mensalCentavos: PRECO_MENSAL_CENTAVOS,
    comissaoCentavos: 0,
    retencaoPlataformaCentavos: RETENCAO_DOMINIO_PROPRIO_CENTAVOS,
    vipNivel: null,
    ativacaoLabel: "Ativação + registro do domínio",
    ativacaoDescricao: `Ativação ${precoDireto} (domínio .com.br incluso) e + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias.`,
    checkoutSubmitMessage: `Hoje você paga ${precoDireto} (ativação + domínio). + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias no cartão.`,
    bannerHtmlParts: {
      preco: precoDireto,
      detalhe: `Registro do domínio · + ${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês após 30 dias`,
    },
  };
}

export function formatBRLFromCentavos(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function parsePixTipo(raw: unknown): PixTipo | "" {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "cpf" || v === "email" || v === "telefone" || v === "aleatoria") {
    return v;
  }
  return "";
}

export function parseComissaoStatus(raw: unknown): ComissaoStatus {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (
    v === "liberado" ||
    v === "solicitado" ||
    v === "pago" ||
    v === "pendente" ||
    v === "pendente_garantia" ||
    v === "em_liberacao"
  ) {
    return v;
  }
  return "pendente";
}

export function parsePartnerCommissionStatus(
  raw: unknown,
): PartnerCommissionStatus {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (
    v === "pendente_garantia" ||
    v === "liberado" ||
    v === "solicitado" ||
    v === "pago" ||
    v === "cancelado"
  ) {
    return v;
  }
  return "pendente_garantia";
}

/** Browser: read affiliate ref from localStorage, then cookie. */
export function readAfiliadoRefClient(): string {
  if (typeof window === "undefined") return "";
  try {
    const fromLs = normalizeAfiliadoCodigo(
      window.localStorage.getItem(AFILIADO_REF_KEY),
    );
    if (isAfiliadoCodigoAtivo(fromLs)) return fromLs;
  } catch {
    /* private mode */
  }
  try {
    const match = document.cookie
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${AFILIADO_REF_KEY}=`));
    if (match) {
      const value = normalizeAfiliadoCodigo(
        decodeURIComponent(match.split("=").slice(1).join("=")),
      );
      if (isAfiliadoCodigoAtivo(value)) return value;
    }
  } catch {
    /* ignore */
  }
  return "";
}

/** Browser: persist affiliate ref for 30 days (localStorage + cookie). */
export function persistAfiliadoRefClient(raw: string): string {
  const codigo = normalizeAfiliadoCodigo(raw);
  if (!isAfiliadoCodigoAtivo(codigo) || typeof window === "undefined") {
    return "";
  }
  try {
    window.localStorage.setItem(AFILIADO_REF_KEY, codigo);
  } catch {
    /* ignore */
  }
  try {
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${AFILIADO_REF_KEY}=${encodeURIComponent(codigo)}; Path=/; Max-Age=${AFILIADO_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
  return codigo;
}

/** Browser: read partner-invite code from localStorage, then cookie. */
export function readConviteParceiroClient(): string {
  if (typeof window === "undefined") return "";
  try {
    const fromLs = normalizeAfiliadoCodigo(
      window.localStorage.getItem(CONVITE_PARCEIRO_KEY),
    );
    if (isAfiliadoCodigoAtivo(fromLs)) return fromLs;
  } catch {
    /* private mode */
  }
  try {
    const match = document.cookie
      .split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${CONVITE_PARCEIRO_KEY}=`));
    if (match) {
      const value = normalizeAfiliadoCodigo(
        decodeURIComponent(match.split("=").slice(1).join("=")),
      );
      if (isAfiliadoCodigoAtivo(value)) return value;
    }
  } catch {
    /* ignore */
  }
  return "";
}

/** Browser: persist partner-invite code for 30 days (localStorage + cookie). */
export function persistConviteParceiroClient(raw: string): string {
  const codigo = normalizeAfiliadoCodigo(raw);
  if (!isAfiliadoCodigoAtivo(codigo) || typeof window === "undefined") {
    return "";
  }
  try {
    window.localStorage.setItem(CONVITE_PARCEIRO_KEY, codigo);
  } catch {
    /* ignore */
  }
  try {
    const secure =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${CONVITE_PARCEIRO_KEY}=${encodeURIComponent(codigo)}; Path=/; Max-Age=${AFILIADO_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
  return codigo;
}

/** Mask email or name for the invited-partners list. */
export function mascararParceiroLabel(raw: unknown): string {
  const s = String(raw || "").trim();
  if (!s) return "Parceiro •••";
  if (s.includes("@")) {
    const [user, domain] = s.split("@");
    const u = user || "?";
    const visible = u.slice(0, Math.min(2, u.length));
    return `${visible}***@${domain || "•••"}`;
  }
  if (s.length <= 2) return `${s[0] || "•"}***`;
  return `${s.slice(0, 2)}***`;
}

export function parseExtratoRede(raw: unknown): ExtratoRedeEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: ExtratoRedeEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const valor = Number(row.valor_centavos);
    if (!Number.isFinite(valor)) continue;
    out.push({
      tipo: String(row.tipo || "bonus_indicacao"),
      descricao: String(row.descricao || "Bônus de Indicação"),
      valor_centavos: Math.round(valor),
      site_id: row.site_id ? String(row.site_id) : undefined,
      indicado_codigo: row.indicado_codigo
        ? normalizeAfiliadoCodigo(row.indicado_codigo)
        : undefined,
      indicado_user_id: row.indicado_user_id
        ? String(row.indicado_user_id)
        : undefined,
      created_at: String(row.created_at || new Date().toISOString()),
    });
  }
  return out;
}

/** @deprecated Prefer SCRIPTS_VENDA_OFICIAIS in treinamento-parceiros.ts */
export const SCRIPTS_VENDA = [
  {
    id: "presencial",
    titulo: "Script 1 — Presencial (balcão / visita)",
    texto: `Olá! Sou parceiro MYN — a gente monta o site ou a loja online do seu negócio em minutos, com fotos 4K e visual profissional.

Você escolhe o visual, eu mostro a prévia agora no celular e te mando o link. Se gostar, ativa com cartão:

• Subdomínio: R$ 50 hoje
• Domínio .com.br: R$ 100 hoje
• Depois: R$ 70/mês só após 30 dias (hospedagem, suporte e todas as atualizações)

Pix direto na sua conta · 0% de comissão por pedido · entrega Uber ou a sua própria.

Quer que eu monte a prévia com o nome da sua empresa agora?`,
  },
  {
    id: "whatsapp",
    titulo: "Script 2 — WhatsApp (primeira mensagem)",
    texto: `Oi! Tudo bem?
Sou parceiro MYN e monto sites/lojas digitais pra negócios locais — com fotos 4K e Pix sem comissão.

Em poucos minutos crio uma prévia com o nome da sua empresa. Se curtir, ativa assim:
• R$ 50 (subdomínio) ou R$ 100 (.com.br) hoje
• R$ 70/mês só depois de 30 dias
• 0% por pedido · Pix direto · Uber ou entrega própria

Posso montar a prévia agora e te mandar o link? É só me passar:
1) Nome do negócio
2) WhatsApp de atendimento
3) Cidade`,
  },
  {
    id: "followup",
    titulo: "Script 3 — Follow-up 24h",
    texto: `Oi [Nome]! Ontem te mandei a prévia de [Loja]. Deu pra ver no celular?

Se quiser, ajusto as cores com a logo de vocês hoje ainda. Resumo rápido:
• Hoje só a criação: R$ 50 ou R$ 100
• R$ 70/mês só após 30 dias (hospedagem + suporte + atualizações)
• 0% por pedido · Pix direto · Uber ou entrega própria

Link de novo: [LINK DA PRÉVIA]

Qualquer dúvida é só responder aqui.`,
  },
  {
    id: "objecao-ifood",
    titulo: "Script 4 — Objeção Apps de Entrega Tradicionais",
    texto: `Entendo — Apps de Entrega Tradicionais trazem cliente novo. A ideia não é desligar esses apps.

No MYN você mantém a captação e soma o canal próprio (site + WhatsApp + Pix):
• Nos Apps de Entrega Tradicionais a comissão costuma ficar perto de 27% por pedido
• No canal próprio MYN: 0% de comissão · Pix direto na sua conta na hora
• Diferente de Cardápios Antigos / Engessados: 100% pelo celular em 2 minutos, vitrine 4K + IA nas fotos
• Cardápio 10% mais barato + cartãozinho na sacola → o cliente pede de novo pelo seu WhatsApp

Hoje paga só a criação (R$ 50 ou R$ 100). R$ 70/mês só após 30 dias de carência. Delivery + agenda + domínio .com.br no Google.

Quer ver a conta com a prévia do seu negócio no celular?`,
  },
  {
    id: "reels",
    titulo: "Script 5 — Reels / TikTok",
    texto: `Seu negócio ainda sem site ou cardápio digital?

Eu sou parceiro MYN: monto a prévia em minutos, com fotos 4K.
Ativação R$ 50 (subdomínio) ou R$ 100 (.com.br) + R$ 70/mês só depois de 30 dias.
Zero taxa por pedido. Pix direto. Entrega Uber ou própria.

Comenta “QUERO” ou chama no link da bio que eu monto a sua prévia agora e te mando no WhatsApp.`,
  },
  {
    id: "fechamento-cartaozinho",
    titulo: "Script 6 — Fechamento Cartãozinho (Operação Resgate)",
    texto: `Olha só a conta: Apps de Entrega Tradicionais costumam ficar perto de 27% por pedido. Cardápios Antigos / Engessados exigem PC, visual genérico e planos caros.

No MYN você mantém a captação dos apps e soma o site próprio — hoje só a criação (R$ 50 ou R$ 100); R$ 70/mês só após 30 dias (hospedagem + suporte + atualizações), 0% de comissão, Pix na hora, vitrine 4K + IA, delivery + agenda + Google.

No cardápio próprio oferece 10% de desconto. Mesmo com o desconto, sobra cerca de +17% a mais no bolso em cada venda (27% − 10%).

Método: cartãozinho na sacola → cliente chama no WhatsApp → pedido no MYN com Pix.

Quer que eu monte a prévia e o texto do cartãozinho agora?`,
  },
] as const;

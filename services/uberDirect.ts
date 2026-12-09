/**
 * Uber Direct (Deliveries API v1) — central MyNewStore account.
 * Auth: POST https://auth.uber.com/oauth/v2/token (client_credentials, scope=eats.deliveries)
 * Production uses ONLY env: UBER_CLIENT_ID, UBER_CLIENT_SECRET, UBER_CUSTOMER_ID.
 * Per-store keys (if present in DB) are ignored. Demo mode stays simulated.
 */

import { randomUUID } from "node:crypto";
import {
  UBER_DEMO_NOTICE,
  UBER_DEMO_TRACKING_STEPS,
  UBER_DIRECT_API_BASE,
  UBER_DIRECT_AUTH_URL,
  UBER_DIRECT_SCOPE,
  type UberDemoTrackingStep,
} from "@/lib/saas/uber-direct-constants";

export {
  UBER_DEMO_NOTICE,
  UBER_DEMO_TRACKING_STEPS,
  UBER_DIRECT_API_BASE,
  UBER_DIRECT_AUTH_URL,
  UBER_DIRECT_SCOPE,
  type UberDemoTrackingStep,
} from "@/lib/saas/uber-direct-constants";

export type UberDirectMode = "demo" | "production";

export type UberFeeMode =
  | "customer_pays_exact"
  | "customer_pays_with_margin"
  | "free_shipping_above";

export type UberFeeMarginType = "fixed" | "percent";

/** Store-shaped config — sites table columns and/or conteudo_json. */
export type UberDirectStore = {
  id: string;
  nome_empresa?: string | null;
  uber_direct_enabled?: boolean | null;
  uber_direct_mode?: UberDirectMode | string | null;
  uber_customer_id?: string | null;
  uber_client_id?: string | null;
  uber_client_secret?: string | null;
  uber_pickup_address?: string | null;
  uber_pickup_phone?: string | null;
  uber_pickup_name?: string | null;
  uber_fee_mode?: UberFeeMode | string | null;
  uber_fee_margin?: number | string | null;
  uber_fee_margin_type?: UberFeeMarginType | string | null;
  uber_free_shipping_min_order?: number | string | null;
  delivery_mode?: "uber_auto" | "own_delivery" | "both" | string | null;
  own_delivery_fee_type?: "fixed" | "by_neighborhood" | "free" | string | null;
  own_delivery_fixed_fee?: number | string | null;
  own_delivery_estimated_minutes?: number | string | null;
  own_delivery_enabled?: boolean | null;
  pickup_enabled?: boolean | null;
  own_delivery_free_threshold?: number | string | null;
  own_delivery_eta_min?: number | string | null;
  own_delivery_eta_max?: number | string | null;
  lalamove_enabled?: boolean | null;
  lalamove_api_key?: string | null;
  lalamove_api_secret?: string | null;
  lalamove_market?: string | null;
  conteudo_json?: Record<string, unknown> | null;
};

/** Default Uber Direct quote TTL when API omits expires (15 min). */
export const UBER_QUOTE_TTL_MS = 15 * 60 * 1000;
/** Refresh buffer before hard expiry. */
export const UBER_QUOTE_REFRESH_BUFFER_MS = 30_000;

export type UberAccessToken = {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
  cached: boolean;
  storeKey: string;
};

export type UberQuoteResult = {
  ok: boolean;
  demo: boolean;
  quote_id: string;
  /** Raw Uber fee in cents (what Uber charges the merchant). */
  uber_fee_cents: number;
  /** Customer-facing fee in cents after store pass-through rules. */
  customer_fee_cents: number;
  /** Customer-facing fee in BRL (customer_fee_cents / 100). */
  fee: number;
  currency: string;
  quote_expires_at: string;
  fee_mode: UberFeeMode;
  duration?: number;
  dropoff_eta?: string;
  message?: string;
  raw?: Record<string, unknown>;
};

export type UberFeePassThroughResult = {
  uber_fee_cents: number;
  customer_fee_cents: number;
  customer_fee_brl: number;
  free: boolean;
  fee_mode: UberFeeMode;
};

export type UberDeliveryResult = {
  ok: boolean;
  demo: boolean;
  delivery_id: string;
  status: string;
  tracking_url?: string;
  tracking_steps?: UberDemoTrackingStep[];
  tracking_step_index?: number;
  fee?: number;
  message?: string;
  raw?: Record<string, unknown>;
};

type TokenCacheEntry = {
  access_token: string;
  expires_at: number;
  token_type: string;
  scope?: string;
};

const g = globalThis as typeof globalThis & {
  __uberDirectTokenCache?: Map<string, TokenCacheEntry>;
  __uberDemoDeliveries?: Map<string, DemoDeliveryState>;
};

type DemoDeliveryState = {
  delivery_id: string;
  storeId: string;
  quote_id: string;
  fee: number;
  stepIndex: number;
  startedAt: number;
  status: string;
};

function tokenCache(): Map<string, TokenCacheEntry> {
  if (!g.__uberDirectTokenCache) g.__uberDirectTokenCache = new Map();
  return g.__uberDirectTokenCache;
}

function demoDeliveries(): Map<string, DemoDeliveryState> {
  if (!g.__uberDemoDeliveries) g.__uberDemoDeliveries = new Map();
  return g.__uberDemoDeliveries;
}

function str(v: unknown): string {
  return String(v ?? "").trim();
}

function fromContent(store: UberDirectStore, key: string): string {
  const c = store.conteudo_json;
  if (!c || typeof c !== "object") return "";
  return str((c as Record<string, unknown>)[key]);
}

function boolFromContent(store: UberDirectStore, key: string): boolean | null {
  const c = store.conteudo_json;
  if (!c || typeof c !== "object") return null;
  const v = (c as Record<string, unknown>)[key];
  if (v === true || v === "true" || v === 1) return true;
  if (v === false || v === "false" || v === 0) return false;
  return null;
}

export function resolveUberDirectMode(store: UberDirectStore): UberDirectMode {
  const isPrevia =
    boolFromContent(store, "is_previa") === true ||
    Boolean(fromContent(store, "previa_slug"));
  if (isPrevia) return "demo";
  const top = str(store.uber_direct_mode).toLowerCase();
  if (top === "production" || top === "demo") return top;
  const nested = fromContent(store, "uber_direct_mode").toLowerCase();
  if (nested === "production" || nested === "demo") return nested;
  // Real stores: production when central env is set, else demo fallback
  return hasCentralUberCredentials() ? "production" : "demo";
}

export function isUberDirectEnabled(store: UberDirectStore): boolean {
  if (store.uber_direct_enabled === true) return true;
  if (store.uber_direct_enabled === false) {
    const nested = boolFromContent(store, "uber_direct_enabled");
    return nested === true;
  }
  return boolFromContent(store, "uber_direct_enabled") === true;
}

/** Central MyNewStore Uber Direct credentials (production). */
export function getCentralUberCredentials(): {
  clientId: string;
  clientSecret: string;
  customerId: string;
} {
  return {
    clientId: String(process.env.UBER_CLIENT_ID || "").trim(),
    clientSecret: String(process.env.UBER_CLIENT_SECRET || "").trim(),
    customerId: String(process.env.UBER_CUSTOMER_ID || "").trim(),
  };
}

export function hasCentralUberCredentials(): boolean {
  const c = getCentralUberCredentials();
  return Boolean(c.clientId && c.clientSecret && c.customerId);
}

/** @deprecated Per-store keys unused — central env only. Kept for compat. */
export function getUberCustomerId(_store?: UberDirectStore): string {
  return getCentralUberCredentials().customerId;
}

/** @deprecated Per-store keys unused — central env only. */
export function getUberClientId(_store?: UberDirectStore): string {
  return getCentralUberCredentials().clientId;
}

/** @deprecated Per-store keys unused — central env only. */
export function getUberClientSecret(_store?: UberDirectStore): string {
  return getCentralUberCredentials().clientSecret;
}

export function getUberPickupAddress(store: UberDirectStore): string {
  return (
    str(store.uber_pickup_address) ||
    fromContent(store, "uber_pickup_address") ||
    fromContent(store, "enderecoSugestao")
  );
}

export function getUberPickupPhone(store: UberDirectStore): string {
  return (
    str(store.uber_pickup_phone) ||
    fromContent(store, "uber_pickup_phone") ||
    fromContent(store, "owner_phone")
  );
}

export function getUberPickupName(store: UberDirectStore): string {
  return (
    str(store.uber_pickup_name) ||
    fromContent(store, "uber_pickup_name") ||
    str(store.nome_empresa) ||
    "Loja"
  );
}

export function hasUberProductionKeys(_store?: UberDirectStore): boolean {
  return hasCentralUberCredentials();
}

export function hasUberPickupReady(store: UberDirectStore): boolean {
  return Boolean(getUberPickupAddress(store) && getUberPickupPhone(store));
}

/** Checkout may show Uber Direct freight. */
export function canOfferUberDirectFreight(store: UberDirectStore): boolean {
  const deliveryMode = str(store.delivery_mode).toLowerCase()
    || fromContent(store, "delivery_mode").toLowerCase();
  if (deliveryMode === "own_delivery") return false;
  if (deliveryMode === "uber_auto" || deliveryMode === "both") {
    /* ok */
  } else if (!isUberDirectEnabled(store)) {
    return false;
  }
  const mode = resolveUberDirectMode(store);
  if (mode === "demo") return true;
  return hasCentralUberCredentials() && hasUberPickupReady(store);
}

export function resolveUberFeeMode(store: UberDirectStore): UberFeeMode {
  const top = str(store.uber_fee_mode).toLowerCase();
  if (
    top === "customer_pays_exact" ||
    top === "customer_pays_with_margin" ||
    top === "free_shipping_above"
  ) {
    return top;
  }
  const nested = fromContent(store, "uber_fee_mode").toLowerCase();
  if (
    nested === "customer_pays_exact" ||
    nested === "customer_pays_with_margin" ||
    nested === "free_shipping_above"
  ) {
    return nested;
  }
  return "customer_pays_exact";
}

export function getUberFeeMargin(store: UberDirectStore): number {
  const raw =
    store.uber_fee_margin != null && store.uber_fee_margin !== ""
      ? Number(store.uber_fee_margin)
      : Number(fromContent(store, "uber_fee_margin") || 0);
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return raw;
}

export function getUberFeeMarginType(store: UberDirectStore): UberFeeMarginType {
  const top = str(store.uber_fee_margin_type).toLowerCase();
  if (top === "percent" || top === "fixed") return top;
  const nested = fromContent(store, "uber_fee_margin_type").toLowerCase();
  if (nested === "percent" || nested === "fixed") return nested;
  return "fixed";
}

export function getUberFreeShippingMinOrder(store: UberDirectStore): number {
  const raw =
    store.uber_free_shipping_min_order != null &&
    store.uber_free_shipping_min_order !== ""
      ? Number(store.uber_free_shipping_min_order)
      : Number(fromContent(store, "uber_free_shipping_min_order") || 0);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.round(raw * 100) / 100;
}

/**
 * Apply store fee pass-through on Uber's raw fee (cents).
 * customer_pays_exact → customer pays Uber fee
 * customer_pays_with_margin → Uber fee + fixed BRL or %
 * free_shipping_above → 0 when products >= min order, else exact
 */
export function applyUberFeePassThrough(opts: {
  uberFeeCents: number;
  feeMode: UberFeeMode;
  margin?: number;
  marginType?: UberFeeMarginType;
  freeShippingMinOrder?: number;
  orderProductsBrl?: number;
}): UberFeePassThroughResult {
  const uber = Math.max(0, Math.round(opts.uberFeeCents) || 0);
  const mode = opts.feeMode || "customer_pays_exact";
  const margin = Math.max(0, Number(opts.margin) || 0);
  const marginType = opts.marginType === "percent" ? "percent" : "fixed";
  const products = Math.max(0, Number(opts.orderProductsBrl) || 0);
  const freeMin = Math.max(0, Number(opts.freeShippingMinOrder) || 0);

  if (mode === "free_shipping_above" && freeMin > 0 && products >= freeMin) {
    return {
      uber_fee_cents: uber,
      customer_fee_cents: 0,
      customer_fee_brl: 0,
      free: true,
      fee_mode: mode,
    };
  }

  let customer = uber;
  if (mode === "customer_pays_with_margin" && margin > 0) {
    if (marginType === "percent") {
      customer = Math.round(uber * (1 + margin / 100));
    } else {
      customer = uber + Math.round(margin * 100);
    }
  }

  return {
    uber_fee_cents: uber,
    customer_fee_cents: Math.max(0, customer),
    customer_fee_brl: Math.round(customer) / 100,
    free: false,
    fee_mode: mode,
  };
}

export function isUberQuoteExpired(
  quoteExpiresAt: string | null | undefined,
  nowMs = Date.now(),
): boolean {
  const raw = str(quoteExpiresAt);
  if (!raw) return true;
  const ts = Date.parse(raw);
  if (!Number.isFinite(ts)) return true;
  return ts <= nowMs + UBER_QUOTE_REFRESH_BUFFER_MS;
}

export function defaultQuoteExpiresAt(fromMs = Date.now()): string {
  return new Date(fromMs + UBER_QUOTE_TTL_MS).toISOString();
}

function parseUberFeeCents(data: Record<string, unknown>, fallbackBrl = 0): number {
  // Uber Deliveries API returns fee in cents.
  if (data.fee != null && Number.isFinite(Number(data.fee))) {
    return Math.max(0, Math.round(Number(data.fee)));
  }
  if (data.amount != null && Number.isFinite(Number(data.amount))) {
    const n = Number(data.amount);
    // Heuristic: large integers are cents; small floats are currency units.
    if (Number.isInteger(n) && n >= 100) return Math.round(n);
    return Math.round(n * 100);
  }
  return Math.max(0, Math.round(fallbackBrl * 100));
}

function cacheKey(_store?: UberDirectStore): string {
  const c = getCentralUberCredentials();
  return `central:${c.clientId || "no-client"}`;
}

function digitsFromCepOrAddress(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length >= 8) return digits.slice(0, 8);
  return digits;
}

/**
 * Realistic BRL freight estimate from CEP/address distance heuristic (demo).
 * São Paulo capital CEPs ~01000–05999 baseline; farther = higher.
 */
export function estimateDemoFreightBrl(opts: {
  pickupAddress?: string;
  dropoffAddress?: string;
  dropoffCep?: string;
}): number {
  const drop =
    digitsFromCepOrAddress(opts.dropoffCep || "") ||
    digitsFromCepOrAddress(opts.dropoffAddress || "");
  const pick = digitsFromCepOrAddress(opts.pickupAddress || "");

  let base = 11.9;
  if (drop.length >= 8) {
    const prefix = Number(drop.slice(0, 5));
    if (prefix >= 1000 && prefix <= 5999) base = 9.9;
    else if (prefix >= 6000 && prefix <= 9999) base = 12.9;
    else if (prefix >= 11000 && prefix <= 19999) base = 14.9;
    else if (prefix >= 20000 && prefix <= 28999) base = 18.9;
    else if (prefix >= 30000) base = 22.9;
    else base = 15.9;
  } else {
    const len = str(opts.dropoffAddress).length;
    base = len > 40 ? 16.9 : 13.9;
  }

  if (pick.length >= 8 && drop.length >= 8) {
    const delta = Math.abs(Number(pick.slice(0, 5)) - Number(drop.slice(0, 5)));
    base += Math.min(18, Math.floor(delta / 80) * 1.5);
  }

  // Slight jitter for realism, stable-ish per CEP
  const seed = Number((drop || pick || "12").slice(-2)) || 12;
  const jitter = ((seed % 7) - 3) * 0.4;
  return Math.round((base + jitter) * 100) / 100;
}

export async function getAccessToken(
  store?: UberDirectStore,
): Promise<UberAccessToken> {
  const { clientId, clientSecret } = getCentralUberCredentials();
  if (!clientId || !clientSecret) {
    throw new Error(
      "Configure UBER_CLIENT_ID e UBER_CLIENT_SECRET no ambiente da plataforma.",
    );
  }

  const key = cacheKey(store);
  const cached = tokenCache().get(key);
  const now = Date.now();
  if (cached && cached.expires_at > now + 60_000) {
    return {
      access_token: cached.access_token,
      expires_in: Math.floor((cached.expires_at - now) / 1000),
      token_type: cached.token_type,
      scope: cached.scope,
      cached: true,
      storeKey: key,
    };
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials",
    scope: UBER_DIRECT_SCOPE,
  });

  const res = await fetch(UBER_DIRECT_AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    const detail =
      str(data.error_description) ||
      str(data.message) ||
      str(data.error) ||
      `HTTP ${res.status}`;
    throw new Error(`Falha na autenticação Uber Direct: ${detail}`);
  }

  const access_token = str(data.access_token);
  if (!access_token) {
    throw new Error("Uber Direct não retornou access_token.");
  }
  const expires_in = Number(data.expires_in) || 2592000;
  const token_type = str(data.token_type) || "Bearer";
  const scope = str(data.scope) || UBER_DIRECT_SCOPE;

  tokenCache().set(key, {
    access_token,
    expires_at: now + expires_in * 1000,
    token_type,
    scope,
  });

  return {
    access_token,
    expires_in,
    token_type,
    scope,
    cached: false,
    storeKey: key,
  };
}

/** Platform smoke-test against central Uber Direct env credentials. */
export async function testUberDirectConnection(
  store?: UberDirectStore,
): Promise<{
  ok: boolean;
  authUrl: string;
  message: string;
  expires_in?: number;
  cached?: boolean;
}> {
  try {
    if (!hasCentralUberCredentials()) {
      return {
        ok: false,
        authUrl: UBER_DIRECT_AUTH_URL,
        message:
          "Defina UBER_CLIENT_ID, UBER_CLIENT_SECRET e UBER_CUSTOMER_ID no ambiente.",
      };
    }
    const token = await getAccessToken(store);
    return {
      ok: true,
      authUrl: UBER_DIRECT_AUTH_URL,
      message: token.cached
        ? "Conexão OK — autenticação MyNewStore em cache."
        : "Conexão OK — autenticação MyNewStore ativa.",
      expires_in: token.expires_in,
      cached: token.cached,
    };
  } catch (err) {
    return {
      ok: false,
      authUrl: UBER_DIRECT_AUTH_URL,
      message: err instanceof Error ? err.message : "Falha no teste de conexão",
    };
  }
}

function asAddressJsonOrString(address: string): string {
  const trimmed = str(address);
  if (!trimmed) return "";
  if (trimmed.startsWith("{")) return trimmed;
  return trimmed;
}

export async function createQuote(
  store: UberDirectStore,
  input: {
    dropoffAddress: string;
    dropoffCep?: string;
    pickupAddress?: string;
    orderProductsBrl?: number;
  },
): Promise<UberQuoteResult> {
  const feeMode = resolveUberFeeMode(store);
  if (!canOfferUberDirectFreight(store)) {
    return {
      ok: false,
      demo: false,
      quote_id: "",
      uber_fee_cents: 0,
      customer_fee_cents: 0,
      fee: 0,
      currency: "BRL",
      quote_expires_at: defaultQuoteExpiresAt(),
      fee_mode: feeMode,
      message:
        "Entrega Automática via Uber não está disponível para esta loja.",
    };
  }

  const mode = resolveUberDirectMode(store);
  const pickup = asAddressJsonOrString(
    input.pickupAddress || getUberPickupAddress(store),
  );
  const dropoff = asAddressJsonOrString(input.dropoffAddress);
  const applyPassThrough = (uberFeeCents: number, expiresAt: string, extra?: {
    demo?: boolean;
    quote_id?: string;
    duration?: number;
    dropoff_eta?: string;
    message?: string;
    raw?: Record<string, unknown>;
  }): UberQuoteResult => {
    const passed = applyUberFeePassThrough({
      uberFeeCents,
      feeMode,
      margin: getUberFeeMargin(store),
      marginType: getUberFeeMarginType(store),
      freeShippingMinOrder: getUberFreeShippingMinOrder(store),
      orderProductsBrl: input.orderProductsBrl,
    });
    return {
      ok: true,
      demo: Boolean(extra?.demo),
      quote_id: extra?.quote_id || "",
      uber_fee_cents: passed.uber_fee_cents,
      customer_fee_cents: passed.customer_fee_cents,
      fee: passed.customer_fee_brl,
      currency: "BRL",
      quote_expires_at: expiresAt,
      fee_mode: passed.fee_mode,
      duration: extra?.duration,
      dropoff_eta: extra?.dropoff_eta,
      message: extra?.message,
      raw: extra?.raw,
    };
  };

  if (mode === "demo" || !hasUberProductionKeys(store)) {
    const feeBrl = estimateDemoFreightBrl({
      pickupAddress: pickup,
      dropoffAddress: dropoff,
      dropoffCep: input.dropoffCep,
    });
    const quote_id = `dqt_demo_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return applyPassThrough(Math.round(feeBrl * 100), defaultQuoteExpiresAt(), {
      demo: true,
      quote_id,
      duration: 35,
      message: UBER_DEMO_NOTICE,
      raw: { pickup, dropoff, mode: "demo", fee_mode: feeMode },
    });
  }

  const customerId = getUberCustomerId(store);
  const token = await getAccessToken(store);
  const res = await fetch(
    `${UBER_DIRECT_API_BASE}/v1/customers/${encodeURIComponent(customerId)}/delivery_quotes`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token.access_token}`,
      },
      body: JSON.stringify({
        pickup_address: pickup,
        dropoff_address: dropoff,
      }),
    },
  );

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    return {
      ok: false,
      demo: false,
      quote_id: "",
      uber_fee_cents: 0,
      customer_fee_cents: 0,
      fee: 0,
      currency: "BRL",
      quote_expires_at: defaultQuoteExpiresAt(),
      fee_mode: feeMode,
      message:
        str(data.message) ||
        str((data as { error?: { message?: string } }).error?.message) ||
        `Falha ao criar cotação Uber (HTTP ${res.status})`,
      raw: data,
    };
  }

  const uberFeeCents = parseUberFeeCents(data);
  const expiresRaw =
    str(data.expires) ||
    str(data.expires_at) ||
    str(data.quote_expires_at) ||
    defaultQuoteExpiresAt();
  const expiresAt = Number.isFinite(Date.parse(expiresRaw))
    ? new Date(expiresRaw).toISOString()
    : defaultQuoteExpiresAt();

  return applyPassThrough(uberFeeCents, expiresAt, {
    demo: false,
    quote_id: str(data.id || data.quote_id),
    duration: Number(data.duration) || undefined,
    dropoff_eta: str(data.dropoff_eta) || undefined,
    raw: data,
  });
}

/** Refresh quote when expired / missing — used before payment and before dispatch. */
export async function ensureFreshUberQuote(
  store: UberDirectStore,
  input: {
    dropoffAddress: string;
    dropoffCep?: string;
    pickupAddress?: string;
    orderProductsBrl?: number;
    quoteId?: string | null;
    quoteExpiresAt?: string | null;
    uberFeeCents?: number | null;
  },
): Promise<UberQuoteResult & { refreshed: boolean }> {
  const hasQuote = Boolean(str(input.quoteId));
  const expired = isUberQuoteExpired(input.quoteExpiresAt);
  const cachedFee = Math.max(0, Math.round(Number(input.uberFeeCents) || 0));
  if (hasQuote && !expired && cachedFee > 0) {
    const passed = applyUberFeePassThrough({
      uberFeeCents: cachedFee,
      feeMode: resolveUberFeeMode(store),
      margin: getUberFeeMargin(store),
      marginType: getUberFeeMarginType(store),
      freeShippingMinOrder: getUberFreeShippingMinOrder(store),
      orderProductsBrl: input.orderProductsBrl,
    });
    return {
      ok: true,
      demo: resolveUberDirectMode(store) === "demo",
      quote_id: str(input.quoteId),
      uber_fee_cents: passed.uber_fee_cents,
      customer_fee_cents: passed.customer_fee_cents,
      fee: passed.customer_fee_brl,
      currency: "BRL",
      quote_expires_at: str(input.quoteExpiresAt),
      fee_mode: passed.fee_mode,
      refreshed: false,
      message: "quote_still_valid",
    };
  }
  const quote = await createQuote(store, {
    dropoffAddress: input.dropoffAddress,
    dropoffCep: input.dropoffCep,
    pickupAddress: input.pickupAddress,
    orderProductsBrl: input.orderProductsBrl,
  });
  return { ...quote, refreshed: true };
}

/**
 * Create Uber delivery ONLY after payment.
 * If quote expired between pay and dispatch, auto-request a new quote first.
 */
export async function dispatchUberDirectAfterPayment(
  store: UberDirectStore,
  order: {
    id: string;
    address?: string;
    customerName?: string;
    whatsapp?: string;
    notes?: string;
    valorProdutos?: number;
    quote_id?: string | null;
    quote_expires_at?: string | null;
    uber_fee_cents?: number | null;
    items?: { nome: string; qty: number }[];
  },
): Promise<{
  ok: boolean;
  quote: UberQuoteResult & { refreshed: boolean };
  delivery: UberDeliveryResult;
}> {
  const dropoffAddress = str(order.address);
  const quote = await ensureFreshUberQuote(store, {
    dropoffAddress,
    orderProductsBrl: order.valorProdutos,
    quoteId: order.quote_id,
    quoteExpiresAt: order.quote_expires_at,
    uberFeeCents: order.uber_fee_cents,
  });

  if (!quote.ok || !quote.quote_id) {
    return {
      ok: false,
      quote,
      delivery: {
        ok: false,
        demo: quote.demo,
        delivery_id: "",
        status: "error",
        message:
          quote.message || "Cálculo Automático indisponível para a entrega.",
      },
    };
  }

  const delivery = await createDelivery(store, {
    quoteId: quote.quote_id,
    dropoffAddress,
    dropoffName: order.customerName,
    dropoffPhone: order.whatsapp,
    dropoffNotes: order.notes,
    orderId: order.id,
    manifestItems: (order.items || []).map((i) => ({
      name: i.nome,
      quantity: i.qty,
    })),
  });

  return { ok: delivery.ok, quote, delivery };
}

export async function createDelivery(
  store: UberDirectStore,
  input: {
    quoteId: string;
    dropoffAddress: string;
    dropoffName?: string;
    dropoffPhone?: string;
    dropoffNotes?: string;
    orderId?: string;
    manifestItems?: { name: string; quantity: number }[];
  },
): Promise<UberDeliveryResult> {
  const mode = resolveUberDirectMode(store);
  const pickupAddress = getUberPickupAddress(store);
  const pickupPhone = getUberPickupPhone(store);
  const pickupName = getUberPickupName(store);

  if (mode === "demo" || !hasUberProductionKeys(store)) {
    const fee = estimateDemoFreightBrl({
      pickupAddress,
      dropoffAddress: input.dropoffAddress,
    });
    const delivery_id = `del_demo_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const state: DemoDeliveryState = {
      delivery_id,
      storeId: store.id,
      quote_id: input.quoteId,
      fee,
      stepIndex: 0,
      startedAt: Date.now(),
      status: UBER_DEMO_TRACKING_STEPS[0],
    };
    demoDeliveries().set(delivery_id, state);
    return {
      ok: true,
      demo: true,
      delivery_id,
      status: state.status,
      tracking_steps: [...UBER_DEMO_TRACKING_STEPS],
      tracking_step_index: 0,
      fee,
      message: UBER_DEMO_NOTICE,
      raw: { orderId: input.orderId, mode: "demo" },
    };
  }

  const customerId = getUberCustomerId(store);
  const token = await getAccessToken(store);
  const payload: Record<string, unknown> = {
    quote_id: input.quoteId,
    pickup_address: asAddressJsonOrString(pickupAddress),
    pickup_name: pickupName,
    pickup_phone_number: pickupPhone.replace(/\s+/g, ""),
    dropoff_address: asAddressJsonOrString(input.dropoffAddress),
    dropoff_name: input.dropoffName || "Cliente",
    dropoff_phone_number: str(input.dropoffPhone).replace(/\s+/g, ""),
    dropoff_notes: input.dropoffNotes || "",
    external_id: input.orderId || undefined,
    manifest_items: (input.manifestItems || []).map((item) => ({
      name: item.name,
      quantity: item.quantity,
      size: "small",
    })),
  };

  const res = await fetch(
    `${UBER_DIRECT_API_BASE}/v1/customers/${encodeURIComponent(customerId)}/deliveries`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token.access_token}`,
      },
      body: JSON.stringify(payload),
    },
  );

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    return {
      ok: false,
      demo: false,
      delivery_id: "",
      status: "error",
      message:
        str(data.message) ||
        `Falha ao criar entrega Uber (HTTP ${res.status})`,
      raw: data,
    };
  }

  return {
    ok: true,
    demo: false,
    delivery_id: str(data.id || data.delivery_id),
    status: str(data.status) || "pending",
    tracking_url: str(data.tracking_url) || undefined,
    fee: data.fee != null ? Number(data.fee) / 100 : undefined,
    raw: data,
  };
}

export async function cancelDelivery(
  store: UberDirectStore,
  deliveryId: string,
): Promise<UberDeliveryResult> {
  const id = str(deliveryId);
  if (!id) {
    return {
      ok: false,
      demo: false,
      delivery_id: "",
      status: "error",
      message: "delivery_id obrigatório",
    };
  }

  const demo = demoDeliveries().get(id);
  if (demo || id.startsWith("del_demo_")) {
    if (demo) {
      demo.status = "canceled";
      demoDeliveries().set(id, demo);
    }
    return {
      ok: true,
      demo: true,
      delivery_id: id,
      status: "canceled",
      message: "Entrega demo cancelada.",
    };
  }

  if (!hasUberProductionKeys(store)) {
    return {
      ok: false,
      demo: false,
      delivery_id: id,
      status: "error",
      message: "Entrega Automática via Uber indisponível para cancelar.",
    };
  }

  const customerId = getUberCustomerId(store);
  const token = await getAccessToken(store);
  const res = await fetch(
    `${UBER_DIRECT_API_BASE}/v1/customers/${encodeURIComponent(customerId)}/deliveries/${encodeURIComponent(id)}/cancel`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token.access_token}`,
      },
      body: JSON.stringify({}),
    },
  );

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }

  if (!res.ok) {
    return {
      ok: false,
      demo: false,
      delivery_id: id,
      status: "error",
      message: str(data.message) || `Falha ao cancelar (HTTP ${res.status})`,
      raw: data,
    };
  }

  return {
    ok: true,
    demo: false,
    delivery_id: id,
    status: str(data.status) || "canceled",
    raw: data,
  };
}

/** Advance demo tracking ~1 step every `intervalMs` (default 4s). */
export function getDemoDeliveryTracking(
  deliveryId: string,
  intervalMs = 4000,
): UberDeliveryResult | null {
  const state = demoDeliveries().get(deliveryId);
  if (!state) return null;
  const elapsed = Date.now() - state.startedAt;
  const stepIndex = Math.min(
    UBER_DEMO_TRACKING_STEPS.length - 1,
    Math.floor(elapsed / intervalMs),
  );
  state.stepIndex = stepIndex;
  state.status = UBER_DEMO_TRACKING_STEPS[stepIndex];
  demoDeliveries().set(deliveryId, state);
  return {
    ok: true,
    demo: true,
    delivery_id: state.delivery_id,
    status: state.status,
    tracking_steps: [...UBER_DEMO_TRACKING_STEPS],
    tracking_step_index: stepIndex,
    fee: state.fee,
    message: UBER_DEMO_NOTICE,
  };
}

export function mapUberWebhookStatus(status: string): {
  deliveryStatus: string;
  orderPatch: { uberDirectStatus?: string; statusHint?: string };
} {
  const s = str(status).toLowerCase();
  const map: Record<string, string> = {
    pending: "Buscando entregador",
    pickup: "Entregador a caminho da loja",
    pickup_complete: "Pedido coletado",
    dropoff: "Em rota de entrega",
    delivered: "Entregue",
    canceled: "Cancelado",
    returned: "Devolvido",
  };
  const deliveryStatus = map[s] || status || "atualizado";
  return {
    deliveryStatus,
    orderPatch: {
      uberDirectStatus: deliveryStatus,
      statusHint: s,
    },
  };
}

/** Merge sites row columns + conteudo into UberDirectStore. */
export function storeFromSiteRow(
  row: Record<string, unknown>,
): UberDirectStore {
  const conteudo =
    row.conteudo_json && typeof row.conteudo_json === "object"
      ? (row.conteudo_json as Record<string, unknown>)
      : {};
  return {
    id: str(row.id),
    nome_empresa: str(row.nome_empresa) || null,
    uber_direct_enabled:
      row.uber_direct_enabled === true ||
      row.uber_direct_enabled === false
        ? Boolean(row.uber_direct_enabled)
        : conteudo.uber_direct_enabled === true,
    uber_direct_mode: (str(row.uber_direct_mode) ||
      str(conteudo.uber_direct_mode) ||
      "demo") as UberDirectMode,
    uber_customer_id:
      str(row.uber_customer_id) || str(conteudo.uber_customer_id) || null,
    uber_client_id:
      str(row.uber_client_id) || str(conteudo.uber_client_id) || null,
    uber_client_secret:
      str(row.uber_client_secret) || str(conteudo.uber_client_secret) || null,
    uber_pickup_address:
      str(row.uber_pickup_address) ||
      str(conteudo.uber_pickup_address) ||
      null,
    uber_pickup_phone:
      str(row.uber_pickup_phone) || str(conteudo.uber_pickup_phone) || null,
    uber_pickup_name:
      str(row.uber_pickup_name) || str(conteudo.uber_pickup_name) || null,
    uber_fee_mode:
      str(row.uber_fee_mode) || str(conteudo.uber_fee_mode) || "customer_pays_exact",
    uber_fee_margin:
      row.uber_fee_margin != null
        ? Number(row.uber_fee_margin)
        : conteudo.uber_fee_margin != null
          ? Number(conteudo.uber_fee_margin)
          : 0,
    uber_fee_margin_type:
      str(row.uber_fee_margin_type) ||
      str(conteudo.uber_fee_margin_type) ||
      "fixed",
    uber_free_shipping_min_order:
      row.uber_free_shipping_min_order != null
        ? Number(row.uber_free_shipping_min_order)
        : conteudo.uber_free_shipping_min_order != null
          ? Number(conteudo.uber_free_shipping_min_order)
          : null,
    delivery_mode:
      str(row.delivery_mode) || str(conteudo.delivery_mode) || null,
    own_delivery_fee_type:
      str(row.own_delivery_fee_type) ||
      str(conteudo.own_delivery_fee_type) ||
      "fixed",
    own_delivery_fixed_fee:
      row.own_delivery_fixed_fee != null
        ? Number(row.own_delivery_fixed_fee)
        : conteudo.own_delivery_fixed_fee != null
          ? Number(conteudo.own_delivery_fixed_fee)
          : 0,
    own_delivery_estimated_minutes:
      row.own_delivery_estimated_minutes != null
        ? Number(row.own_delivery_estimated_minutes)
        : conteudo.own_delivery_estimated_minutes != null
          ? Number(conteudo.own_delivery_estimated_minutes)
          : 40,
    own_delivery_enabled:
      row.own_delivery_enabled === true || row.own_delivery_enabled === false
        ? Boolean(row.own_delivery_enabled)
        : conteudo.own_delivery_enabled === true ||
            conteudo.own_delivery_enabled === false
          ? Boolean(conteudo.own_delivery_enabled)
          : null,
    pickup_enabled:
      row.pickup_enabled === true || row.pickup_enabled === false
        ? Boolean(row.pickup_enabled)
        : conteudo.pickup_enabled === true || conteudo.pickup_enabled === false
          ? Boolean(conteudo.pickup_enabled)
          : null,
    own_delivery_free_threshold:
      row.own_delivery_free_threshold != null
        ? Number(row.own_delivery_free_threshold)
        : conteudo.own_delivery_free_threshold != null
          ? Number(conteudo.own_delivery_free_threshold)
          : 6000,
    own_delivery_eta_min:
      row.own_delivery_eta_min != null
        ? Number(row.own_delivery_eta_min)
        : conteudo.own_delivery_eta_min != null
          ? Number(conteudo.own_delivery_eta_min)
          : 30,
    own_delivery_eta_max:
      row.own_delivery_eta_max != null
        ? Number(row.own_delivery_eta_max)
        : conteudo.own_delivery_eta_max != null
          ? Number(conteudo.own_delivery_eta_max)
          : 45,
    lalamove_enabled:
      row.lalamove_enabled === true || row.lalamove_enabled === false
        ? Boolean(row.lalamove_enabled)
        : conteudo.lalamove_enabled === true,
    lalamove_api_key:
      str(row.lalamove_api_key) || str(conteudo.lalamove_api_key) || null,
    lalamove_api_secret:
      str(row.lalamove_api_secret) ||
      str(conteudo.lalamove_api_secret) ||
      null,
    lalamove_market:
      str(row.lalamove_market) || str(conteudo.lalamove_market) || "BR_SAO",
    conteudo_json: conteudo,
  };
}

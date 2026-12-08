/**
 * Uber Direct (Deliveries API v1) — multi-tenant BYOA.
 * Auth: POST https://auth.uber.com/oauth/v2/token (client_credentials, scope=eats.deliveries)
 * Quotes/Deliveries: https://api.uber.com/v1/customers/{customer_id}/...
 * No global .env Uber credentials for production stores — only per-store keys.
 */

import { randomUUID } from "node:crypto";
import { decryptSecret } from "@/lib/saas/crypto-secret";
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
  conteudo_json?: Record<string, unknown> | null;
};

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
  fee: number;
  currency: string;
  duration?: number;
  dropoff_eta?: string;
  message?: string;
  raw?: Record<string, unknown>;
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
  const top = str(store.uber_direct_mode).toLowerCase();
  if (top === "production" || top === "demo") return top;
  const nested = fromContent(store, "uber_direct_mode").toLowerCase();
  if (nested === "production" || nested === "demo") return nested;
  const isPrevia =
    boolFromContent(store, "is_previa") === true ||
    Boolean(fromContent(store, "previa_slug"));
  return isPrevia ? "demo" : "demo";
}

export function isUberDirectEnabled(store: UberDirectStore): boolean {
  if (store.uber_direct_enabled === true) return true;
  if (store.uber_direct_enabled === false) {
    const nested = boolFromContent(store, "uber_direct_enabled");
    return nested === true;
  }
  return boolFromContent(store, "uber_direct_enabled") === true;
}

export function getUberCustomerId(store: UberDirectStore): string {
  return str(store.uber_customer_id) || fromContent(store, "uber_customer_id");
}

export function getUberClientId(store: UberDirectStore): string {
  return str(store.uber_client_id) || fromContent(store, "uber_client_id");
}

export function getUberClientSecret(store: UberDirectStore): string {
  const raw =
    str(store.uber_client_secret) || fromContent(store, "uber_client_secret");
  if (!raw) return "";
  try {
    return decryptSecret(raw);
  } catch {
    return raw;
  }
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

export function hasUberProductionKeys(store: UberDirectStore): boolean {
  return Boolean(
    getUberCustomerId(store) &&
      getUberClientId(store) &&
      getUberClientSecret(store),
  );
}

/** Checkout may show Uber Direct freight. */
export function canOfferUberDirectFreight(store: UberDirectStore): boolean {
  if (!isUberDirectEnabled(store)) return false;
  const mode = resolveUberDirectMode(store);
  if (mode === "demo") return true;
  return hasUberProductionKeys(store);
}

function cacheKey(store: UberDirectStore): string {
  return `${store.id}:${getUberClientId(store) || "no-client"}`;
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
  store: UberDirectStore,
): Promise<UberAccessToken> {
  const clientId = getUberClientId(store);
  const clientSecret = getUberClientSecret(store);
  if (!clientId || !clientSecret) {
    throw new Error(
      "Client ID e Client Secret da Uber Direct são obrigatórios para autenticar.",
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

/** Real auth smoke-test with merchant keys (no token shared across tenants). */
export async function testUberDirectConnection(
  store: UberDirectStore,
): Promise<{
  ok: boolean;
  authUrl: string;
  message: string;
  expires_in?: number;
  cached?: boolean;
}> {
  try {
    const token = await getAccessToken(store);
    return {
      ok: true,
      authUrl: UBER_DIRECT_AUTH_URL,
      message: token.cached
        ? "Conexão OK — token em cache para esta loja."
        : "Conexão OK — token obtido em https://auth.uber.com/oauth/v2/token",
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
  },
): Promise<UberQuoteResult> {
  if (!canOfferUberDirectFreight(store)) {
    return {
      ok: false,
      demo: false,
      quote_id: "",
      fee: 0,
      currency: "BRL",
      message: "Uber Direct não está disponível para esta loja.",
    };
  }

  const mode = resolveUberDirectMode(store);
  const pickup = asAddressJsonOrString(
    input.pickupAddress || getUberPickupAddress(store),
  );
  const dropoff = asAddressJsonOrString(input.dropoffAddress);

  if (mode === "demo" || !hasUberProductionKeys(store)) {
    const fee = estimateDemoFreightBrl({
      pickupAddress: pickup,
      dropoffAddress: dropoff,
      dropoffCep: input.dropoffCep,
    });
    const quote_id = `dqt_demo_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      ok: true,
      demo: true,
      quote_id,
      fee,
      currency: "BRL",
      duration: 35,
      message: UBER_DEMO_NOTICE,
      raw: { pickup, dropoff, mode: "demo" },
    };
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
      fee: 0,
      currency: "BRL",
      message:
        str(data.message) ||
        str((data as { error?: { message?: string } }).error?.message) ||
        `Falha ao criar cotação Uber (HTTP ${res.status})`,
      raw: data,
    };
  }

  const feeCents = Number(data.fee ?? data.amount ?? 0);
  const fee =
    feeCents > 1000
      ? Math.round(feeCents) / 100
      : Number.isFinite(feeCents)
        ? feeCents
        : 0;

  return {
    ok: true,
    demo: false,
    quote_id: str(data.id || data.quote_id),
    fee,
    currency: str(data.currency) || "BRL",
    duration: Number(data.duration) || undefined,
    dropoff_eta: str(data.dropoff_eta) || undefined,
    raw: data,
  };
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
      message: "Chaves Uber Direct ausentes para cancelar.",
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
    conteudo_json: conteudo,
  };
}

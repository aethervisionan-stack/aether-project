/**
 * Lalamove Delivery API v3 — merchant BYOA (Bring Your Own Account).
 * Auth: HMAC-SHA256 over `${timestamp}\r\n${METHOD}\r\n${path}\r\n\r\n${body}`
 * Never log API secrets.
 */

import { createHmac, randomUUID } from "node:crypto";
import { decryptSecret } from "@/lib/saas/crypto-secret";
import {
  LALAMOVE_API_MARKET,
  LALAMOVE_LANGUAGE,
  parseLalamoveMarket,
  type LalamoveMarketCode,
} from "@/lib/saas/lalamove-markets";

export type LalamoveStore = {
  id: string;
  nome_empresa?: string | null;
  whatsapp?: string | null;
  lalamove_enabled?: boolean | null;
  lalamove_api_key?: string | null;
  lalamove_api_secret?: string | null;
  lalamove_market?: string | null;
  uber_pickup_address?: string | null;
  uber_pickup_phone?: string | null;
  uber_pickup_name?: string | null;
  conteudo_json?: Record<string, unknown> | null;
};

export type LalamoveQuoteInput = {
  pickupAddress: string;
  dropoffAddress: string;
  pickupLat?: string;
  pickupLng?: string;
  dropoffLat?: string;
  dropoffLng?: string;
  serviceType?: string;
};

export type LalamoveQuoteResult = {
  ok: boolean;
  quotationId: string;
  fee: number;
  feeCents: number;
  currency: string;
  expiresAt: string;
  distanceMeters?: number;
  shareLink?: string;
  raw?: Record<string, unknown>;
  message?: string;
};

export type LalamoveCreateInput = {
  quotationId: string;
  senderName: string;
  senderPhone: string;
  recipientName: string;
  recipientPhone: string;
  remarks?: string;
  metadata?: Record<string, string>;
};

export type LalamoveCreateResult = {
  ok: boolean;
  orderId: string;
  status: string;
  shareLink?: string;
  driverId?: string;
  fee?: number;
  raw?: Record<string, unknown>;
  message?: string;
};

const SANDBOX_BASE = "https://rest.sandbox.lalamove.com";
const PROD_BASE = "https://rest.lalamove.com";

function fromContent(store: LalamoveStore, key: string): string {
  const c = store.conteudo_json;
  if (!c || typeof c !== "object") return "";
  return String(c[key] ?? "").trim();
}

export function resolveLalamoveApiKey(store: LalamoveStore): string {
  return (
    String(store.lalamove_api_key || "").trim() ||
    fromContent(store, "lalamove_api_key")
  );
}

export function resolveLalamoveApiSecret(store: LalamoveStore): string {
  const raw =
    String(store.lalamove_api_secret || "").trim() ||
    fromContent(store, "lalamove_api_secret");
  if (!raw) return "";
  try {
    return decryptSecret(raw);
  } catch {
    return "";
  }
}

export function resolveLalamoveMarket(store: LalamoveStore): LalamoveMarketCode {
  return parseLalamoveMarket(
    store.lalamove_market || fromContent(store, "lalamove_market") || "BR_SAO",
  );
}

export function isLalamoveConfigured(store: LalamoveStore): boolean {
  return Boolean(resolveLalamoveApiKey(store) && resolveLalamoveApiSecret(store));
}

export function isLalamoveEnabled(store: LalamoveStore): boolean {
  const top = store.lalamove_enabled;
  if (top === true) return isLalamoveConfigured(store);
  if (top === false) return false;
  const nested = fromContent(store, "lalamove_enabled");
  if (nested === "true" || nested === "1") return isLalamoveConfigured(store);
  return false;
}

function isSandboxKey(apiKey: string): boolean {
  return apiKey.startsWith("pk_test") || apiKey.includes("_test_");
}

function baseUrl(apiKey: string): string {
  return isSandboxKey(apiKey) ? SANDBOX_BASE : PROD_BASE;
}

function sign(
  secret: string,
  timestamp: string,
  method: string,
  path: string,
  body: string,
): string {
  const raw =
    method.toUpperCase() === "GET"
      ? `${timestamp}\r\n${method.toUpperCase()}\r\n${path}\r\n\r\n`
      : `${timestamp}\r\n${method.toUpperCase()}\r\n${path}\r\n\r\n${body}`;
  return createHmac("sha256", secret).update(raw).digest("hex");
}

async function lalamoveFetch(
  store: LalamoveStore,
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  payload?: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const apiKey = resolveLalamoveApiKey(store);
  const apiSecret = resolveLalamoveApiSecret(store);
  if (!apiKey || !apiSecret) {
    return {
      ok: false,
      status: 400,
      data: { message: "Credenciais Lalamove não configuradas." },
    };
  }

  const body = payload ? JSON.stringify(payload) : "";
  const timestamp = Date.now().toString();
  const signature = sign(apiSecret, timestamp, method, path, body);
  const requestId = randomUUID();

  const res = await fetch(`${baseUrl(apiKey)}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: `hmac ${apiKey}:${timestamp}:${signature}`,
      Market: LALAMOVE_API_MARKET,
      "Request-ID": requestId,
    },
    body: method === "GET" ? undefined : body || undefined,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = { message: "Resposta inválida da Lalamove." };
  }

  // Never echo secrets in errors
  return { ok: res.ok, status: res.status, data };
}

function parsePriceBrl(breakdown: unknown): { fee: number; feeCents: number; currency: string } {
  const b = (breakdown || {}) as Record<string, unknown>;
  const total = String(b.total || b.totalFee || "0");
  const currency = String(b.currency || "BRL");
  const fee = Number(total);
  const safe = Number.isFinite(fee) ? fee : 0;
  return {
    fee: Number(safe.toFixed(2)),
    feeCents: Math.round(safe * 100),
    currency,
  };
}

export async function createLalamoveQuote(
  store: LalamoveStore,
  input: LalamoveQuoteInput,
): Promise<LalamoveQuoteResult> {
  const pickup = String(input.pickupAddress || "").trim();
  const dropoff = String(input.dropoffAddress || "").trim();
  if (!pickup || !dropoff) {
    return {
      ok: false,
      quotationId: "",
      fee: 0,
      feeCents: 0,
      currency: "BRL",
      expiresAt: "",
      message: "Informe endereço de retirada e entrega.",
    };
  }

  const stop = (
    address: string,
    lat?: string,
    lng?: string,
  ): Record<string, unknown> => {
    const row: Record<string, unknown> = { address };
    if (lat && lng) {
      row.coordinates = { lat: String(lat), lng: String(lng) };
    }
    return row;
  };

  const payload = {
    data: {
      language: LALAMOVE_LANGUAGE,
      serviceType: String(input.serviceType || "MOTORCYCLE").toUpperCase(),
      stops: [
        stop(pickup, input.pickupLat, input.pickupLng),
        stop(dropoff, input.dropoffLat, input.dropoffLng),
      ],
    },
  };

  const res = await lalamoveFetch(store, "POST", "/v3/quotations", payload);
  if (!res.ok) {
    const errMsg =
      String(
        (res.data as { message?: string }).message ||
          (res.data as { errors?: { message?: string }[] }).errors?.[0]
            ?.message ||
          "",
      ) || `Lalamove cotação falhou (${res.status}).`;
    return {
      ok: false,
      quotationId: "",
      fee: 0,
      feeCents: 0,
      currency: "BRL",
      expiresAt: "",
      message: errMsg,
      raw: res.data,
    };
  }

  const data = (res.data.data || res.data) as Record<string, unknown>;
  const price = parsePriceBrl(data.priceBreakdown);
  const expiresAt =
    String(data.expiresAt || "") ||
    new Date(Date.now() + 5 * 60 * 1000).toISOString();
  const distance = data.distance as { value?: string } | undefined;

  return {
    ok: true,
    quotationId: String(data.quotationId || data.id || ""),
    fee: price.fee,
    feeCents: price.feeCents,
    currency: price.currency,
    expiresAt,
    distanceMeters: distance?.value ? Number(distance.value) : undefined,
    raw: data,
  };
}

export async function createLalamoveDelivery(
  store: LalamoveStore,
  input: LalamoveCreateInput,
): Promise<LalamoveCreateResult> {
  const quotationId = String(input.quotationId || "").trim();
  if (!quotationId) {
    return {
      ok: false,
      orderId: "",
      status: "failed",
      message: "quotationId obrigatório.",
    };
  }

  const payload = {
    data: {
      quotationId,
      sender: {
        stopId: undefined as string | undefined,
        name: String(input.senderName || store.nome_empresa || "Loja").trim(),
        phone: String(input.senderPhone || "").trim(),
      },
      recipients: [
        {
          stopId: undefined as string | undefined,
          name: String(input.recipientName || "Cliente").trim(),
          phone: String(input.recipientPhone || "").trim(),
          remarks: String(input.remarks || "").trim() || undefined,
        },
      ],
      metadata: {
        partner: "MyNewStore",
        marketPref: resolveLalamoveMarket(store),
        ...(input.metadata || {}),
      },
    },
  };

  // Prefer stopIds from prior quotation when available
  const quoteGet = await lalamoveFetch(
    store,
    "GET",
    `/v3/quotations/${encodeURIComponent(quotationId)}`,
  );
  if (quoteGet.ok) {
    const q = (quoteGet.data.data || quoteGet.data) as Record<string, unknown>;
    const stops = Array.isArray(q.stops) ? (q.stops as Record<string, unknown>[]) : [];
    if (stops[0]?.stopId) {
      (payload.data.sender as { stopId?: string }).stopId = String(stops[0].stopId);
    }
    if (stops[1]?.stopId) {
      (
        payload.data.recipients[0] as { stopId?: string }
      ).stopId = String(stops[1].stopId);
    }
  }

  const res = await lalamoveFetch(store, "POST", "/v3/orders", payload);
  if (!res.ok) {
    const errMsg =
      String(
        (res.data as { message?: string }).message ||
          (res.data as { errors?: { message?: string }[] }).errors?.[0]
            ?.message ||
          "",
      ) || `Lalamove pedido falhou (${res.status}).`;
    return {
      ok: false,
      orderId: "",
      status: "failed",
      message: errMsg,
      raw: res.data,
    };
  }

  const data = (res.data.data || res.data) as Record<string, unknown>;
  const price = parsePriceBrl(data.priceBreakdown);
  return {
    ok: true,
    orderId: String(data.orderId || data.id || ""),
    status: String(data.status || "ASSIGNING_DRIVER"),
    shareLink: data.shareLink ? String(data.shareLink) : undefined,
    driverId: data.driverId ? String(data.driverId) : undefined,
    fee: price.fee,
    raw: data,
  };
}

export function storeFromSiteRow(row: Record<string, unknown>): LalamoveStore {
  const content =
    row.conteudo_json && typeof row.conteudo_json === "object"
      ? (row.conteudo_json as Record<string, unknown>)
      : {};
  return {
    id: String(row.id || ""),
    nome_empresa: (row.nome_empresa as string) || null,
    whatsapp: (row.whatsapp as string) || null,
    lalamove_enabled:
      row.lalamove_enabled != null
        ? Boolean(row.lalamove_enabled)
        : content.lalamove_enabled === true,
    lalamove_api_key:
      (row.lalamove_api_key as string) ||
      (content.lalamove_api_key as string) ||
      null,
    lalamove_api_secret:
      (row.lalamove_api_secret as string) ||
      (content.lalamove_api_secret as string) ||
      null,
    lalamove_market:
      (row.lalamove_market as string) ||
      (content.lalamove_market as string) ||
      "BR_SAO",
    uber_pickup_address:
      (row.uber_pickup_address as string) ||
      (content.uber_pickup_address as string) ||
      null,
    uber_pickup_phone:
      (row.uber_pickup_phone as string) ||
      (content.uber_pickup_phone as string) ||
      null,
    uber_pickup_name:
      (row.uber_pickup_name as string) ||
      (content.uber_pickup_name as string) ||
      null,
    conteudo_json: content,
  };
}

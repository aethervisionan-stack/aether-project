/**
 * Stripe Checkout (USD) for the English TestLineQi unlock.
 * Reads STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET. Never logs values.
 */

import { createHmac, timingSafeEqual } from "crypto";
import {
  iqAmountCents,
  iqItemDescription,
  type IqUnlockItemType,
} from "@/lib/iq-payment/pricing";

const STRIPE_API = "https://api.stripe.com/v1";

/** Computed access so the bundler does not inline the value at build time. */
function readServerEnv(name: string): string {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

export function stripeSecretKey(): string {
  return readServerEnv("STRIPE_SECRET_KEY");
}

export function stripeWebhookSecret(): string {
  return readServerEnv("STRIPE_WEBHOOK_SECRET");
}

/** Hosted Checkout does not send this to the browser. Read so the name stays wired. */
export function stripePublishableKey(): string {
  return readServerEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");
}

export function stripeSecretConfigured(): boolean {
  const key = stripeSecretKey();
  return key.startsWith("sk_") || key.startsWith("rk_");
}

export function stripeWebhookConfigured(): boolean {
  return stripeWebhookSecret().startsWith("whsec_");
}

export function redactSecrets(message: string): string {
  return message
    .replace(/\b(sk|rk|pk)_(live|test)_[A-Za-z0-9]+\b/g, "$1_$2_…")
    .replace(/\bwhsec_[A-Za-z0-9]+\b/g, "whsec_…")
    .replace(/\bBearer\s+[A-Za-z0-9._\-]+/gi, "Bearer …");
}

export type StripeCheckoutCreated = {
  id: string;
  url: string;
};

export type StripeCheckoutView = {
  id: string;
  paid: boolean;
  amountTotal: number;
  currency: string;
  iqSessionId: string | null;
  itemType: IqUnlockItemType | null;
};

function stripeUrls(
  origin: string,
  sessionId: string,
  itemType: IqUnlockItemType,
): { successUrl: string; cancelUrl: string } {
  const base = origin.replace(/\/$/, "");
  const common = `session_id=${encodeURIComponent(sessionId)}&itemType=${encodeURIComponent(itemType)}&provider=stripe&lang=en`;
  return {
    successUrl: `${base}/teste-qi?payment_return=1&${common}&stripe_session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${base}/teste-qi?payment_cancel=1&${common}`,
  };
}

function appendLine(
  params: URLSearchParams,
  index: number,
  cents: number,
  name: string,
) {
  params.set(`line_items[${index}][quantity]`, "1");
  params.set(`line_items[${index}][price_data][currency]`, "usd");
  params.set(`line_items[${index}][price_data][unit_amount]`, String(cents));
  params.set(`line_items[${index}][price_data][product_data][name]`, name);
}

export async function createStripeIqCheckout(input: {
  sessionId: string;
  itemType: IqUnlockItemType;
  origin: string;
}): Promise<StripeCheckoutCreated> {
  if (!stripeSecretConfigured()) {
    console.error("[iq-stripe] STRIPE_SECRET_KEY is not set");
    const err = new Error("Could not start checkout.") as Error & {
      status?: number;
    };
    err.status = 503;
    throw err;
  }

  const { successUrl, cancelUrl } = stripeUrls(
    input.origin,
    input.sessionId,
    input.itemType,
  );
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", successUrl);
  params.set("cancel_url", cancelUrl);
  params.set("client_reference_id", input.sessionId);
  params.set("metadata[product]", "testlineqi");
  params.set("metadata[sessionId]", input.sessionId);
  params.set("metadata[itemType]", input.itemType);
  params.set("metadata[currency]", "usd");
  params.set("payment_intent_data[metadata][product]", "testlineqi");
  params.set("payment_intent_data[metadata][sessionId]", input.sessionId);
  params.set("payment_intent_data[metadata][itemType]", input.itemType);

  if (input.itemType === "combo") {
    appendLine(
      params,
      0,
      iqAmountCents("en", "result"),
      iqItemDescription("en", "result"),
    );
    appendLine(
      params,
      1,
      iqAmountCents("en", "ai_upsell"),
      iqItemDescription("en", "ai_upsell"),
    );
  } else {
    appendLine(
      params,
      0,
      iqAmountCents("en", input.itemType),
      iqItemDescription("en", input.itemType),
    );
  }

  const res = await fetch(`${STRIPE_API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${stripeSecretKey()}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };
  if (!res.ok || !data.id || !data.url) {
    console.error(
      "[iq-stripe] checkout create failed",
      res.status,
      redactSecrets(data.error?.message || "stripe_error"),
    );
    const err = new Error("Could not start checkout.") as Error & {
      status?: number;
    };
    err.status = res.status >= 400 && res.status < 600 ? res.status : 502;
    throw err;
  }
  // Touch the publishable key without returning it. Checkout uses the secret.
  void stripePublishableKey();
  return { id: data.id, url: data.url };
}

function asItemType(raw: unknown): IqUnlockItemType | null {
  if (raw === "result" || raw === "ai_upsell" || raw === "combo") return raw;
  return null;
}

export async function retrieveStripeCheckout(
  stripeSessionId: string,
): Promise<StripeCheckoutView | null> {
  if (!stripeSessionId.startsWith("cs_") || !stripeSecretConfigured()) {
    return null;
  }
  const res = await fetch(
    `${STRIPE_API}/checkout/sessions/${encodeURIComponent(stripeSessionId)}`,
    { headers: { Authorization: `Bearer ${stripeSecretKey()}` } },
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    payment_status?: string;
    status?: string;
    amount_total?: number;
    currency?: string;
    client_reference_id?: string;
    metadata?: { sessionId?: string; itemType?: string; product?: string };
  };
  if (!data.id) return null;
  const metaSession = data.metadata?.sessionId || data.client_reference_id || null;
  return {
    id: data.id,
    paid: data.payment_status === "paid",
    amountTotal:
      typeof data.amount_total === "number" ? data.amount_total : 0,
    currency: (data.currency || "").toLowerCase(),
    iqSessionId:
      metaSession && metaSession.startsWith("iq_") ? metaSession : null,
    itemType: asItemType(data.metadata?.itemType),
  };
}

/** Paid USD charge that matches this IQ session and the pricing module. */
export function acceptedStripeCharge(
  session: StripeCheckoutView,
  iqSessionId: string,
): { itemType: IqUnlockItemType; amountCents: number } | null {
  if (!session.paid) return null;
  if (session.currency !== "usd") return null;
  if (!session.iqSessionId || session.iqSessionId !== iqSessionId) return null;
  const hinted = session.itemType;
  const candidates: IqUnlockItemType[] = hinted
    ? [hinted]
    : ["combo", "result", "ai_upsell"];
  for (const itemType of candidates) {
    const expected = iqAmountCents("en", itemType);
    if (session.amountTotal === expected) {
      return { itemType, amountCents: expected };
    }
  }
  return null;
}

export type StripeWebhookEvent = {
  id: string;
  type: string;
  session: StripeCheckoutView | null;
};

function parseSessionObject(raw: unknown): StripeCheckoutView | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as {
    id?: string;
    object?: string;
    payment_status?: string;
    status?: string;
    amount_total?: number;
    currency?: string;
    client_reference_id?: string;
    metadata?: { sessionId?: string; itemType?: string };
  };
  if (data.object && data.object !== "checkout.session") return null;
  if (!data.id || !data.id.startsWith("cs_")) return null;
  const metaSession = data.metadata?.sessionId || data.client_reference_id || null;
  return {
    id: data.id,
    paid: data.payment_status === "paid",
    amountTotal: typeof data.amount_total === "number" ? data.amount_total : 0,
    currency: (data.currency || "").toLowerCase(),
    iqSessionId:
      metaSession && metaSession.startsWith("iq_") ? metaSession : null,
    itemType: asItemType(data.metadata?.itemType),
  };
}

export function verifyAndParseStripeEvent(
  rawBody: string,
  signatureHeader: string | null,
): StripeWebhookEvent | null {
  const secret = stripeWebhookSecret();
  if (!stripeWebhookConfigured() || !signatureHeader) return null;
  const parts = signatureHeader.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3))
    .filter(Boolean);
  if (!timestamp || signatures.length === 0) return null;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return null;
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  const expectedBuf = Buffer.from(expected);
  const valid = signatures.some((sig) => {
    try {
      const got = Buffer.from(sig);
      return expectedBuf.length === got.length && timingSafeEqual(expectedBuf, got);
    } catch {
      return false;
    }
  });
  if (!valid) return null;
  let parsed: { id?: string; type?: string; data?: { object?: unknown } };
  try {
    parsed = JSON.parse(rawBody) as {
      id?: string;
      type?: string;
      data?: { object?: unknown };
    };
  } catch {
    return null;
  }
  if (!parsed.id || !parsed.type) return null;
  return {
    id: parsed.id,
    type: parsed.type,
    session: parseSessionObject(parsed.data?.object),
  };
}

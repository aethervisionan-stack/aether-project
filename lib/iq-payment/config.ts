/**
 * TestLineQi (`testlineqi`) post-test unlock.
 * Prices, currency, and provider live in `lib/iq-payment/pricing.ts`.
 * pt / pt-BR → BRL + InfinitePay Pix. en / en-US → USD + Stripe.
 * Public route: `/teste-qi` — keep payment / IA / logo intact.
 *
 * Two tiers on the same sessionId:
 * - result → resultUnlocked
 * - ai_upsell → aiUnlocked
 *
 * Shares InfinitePay credentials with Quiz Medieval (`lib/infinitepay/config`)
 * but uses separate APIs under `/api/payment/*` and `/api/iq-*`.
 */

import {
  appPublicUrl,
  canCreateRealCheckout,
  infinitepayApiKey,
  infinitepayHandle,
  infinitepaySimulateLocal,
  isRealApiKey,
  isPlaceholderHandle,
  normalizeHandle,
} from "@/lib/infinitepay/config";
import {
  IQ_AI_UPSELL_CENTS,
  IQ_RESULT_CENTS,
  formatIqMoney,
  iqAmountCents,
  iqItemDescription,
  type IqUnlockItemType,
} from "@/lib/iq-payment/pricing";

export {
  appPublicUrl,
  canCreateRealCheckout,
  infinitepayApiKey,
  infinitepayHandle,
  infinitepaySimulateLocal,
  isRealApiKey,
  isPlaceholderHandle,
  normalizeHandle,
};

export type { IqUnlockItemType };
export {
  IQ_AI_UPSELL_CENTS,
  IQ_RESULT_CENTS,
  formatIqMoney,
  iqAmountCents,
  iqChargeCentsForWebhook,
  iqItemDescription,
  iqQuote,
  normalizeIqPayLocale,
} from "@/lib/iq-payment/pricing";

/** Stage-1 result unlock in BRL cents (R$ 10,00). */
export function iqUnlockAmountCentavos(): number {
  return IQ_RESULT_CENTS;
}

/** Stage-2 AI upsell in BRL cents (R$ 5,00). */
export function iqAiUpsellAmountCentavos(): number {
  return IQ_AI_UPSELL_CENTS;
}

/** Portuguese / InfinitePay charge. English charges go through `iqAmountCents`. */
export function iqAmountCentavosForItemType(
  itemType: IqUnlockItemType,
): number {
  return iqAmountCents("pt", itemType);
}

export function iqUnlockAmountLabel(centavos = iqUnlockAmountCentavos()): string {
  const safe =
    typeof centavos === "number" && Number.isFinite(centavos) && centavos > 0
      ? Math.round(centavos)
      : iqUnlockAmountCentavos();
  return formatIqMoney(safe, "BRL");
}

/** Prefer a positive stored amount; never treat 0 as a real Pix price. */
export function coercePositiveCentavos(
  raw: unknown,
  fallback: number,
): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    return Math.floor(raw);
  }
  if (typeof raw === "string" && raw.trim()) {
    const n = Number.parseInt(raw.trim(), 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return fallback > 0 ? fallback : iqUnlockAmountCentavos();
}

export function parseIqUnlockItemType(
  raw: unknown,
): IqUnlockItemType | null {
  if (raw === "result" || raw === "ai_upsell" || raw === "combo") return raw;
  return null;
}

export const IQ_UNLOCK_DESCRIPTION = iqItemDescription("pt", "result");
export const IQ_AI_UPSELL_DESCRIPTION = iqItemDescription("pt", "ai_upsell");
export const IQ_COMBO_DESCRIPTION = iqItemDescription("pt", "combo");

export function iqDescriptionForItemType(
  itemType: IqUnlockItemType,
): string {
  return iqItemDescription("pt", itemType);
}

export function iqInfinitePayTierForItemType(
  itemType: IqUnlockItemType,
): string {
  if (itemType === "ai_upsell") return "iq_unlock_ai";
  if (itemType === "combo") return "iq_unlock_combo";
  return "iq_unlock_result";
}

/** Checkout line items for InfinitePay (combo = two priced rows). */
export function iqCheckoutItemsForItemType(itemType: IqUnlockItemType): Array<{
  quantity: number;
  price: number;
  description: string;
}> {
  if (itemType === "combo") {
    return [
      {
        quantity: 1,
        price: iqUnlockAmountCentavos(),
        description: IQ_UNLOCK_DESCRIPTION,
      },
      {
        quantity: 1,
        price: iqAiUpsellAmountCentavos(),
        description: IQ_AI_UPSELL_DESCRIPTION,
      },
    ];
  }
  return [
    {
      quantity: 1,
      price: iqAmountCentavosForItemType(itemType),
      description: iqDescriptionForItemType(itemType),
    },
  ];
}

/**
 * Local payment simulation gate (automated tests / missing creds only).
 *
 * Production default: OFF
 * - VERCEL_ENV=production → never
 * - INFINITEPAY_SIMULATE=0 → never
 * - Real InfinitePay creds → never (unless SIMULATE=1 for local QA)
 * - SIMULATE=1 → only on loopback request hosts
 * - No creds → loopback only (dev convenience; never on public hosts)
 *
 * Automated tests: start `npm run dev` with INFINITEPAY_SIMULATE=1, then
 * `npm run qa:iq-payment`. Do not leave SIMULATE=1 in production env.
 */
export function iqPaymentSimulateLocal(reqUrl?: string | null): boolean {
  if (process.env.INFINITEPAY_SIMULATE === "0") return false;
  if (process.env.VERCEL_ENV === "production") return false;
  if (process.env.INFINITEPAY_SIMULATE === "1") {
    return isLocalRequest(reqUrl);
  }
  // No usable InfinitePay creds: simulate only on loopback.
  if (canCreateRealCheckout()) return false;
  return isLocalRequest(reqUrl);
}

export function isLocalRequest(reqUrl?: string | null): boolean {
  if (!reqUrl) {
    const app = appPublicUrl().toLowerCase();
    return (
      app.includes("localhost") ||
      app.includes("127.0.0.1") ||
      app.includes("[::1]")
    );
  }
  try {
    const host = new URL(reqUrl).hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "[::1]"
    );
  } catch {
    return false;
  }
}

/** True when we can call InfinitePay for a real Pix / checkout charge. */
export function canCreateRealPix(): boolean {
  return canCreateRealCheckout();
}

function stripOrigin(value: string): string {
  return value.trim().replace(/\/$/, "");
}

function isLoopbackHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

function hostnameFromHeaderHost(host: string): string {
  const trimmed = host.trim();
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end === -1 ? trimmed : trimmed.slice(1, end);
  }
  return trimmed.split(":")[0] ?? trimmed;
}

/**
 * Origin for TestLineQi return URLs and webhooks.
 * A public request host wins over NEXT_PUBLIC_APP_URL, so a localhost value
 * copied into Vercel cannot send InfinitePay back to :3000/:3010.
 * Loopback requests keep the Host header (port included). Never uses :3000.
 */
export function iqRequestPublicOrigin(req?: Request | null): string {
  if (req) {
    const forwarded =
      req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      req.headers.get("host")?.trim() ||
      "";
    if (forwarded) {
      const loopback = isLoopbackHostname(hostnameFromHeaderHost(forwarded));
      const proto =
        req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
        (loopback ? "http" : "https");
      const scheme = proto === "http" ? "http" : "https";
      return `${scheme}://${forwarded}`;
    }
  }

  const fromEnv = firstPublicOrigin([
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
  ]);
  if (fromEnv) return fromEnv;

  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) {
    return stripOrigin(vercel.startsWith("http") ? vercel : `https://${vercel}`);
  }

  const loopback = stripOrigin(process.env.NEXT_PUBLIC_APP_URL ?? "");
  if (loopback && /^https?:\/\//i.test(loopback)) return loopback;
  return "http://127.0.0.1:3010";
}

function firstPublicOrigin(values: Array<string | undefined>): string | null {
  for (const raw of values) {
    const fromEnv = stripOrigin(raw ?? "");
    if (!fromEnv || !/^https?:\/\//i.test(fromEnv)) continue;
    try {
      if (!isLoopbackHostname(new URL(fromEnv).hostname)) return fromEnv;
    } catch {
      // Try the next configured origin.
    }
  }
  return null;
}

export function iqPixWebhookUrl(origin?: string | null): string {
  const base = stripOrigin(origin || iqRequestPublicOrigin());
  return `${base}/api/payment/pix/webhook`;
}

export function iqPaymentRedirectUrl(
  sessionId: string,
  orderNsu?: string | null,
  itemType?: IqUnlockItemType | null,
  origin?: string | null,
): string {
  const base = stripOrigin(origin || iqRequestPublicOrigin());
  const params = new URLSearchParams({
    payment_return: "1",
    session_id: sessionId,
  });
  // Keep order_nsu so AI upsell return can mark the right tier (not the
  // already-paid result order) even when InfinitePay drops other params.
  if (orderNsu && orderNsu.trim()) {
    params.set("order_nsu", orderNsu.trim());
  }
  if (itemType === "ai_upsell" || itemType === "combo" || itemType === "result") {
    params.set("itemType", itemType);
  }
  // This helper builds InfinitePay return URLs (Portuguese / BRL).
  params.set("lang", "pt");
  return `${base}/teste-qi?${params.toString()}`;
}

/** InfinitePay webhook endpoint used when creating checkout links. */
export function iqPaymentWebhookUrl(origin?: string | null): string {
  // Prefer pix webhook (handles InfinitePay payloads) so one URL covers unlock.
  return iqPixWebhookUrl(origin);
}

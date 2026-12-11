/** Client-safe helpers for Meta Pixel + GA4 on /loja/[slug]. */

export type StorefrontTrackingIds = {
  metaPixelId: string;
  ga4MeasurementId: string;
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

/** Meta Pixel IDs are numeric (optionally with spaces that we strip). */
export function normalizeMetaPixelId(raw: unknown): string {
  const digits = String(raw || "").replace(/\D+/g, "");
  if (digits.length < 5 || digits.length > 20) return "";
  return digits;
}

/** GA4 Measurement IDs look like G-XXXXXXXXXX. */
export function normalizeGa4MeasurementId(raw: unknown): string {
  const v = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  if (!/^G-[A-Z0-9]{6,20}$/.test(v)) return "";
  return v;
}

export function resolveStorefrontTrackingIds(opts: {
  metaPixelId?: unknown;
  ga4MeasurementId?: unknown;
  meta_pixel_id?: unknown;
  ga4_measurement_id?: unknown;
  content?: {
    metaPixelId?: unknown;
    ga4MeasurementId?: unknown;
  } | null;
}): StorefrontTrackingIds {
  return {
    metaPixelId:
      normalizeMetaPixelId(opts.metaPixelId) ||
      normalizeMetaPixelId(opts.meta_pixel_id) ||
      normalizeMetaPixelId(opts.content?.metaPixelId),
    ga4MeasurementId:
      normalizeGa4MeasurementId(opts.ga4MeasurementId) ||
      normalizeGa4MeasurementId(opts.ga4_measurement_id) ||
      normalizeGa4MeasurementId(opts.content?.ga4MeasurementId),
  };
}

type TrackValue = {
  value?: number;
  currency?: string;
  content_name?: string;
  content_ids?: string[];
  contents?: { id: string; quantity: number; item_price?: number }[];
  num_items?: number;
  transaction_id?: string;
};

function safeFbq(event: string, params?: TrackValue) {
  if (typeof window === "undefined") return;
  if (typeof window.fbq !== "function") return;
  try {
    if (params) window.fbq("track", event, params);
    else window.fbq("track", event);
  } catch {
    /* ignore tracker errors */
  }
}

function safeGtag(event: string, params?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (typeof window.gtag !== "function") return;
  try {
    window.gtag("event", event, params || {});
  } catch {
    /* ignore tracker errors */
  }
}

export function trackStorefrontPageView() {
  safeFbq("PageView");
  safeGtag("page_view");
}

export function trackStorefrontAddToCart(opts: {
  itemId: string;
  itemName: string;
  value: number;
  quantity?: number;
}) {
  const qty = Math.max(1, opts.quantity || 1);
  const value = Number.isFinite(opts.value) ? Number(opts.value) : 0;
  safeFbq("AddToCart", {
    content_ids: [opts.itemId],
    content_name: opts.itemName,
    contents: [{ id: opts.itemId, quantity: qty, item_price: value / qty }],
    currency: "BRL",
    value,
    num_items: qty,
  });
  safeGtag("add_to_cart", {
    currency: "BRL",
    value,
    items: [
      {
        item_id: opts.itemId,
        item_name: opts.itemName,
        quantity: qty,
        price: value / qty,
      },
    ],
  });
}

export function trackStorefrontPurchase(opts: {
  transactionId?: string;
  value: number;
  numItems?: number;
}) {
  const value = Number.isFinite(opts.value) ? Number(opts.value) : 0;
  safeFbq("Purchase", {
    currency: "BRL",
    value,
    num_items: opts.numItems,
    transaction_id: opts.transactionId,
  });
  safeGtag("purchase", {
    currency: "BRL",
    value,
    transaction_id: opts.transactionId || undefined,
  });
}

/** Meta standard Schedule + GA4 custom `schedule`. */
export function trackStorefrontSchedule(opts: {
  value?: number;
  contentName?: string;
}) {
  const value = Number.isFinite(opts.value) ? Number(opts.value) : undefined;
  safeFbq("Schedule", {
    currency: "BRL",
    value,
    content_name: opts.contentName,
  });
  safeGtag("schedule", {
    currency: "BRL",
    value,
    content_name: opts.contentName,
  });
}

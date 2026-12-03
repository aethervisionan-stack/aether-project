/** Client helpers for IQ unlock — never treat localStorage as authority. */

import {
  formatIqMoney,
  iqAmountCents,
  iqQuote,
  type IqCheckoutProvider,
  type IqPayCurrency,
} from "@/lib/iq-payment/pricing";

export type IqUnlockItemType = "result" | "ai_upsell" | "combo";

function quoteFor(locale: unknown, itemType: IqUnlockItemType) {
  const quote = iqQuote(locale, "en");
  return {
    quote,
    cents: iqAmountCents(quote.locale, itemType),
    label: formatIqMoney(iqAmountCents(quote.locale, itemType), quote.currency),
  };
}

function matchesCurrency(label: string, currency: IqPayCurrency): boolean {
  if (currency === "USD") return label.startsWith("US$");
  return label.startsWith("R$");
}

function publicCheckoutError(
  raw: string | null | undefined,
  fallback: string,
): string {
  const message = (raw ?? "").replace(/\s+/g, " ").trim();
  if (
    !message ||
    /sk_|rk_|pk_|whsec_|Bearer |inchk_|node_modules|at\s+\w+\s+\(/i.test(message)
  ) {
    return fallback;
  }
  return message.slice(0, 240);
}

function isZeroMoney(label: string): boolean {
  return /^(R\$|US\$)\s*0([.,]00)?$/.test(label);
}

export function createIqSessionId(): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 16)
      : `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  return `iq_${rand}`;
}

export type IqPixCreateResult = {
  paymentId: string;
  qrCode: string;
  qrCodeBase64: string;
  expiresAt: string;
  amountCentavos: number;
  amountLabel: string;
  itemType: IqUnlockItemType;
  provider?: IqCheckoutProvider;
  currency?: IqPayCurrency;
  simulated?: boolean;
  emvResolved?: boolean;
  checkoutUrl?: string | null;
  code?: string;
  notice?: string | null;
  canSimApprove?: boolean;
  alreadyUnlocked?: boolean;
  resultUnlocked?: boolean;
  aiUnlocked?: boolean;
};

export async function createIqPixPayment(
  sessionId: string,
  opts: {
    itemType?: IqUnlockItemType;
    includeAi?: boolean;
    locale?: unknown;
  } = {},
): Promise<IqPixCreateResult> {
  const itemType: IqUnlockItemType =
    opts.includeAi && (!opts.itemType || opts.itemType === "result")
      ? "combo"
      : (opts.itemType ?? "result");
  const priced = quoteFor(opts.locale, itemType);
  const endpoint =
    priced.quote.provider === "stripe"
      ? "/api/payment/stripe/create"
      : "/api/payment/pix/create";
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sessionId,
      itemType,
      includeAi: Boolean(opts.includeAi || itemType === "combo"),
      locale: priced.quote.locale,
    }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    paymentId?: string;
    qrCode?: string;
    qrCodeBase64?: string;
    expiresAt?: string;
    amountCentavos?: number;
    amountLabel?: string;
    itemType?: IqUnlockItemType;
    provider?: IqCheckoutProvider;
    currency?: IqPayCurrency;
    simulated?: boolean;
    emvResolved?: boolean;
    checkoutUrl?: string | null;
    code?: string;
    notice?: string | null;
    canSimApprove?: boolean;
    alreadyUnlocked?: boolean;
    resultUnlocked?: boolean;
    aiUnlocked?: boolean;
    unlocked?: boolean;
    error?: string;
  };

  if (data.alreadyUnlocked) {
    return {
      paymentId: data.paymentId || `already_${itemType}`,
      qrCode: "",
      qrCodeBase64: "",
      expiresAt: new Date().toISOString(),
      amountCentavos:
        typeof data.amountCentavos === "number" && data.amountCentavos > 0
          ? data.amountCentavos
          : priced.cents,
      amountLabel:
        typeof data.amountLabel === "string" &&
        matchesCurrency(data.amountLabel, priced.quote.currency)
          ? data.amountLabel
          : priced.label,
      itemType: data.itemType ?? itemType,
      provider: data.provider ?? priced.quote.provider,
      currency: data.currency ?? priced.quote.currency,
      alreadyUnlocked: true,
      resultUnlocked: Boolean(data.resultUnlocked ?? data.unlocked),
      aiUnlocked: Boolean(data.aiUnlocked),
      canSimApprove: false,
    };
  }

  const hasEmv = typeof data.qrCode === "string" && data.qrCode.startsWith("000201");
  const hasCheckout =
    typeof data.checkoutUrl === "string" && /^https?:\/\//i.test(data.checkoutUrl);
  const provider = data.provider ?? priced.quote.provider;
  const stripeReady = provider === "stripe" && hasCheckout;
  // Accept real EMV, hosted checkout (InfinitePay or Stripe), or honest simulation.
  if (!res.ok || !data.paymentId || !(hasEmv || hasCheckout || data.simulated || stripeReady)) {
    const fallback =
      priced.quote.locale === "pt"
        ? "Não foi possível gerar o Pix. Tente de novo — sua sessão permanece salva."
        : "Could not open checkout. Try again — your session is still saved.";
    throw new Error(publicCheckoutError(data.error, fallback));
  }
  const serverLabel =
    typeof data.amountLabel === "string" ? data.amountLabel.trim() : "";
  return {
    paymentId: data.paymentId,
    qrCode: hasEmv ? data.qrCode! : "",
    qrCodeBase64: data.qrCodeBase64 || "",
    expiresAt: data.expiresAt || new Date(Date.now() + 30 * 60_000).toISOString(),
    amountCentavos:
      typeof data.amountCentavos === "number" && data.amountCentavos > 0
        ? data.amountCentavos
        : priced.cents,
    amountLabel:
      serverLabel &&
      matchesCurrency(serverLabel, priced.quote.currency) &&
      !isZeroMoney(serverLabel)
        ? serverLabel
        : priced.label,
    itemType: data.itemType ?? itemType,
    provider,
    currency: data.currency ?? priced.quote.currency,
    simulated: data.simulated,
    emvResolved: Boolean(data.emvResolved && hasEmv),
    checkoutUrl: hasCheckout ? data.checkoutUrl : null,
    code: typeof data.code === "string" ? data.code : undefined,
    notice: typeof data.notice === "string" ? data.notice : null,
    canSimApprove: Boolean(data.canSimApprove ?? data.simulated),
    resultUnlocked: Boolean(data.resultUnlocked ?? data.unlocked),
    aiUnlocked: Boolean(data.aiUnlocked),
  };
}

export type IqUnlockStatus = {
  unlocked: boolean;
  resultUnlocked: boolean;
  aiUnlocked: boolean;
  itemType?: IqUnlockItemType;
  amountCentavos: number;
  amountLabel: string;
  resultAmountCentavos?: number;
  resultAmountLabel?: string;
  aiAmountCentavos?: number;
  aiAmountLabel?: string;
  comboAmountCentavos?: number;
  comboAmountLabel?: string;
  paymentId: string | null;
  order_nsu: string | null;
  canSimApprove?: boolean;
  simulated?: boolean;
  error?: string;
};

export type IqStatusPollHints = {
  simApprove?: boolean;
  itemType?: IqUnlockItemType;
  order_nsu?: string | null;
  transaction_nsu?: string | null;
  slug?: string | null;
  simulated?: boolean;
  locale?: unknown;
  stripeSessionId?: string | null;
};

function mapStatusPayload(data: {
  unlocked?: boolean;
  resultUnlocked?: boolean;
  aiUnlocked?: boolean;
  itemType?: IqUnlockItemType;
  amountCentavos?: number;
  amountLabel?: string;
  resultAmountCentavos?: number;
  resultAmountLabel?: string;
  aiAmountCentavos?: number;
  aiAmountLabel?: string;
  comboAmountCentavos?: number;
  comboAmountLabel?: string;
  paymentId?: string | null;
  order_nsu?: string | null;
  canSimApprove?: boolean;
  simulated?: boolean;
  error?: string;
  currency?: IqPayCurrency;
}, locale?: unknown): IqUnlockStatus {
  const itemType = data.itemType ?? "result";
  const priced = quoteFor(locale, itemType);
  const resultUnlocked = Boolean(
    data.resultUnlocked ?? data.unlocked ?? false,
  );
  const amountCentavos = iqAmountCents(priced.quote.locale, itemType);
  const rawLabel =
    typeof data.amountLabel === "string" ? data.amountLabel.trim() : "";
  const amountLabel =
    rawLabel &&
    matchesCurrency(rawLabel, priced.quote.currency) &&
    !isZeroMoney(rawLabel)
      ? rawLabel
      : priced.label;
  const pick = (raw: string | undefined, item: IqUnlockItemType) => {
    const text = raw?.trim() ?? "";
    return text &&
      matchesCurrency(text, priced.quote.currency) &&
      !isZeroMoney(text)
      ? text
      : formatIqMoney(iqAmountCents(priced.quote.locale, item), priced.quote.currency);
  };
  return {
    unlocked: resultUnlocked,
    resultUnlocked,
    aiUnlocked: Boolean(data.aiUnlocked),
    itemType: data.itemType,
    amountCentavos,
    amountLabel,
    resultAmountCentavos: iqAmountCents(priced.quote.locale, "result"),
    resultAmountLabel: pick(data.resultAmountLabel, "result"),
    aiAmountCentavos: iqAmountCents(priced.quote.locale, "ai_upsell"),
    aiAmountLabel: pick(data.aiAmountLabel, "ai_upsell"),
    comboAmountCentavos: iqAmountCents(priced.quote.locale, "combo"),
    comboAmountLabel: pick(data.comboAmountLabel, "combo"),
    paymentId: data.paymentId ?? data.order_nsu ?? null,
    order_nsu: data.order_nsu ?? data.paymentId ?? null,
    canSimApprove: Boolean(data.canSimApprove),
    simulated: Boolean(data.simulated),
    error: typeof data.error === "string" ? data.error : undefined,
  };
}

export async function fetchIqUnlockStatus(
  sessionId: string,
  opts: IqStatusPollHints = {},
): Promise<IqUnlockStatus> {
  const qs = new URLSearchParams({ sessionId });
  if (opts.simApprove) qs.set("simApprove", "1");
  if (opts.itemType) qs.set("itemType", opts.itemType);
  if (opts.order_nsu) qs.set("order_nsu", opts.order_nsu);
  if (opts.transaction_nsu) qs.set("transaction_nsu", opts.transaction_nsu);
  if (opts.slug) qs.set("slug", opts.slug);
  if (opts.simulated) qs.set("simulated", "1");
  if (opts.locale === "pt" || opts.locale === "en") qs.set("locale", opts.locale);
  if (opts.stripeSessionId) qs.set("stripe_session_id", opts.stripeSessionId);

  const hasReturnHints = Boolean(
    opts.order_nsu ||
      opts.transaction_nsu ||
      opts.slug ||
      opts.simApprove ||
      opts.stripeSessionId,
  );

  // Prefer POST when reconciling checkout return / sim — body carries full hints.
  const res = hasReturnHints
    ? await fetch(`/api/payment/pix/status?${qs.toString()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          sessionId,
          simApprove: Boolean(opts.simApprove),
          itemType: opts.itemType,
          order_nsu: opts.order_nsu ?? undefined,
          transaction_nsu: opts.transaction_nsu ?? undefined,
          slug: opts.slug ?? undefined,
          simulated: Boolean(opts.simulated),
          locale: opts.locale,
          stripeSessionId: opts.stripeSessionId ?? undefined,
        }),
      })
    : await fetch(`/api/payment/pix/status?${qs.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

  const data = (await res.json().catch(() => ({}))) as Parameters<
    typeof mapStatusPayload
  >[0];
  return mapStatusPayload(data, opts.locale);
}

export type IqPaymentReturnParams = {
  order_nsu: string | null;
  transaction_nsu: string | null;
  slug: string | null;
  simulated: boolean;
  session_id: string | null;
  itemType: IqUnlockItemType | null;
  stripeSessionId: string | null;
};

/** Parse InfinitePay redirect return query on /teste-qi. */
export function readIqPaymentReturnParams(
  search = typeof window !== "undefined" ? window.location.search : "",
): IqPaymentReturnParams | null {
  try {
    const params = new URLSearchParams(search);
    // InfinitePay often replaces our redirect query with only
    // transaction_id + receipt_url (dropping payment_return / session_id).
    if (
      params.get("payment_cancel") === "1" &&
      params.get("payment_return") !== "1"
    ) {
      return null;
    }
    const transaction_nsu =
      params.get("transaction_nsu") || params.get("transaction_id");
    const stripeSessionId = params.get("stripe_session_id");
    const paymentReturn =
      params.get("payment_return") === "1" ||
      params.has("order_nsu") ||
      params.has("transaction_nsu") ||
      params.has("transaction_id") ||
      params.has("receipt_url") ||
      Boolean(stripeSessionId && stripeSessionId.startsWith("cs_"));
    if (!paymentReturn) return null;
    const rawType = params.get("itemType");
    const itemType: IqUnlockItemType | null =
      rawType === "ai_upsell" || rawType === "combo" || rawType === "result"
        ? rawType
        : null;
    return {
      order_nsu: params.get("order_nsu"),
      transaction_nsu,
      slug: params.get("slug"),
      simulated:
        params.get("simulated") === "1" ||
        Boolean(transaction_nsu?.startsWith("SIM_")),
      session_id: params.get("session_id"),
      itemType,
      stripeSessionId:
        stripeSessionId && stripeSessionId.startsWith("cs_")
          ? stripeSessionId
          : null,
    };
  } catch {
    return null;
  }
}

/** Pending Pix checkout saved before same-tab InfinitePay redirect. */
export function iqPendingCheckoutProvider(pending: {
  provider?: string | null;
  paymentId?: string | null;
  order_nsu?: string | null;
}): IqCheckoutProvider {
  if (pending.provider === "stripe" || pending.provider === "infinitepay") {
    return pending.provider;
  }
  const id = `${pending.paymentId ?? ""} ${pending.order_nsu ?? ""}`;
  return id.includes("cs_") ? "stripe" : "infinitepay";
}

export function readIqPendingCheckout(sessionId?: string | null): {
  sessionId: string;
  paymentId?: string;
  order_nsu?: string;
  itemType: IqUnlockItemType;
  provider: IqCheckoutProvider;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem("iq_pix_pending");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      sessionId?: string;
      paymentId?: string;
      order_nsu?: string;
      itemType?: IqUnlockItemType;
      provider?: IqCheckoutProvider;
    };
    if (!parsed.sessionId?.startsWith("iq_")) return null;
    if (sessionId && parsed.sessionId !== sessionId) return null;
    const itemType: IqUnlockItemType =
      parsed.itemType === "ai_upsell" ||
      parsed.itemType === "combo" ||
      parsed.itemType === "result"
        ? parsed.itemType
        : "result";
    return {
      sessionId: parsed.sessionId,
      paymentId: parsed.paymentId,
      order_nsu: parsed.order_nsu ?? parsed.paymentId,
      itemType,
      provider: iqPendingCheckoutProvider(parsed),
    };
  } catch {
    return null;
  }
}

/**
 * Strip InfinitePay return noise from the URL, but KEEP `session_id` so F5 /
 * tab return can rehydrate the completed quiz without dumping on landing.
 *
 * MUST be called only from a React useEffect (after commit) — never from
 * render, setState updaters, or applyServerUnlock / other sync unlock paths.
 * Uses history.replaceState.
 */
export function cleanIqPaymentReturnUrl(opts?: {
  keepSessionId?: string | null;
}): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    const keepSessionId =
      (typeof opts?.keepSessionId === "string" && opts.keepSessionId.trim()) ||
      url.searchParams.get("session_id");
    const keys = [
      "payment_return",
      "order_nsu",
      "transaction_nsu",
      "transaction_id",
      "slug",
      "simulated",
      "capture_method",
      "receipt_url",
      "itemType",
      "stripe_session_id",
      "provider",
      "payment_cancel",
    ];
    let changed = false;
    for (const k of keys) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    }
    // Never drop a valid iq_ session id from the address bar.
    if (keepSessionId && keepSessionId.startsWith("iq_")) {
      if (url.searchParams.get("session_id") !== keepSessionId) {
        url.searchParams.set("session_id", keepSessionId);
        changed = true;
      }
    } else if (url.searchParams.has("session_id") && !keepSessionId) {
      // Stale non-iq ids (e.g. Stripe) — remove only when we have nothing to keep.
      url.searchParams.delete("session_id");
      changed = true;
    }
    if (changed) {
      const next = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState({}, "", next);
    }
  } catch {
    // ignore
  }
}

/**
 * Persist session_id in the URL for safe F5 / payment-return restore.
 * MUST be called only from a React useEffect (after commit) — never from
 * render or setState updaters. Uses history.replaceState.
 */
export function ensureIqSessionIdInUrl(sessionId: string | null | undefined): void {
  if (typeof window === "undefined") return;
  if (!sessionId || !sessionId.startsWith("iq_")) return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get("session_id") === sessionId) return;
    url.searchParams.set("session_id", sessionId);
    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState({}, "", next);
  } catch {
    // ignore
  }
}

/** Parse session id embedded in InfinitePay order_nsu (iq__iq_xxx__result__ts). */
export function extractIqSessionIdFromOrderNsu(
  orderNsu: string | null | undefined,
): string | null {
  if (!orderNsu || typeof orderNsu !== "string") return null;
  const parts = orderNsu.split("__");
  if (parts.length >= 3 && parts[0] === "iq" && parts[1]?.startsWith("iq_")) {
    return parts[1];
  }
  if (parts[0]?.startsWith("iq_")) return parts[0];
  return null;
}

export async function persistIqQuizSnapshot(
  sessionId: string,
  quizSnapshot: Record<string, unknown>,
): Promise<boolean> {
  try {
    const res = await fetch("/api/iq-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, quizSnapshot }),
      keepalive: true,
    });
    return res.ok;
  } catch (err) {
    console.warn("[iq-restore] snapshot persist failed", err);
    return false;
  }
}

export async function fetchIqQuizSnapshot(sessionId: string): Promise<{
  quizSnapshot: Record<string, unknown> | null;
  resultUnlocked: boolean;
  aiUnlocked: boolean;
} | null> {
  try {
    const qs = new URLSearchParams({ sessionId });
    const res = await fetch(`/api/iq-session?${qs.toString()}`, {
      method: "GET",
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      quizSnapshot?: Record<string, unknown> | null;
      resultUnlocked?: boolean;
      aiUnlocked?: boolean;
      ok?: boolean;
    };
    if (!res.ok) return null;
    return {
      quizSnapshot: data.quizSnapshot ?? null,
      resultUnlocked: Boolean(data.resultUnlocked),
      aiUnlocked: Boolean(data.aiUnlocked),
    };
  } catch (err) {
    console.warn("[iq-restore] snapshot fetch failed", err);
    return null;
  }
}

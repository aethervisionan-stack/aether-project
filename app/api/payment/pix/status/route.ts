import { NextResponse } from "next/server";
import {
  infinitepayApiKey,
  infinitepayHandle,
  iqAmountCentavosForItemType,
  iqPaymentSimulateLocal,
  isLocalRequest,
  isRealApiKey,
  parseIqUnlockItemType,
  type IqUnlockItemType,
} from "@/lib/iq-payment/config";
import {
  formatIqMoney,
  iqAmountCents,
  iqQuote,
} from "@/lib/iq-payment/pricing";
import {
  acceptedStripeCharge,
  redactSecrets,
  retrieveStripeCheckout,
} from "@/lib/iq-payment/stripe-checkout";
import { isInfinitePayPaidStatus } from "@/lib/iq-payment/infinitepay-pix";
import {
  extractItemTypeFromOrderNsu,
  getIqUnlockSession,
  isIqSessionAiUnlocked,
  isIqSessionResultUnlocked,
  markIqSessionPaid,
  orderBelongsToIqSession,
} from "@/lib/iq-payment/sessionUnlock";
import {
  getInfinitePayOrderAsync,
  markInfinitePayPaidAsync,
} from "@/lib/infinitepay/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sanitizeSessionId(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || !/^iq_[a-zA-Z0-9_-]+$/.test(trimmed)) return null;
  return trimmed;
}

function pickString(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function wantsSimApprove(url: URL, body?: { simApprove?: unknown }): boolean {
  const q =
    url.searchParams.get("simApprove") === "1" ||
    url.searchParams.get("simApprove") === "true";
  const b =
    body?.simApprove === true ||
    body?.simApprove === "1" ||
    body?.simApprove === 1;
  return q || b;
}

function detectPaidPayload(data: Record<string, unknown>): boolean {
  if (data.paid === true) return true;
  const status = String(data.status ?? data.payment_status ?? "").toLowerCase();
  return isInfinitePayPaidStatus(status);
}

function buildAuthHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const key = infinitepayApiKey();
  if (isRealApiKey(key)) {
    headers.Authorization = `Bearer ${key}`;
    headers["X-Api-Key"] = key;
  }
  return headers;
}

type ResolveOpts = {
  simApprove?: boolean;
  itemType?: IqUnlockItemType | null;
  order_nsu?: string | null;
  transaction_nsu?: string | null;
  slug?: string | null;
  simulated?: boolean;
  locale?: unknown;
  stripeSessionId?: string | null;
};

async function tryMarkFromStore(
  sessionId: string,
  orderNsu: string | null | undefined,
) {
  if (!orderNsu) return false;
  // Refuse cross-session unlock: a paid order_nsu must belong to this session.
  if (!(await orderBelongsToIqSession(sessionId, orderNsu))) return false;
  const order = await getInfinitePayOrderAsync(orderNsu);
  if (
    !order ||
    !(order.status === "paid" || isInfinitePayPaidStatus(order.status))
  ) {
    return false;
  }
  // Store row sessionId (when present) must also match.
  if (order.sessionId && order.sessionId !== sessionId) return false;
  const paidItem =
    extractItemTypeFromOrderNsu(orderNsu) ??
    (await getIqUnlockSession(sessionId))?.itemType ??
    "result";
  await markIqSessionPaid(sessionId, {
    paymentId: orderNsu,
    order_nsu: orderNsu,
    transaction_nsu: order.transaction_nsu,
    slug: order.slug,
    amountCentavos:
      order.amountCentavos ?? iqAmountCentavosForItemType(paidItem),
    simulated: Boolean(order.simulated),
    itemType: paidItem,
  });
  return true;
}

function focusOrderForItem(
  rec: Awaited<ReturnType<typeof getIqUnlockSession>>,
  focus: IqUnlockItemType,
): string | null {
  if (!rec) return null;
  if (focus === "ai_upsell") {
    return rec.aiOrderNsu || (rec.itemType === "ai_upsell" ? rec.order_nsu : null) || null;
  }
  if (focus === "combo") {
    return (
      (rec.itemType === "combo" ? rec.order_nsu : null) ||
      rec.order_nsu ||
      rec.resultOrderNsu ||
      null
    );
  }
  return (
    rec.resultOrderNsu ||
    (rec.itemType === "result" || rec.itemType === "combo"
      ? rec.order_nsu
      : null) ||
    null
  );
}

function tierSatisfied(
  focus: IqUnlockItemType,
  resultUnlocked: boolean,
  aiUnlocked: boolean,
): boolean {
  if (focus === "ai_upsell") return aiUnlocked;
  if (focus === "combo") return resultUnlocked && aiUnlocked;
  return resultUnlocked;
}

/**
 * Reconcile InfinitePay redirect return (order_nsu + transaction_nsu + slug)
 * or a pending store row. Must mark the *focus* tier (ai_upsell after result)
 * — never short-circuit on an already-paid result order while AI is still locked.
 */
async function reconcileReturnHints(
  sessionId: string,
  req: Request,
  opts: ResolveOpts,
): Promise<boolean> {
  const rec = await getIqUnlockSession(sessionId);
  const focusItem: IqUnlockItemType =
    opts.itemType ??
    (opts.order_nsu ? extractItemTypeFromOrderNsu(opts.order_nsu) : null) ??
    rec?.itemType ??
    "result";

  // Prefer caller hint only when it belongs to this session (anti-forge).
  const hintedOrder =
    opts.order_nsu && (await orderBelongsToIqSession(sessionId, opts.order_nsu))
      ? opts.order_nsu
      : null;
  const focusOrder = focusOrderForItem(rec, focusItem);
  const order_nsu =
    hintedOrder ||
    focusOrder ||
    rec?.order_nsu ||
    rec?.aiOrderNsu ||
    rec?.resultOrderNsu ||
    null;
  if (!order_nsu) return false;
  if (!(await orderBelongsToIqSession(sessionId, order_nsu))) return false;

  let marked = false;
  // Only treat store-paid as done for THIS order / focus — do not return early
  // just because the sibling result order is already paid.
  if (await tryMarkFromStore(sessionId, order_nsu)) marked = true;
  if (focusItem === "ai_upsell" || focusItem === "combo") {
    if (await tryMarkFromStore(sessionId, rec?.aiOrderNsu)) marked = true;
  }
  if (focusItem === "result" || focusItem === "combo") {
    if (await tryMarkFromStore(sessionId, rec?.resultOrderNsu)) marked = true;
  }

  const resultUnlocked = await isIqSessionResultUnlocked(sessionId);
  const aiUnlocked = await isIqSessionAiUnlocked(sessionId);
  if (tierSatisfied(focusItem, resultUnlocked, aiUnlocked)) {
    return true;
  }

  const transaction_nsu = opts.transaction_nsu;
  const localOrder = await getInfinitePayOrderAsync(order_nsu);
  if (localOrder?.sessionId && localOrder.sessionId !== sessionId) {
    return false;
  }
  const itemType: IqUnlockItemType =
    extractItemTypeFromOrderNsu(order_nsu) ??
    opts.itemType ??
    rec?.itemType ??
    focusItem;
  const amountCentavos =
    localOrder?.amountCentavos ??
    rec?.amountCentavos ??
    iqAmountCentavosForItemType(itemType);
  // InfinitePay often returns only transaction_id — reuse slug saved at create.
  const slug = opts.slug || localOrder?.slug || rec?.slug || null;

  // Dev-only sim return: never honor SIM_/simulated hints for real checkouts
  // or non-loopback hosts (prevents forged payment_return unlocks).
  const orderWasSimulated =
    Boolean(localOrder?.simulated) || Boolean(rec?.simulated);
  const allowSimReturn =
    isLocalRequest(req.url) &&
    Boolean(localOrder) &&
    (iqPaymentSimulateLocal(req.url) || orderWasSimulated);

  if (
    allowSimReturn &&
    transaction_nsu &&
    (opts.simulated ||
      transaction_nsu.startsWith("SIM_") ||
      orderWasSimulated)
  ) {
    await markInfinitePayPaidAsync(order_nsu, {
      transaction_nsu,
      slug: slug ?? undefined,
    });
    await markIqSessionPaid(sessionId, {
      paymentId: order_nsu,
      order_nsu,
      transaction_nsu,
      slug: slug ?? undefined,
      amountCentavos,
      simulated: true,
      itemType,
    });
    return true;
  }

  // Real checkout return: ask InfinitePay payment_check when we have hints.
  // Slug may come from create-time checkout URL if the return query omitted it.
  if (transaction_nsu && slug && isRealApiKey()) {
    try {
      const handle = infinitepayHandle();
      const res = await fetch(
        "https://api.checkout.infinitepay.io/payment_check",
        {
          method: "POST",
          headers: buildAuthHeaders(),
          body: JSON.stringify({
            handle,
            order_nsu,
            transaction_nsu,
            slug,
          }),
        },
      );
      const data = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (res.ok && detectPaidPayload(data)) {
        await markInfinitePayPaidAsync(order_nsu, {
          transaction_nsu,
          slug,
        });
        await markIqSessionPaid(sessionId, {
          paymentId: order_nsu,
          order_nsu,
          transaction_nsu,
          slug,
          amountCentavos,
          simulated: false,
          itemType,
        });
        return true;
      }
    } catch (err) {
      console.error("[iq-pix-status] payment_check failed", err);
    }
  }

  return marked;
}

async function resolveStatus(
  sessionId: string,
  req: Request,
  opts: ResolveOpts = {},
) {
  let resultUnlocked = await isIqSessionResultUnlocked(sessionId);
  let aiUnlocked = await isIqSessionAiUnlocked(sessionId);
  let rec = await getIqUnlockSession(sessionId);

  const focusItem: IqUnlockItemType =
    opts.itemType ??
    rec?.itemType ??
    (rec?.order_nsu ? extractItemTypeFromOrderNsu(rec.order_nsu) : null) ??
    "result";

  const stripeSessionId = opts.stripeSessionId?.startsWith("cs_")
    ? opts.stripeSessionId
    : rec?.order_nsu?.startsWith("cs_")
      ? rec.order_nsu
      : null;
  if (stripeSessionId) {
    try {
      const stripeSession = await retrieveStripeCheckout(stripeSessionId);
      const accepted = stripeSession
        ? acceptedStripeCharge(stripeSession, sessionId)
        : null;
      if (accepted) {
        await markIqSessionPaid(sessionId, {
          paymentId: stripeSessionId,
          order_nsu: stripeSessionId,
          amountCentavos: accepted.amountCents,
          simulated: false,
          itemType: accepted.itemType,
        });
      }
    } catch (err) {
      console.error("[iq-stripe-status] confirm failed", err);
    }
  }

  // Always try store + return-hint reconciliation first (webhook may lag).
  await reconcileReturnHints(sessionId, req, {
    ...opts,
    itemType: focusItem,
  });
  resultUnlocked = await isIqSessionResultUnlocked(sessionId);
  aiUnlocked = await isIqSessionAiUnlocked(sessionId);
  rec = await getIqUnlockSession(sessionId);

  // Localhost sim approve — loopback + (simulate gate OR pending simulated session).
  const local = isLocalRequest(req.url);
  const simGate =
    local &&
    (iqPaymentSimulateLocal(req.url) || Boolean(rec?.simulated));
  const focusUnlocked =
    focusItem === "ai_upsell"
      ? aiUnlocked
      : focusItem === "combo"
        ? resultUnlocked && aiUnlocked
        : resultUnlocked;

  if (!focusUnlocked && opts.simApprove && simGate) {
    const amountCentavos = iqAmountCentavosForItemType(focusItem);
    await markIqSessionPaid(sessionId, {
      paymentId: rec?.paymentId ?? `sim_approve_${focusItem}_${sessionId}`,
      order_nsu: rec?.order_nsu,
      amountCentavos,
      simulated: true,
      itemType: focusItem,
    });
    resultUnlocked = await isIqSessionResultUnlocked(sessionId);
    aiUnlocked = await isIqSessionAiUnlocked(sessionId);
  }

  const fresh = await getIqUnlockSession(sessionId);
  resultUnlocked =
    resultUnlocked || (await isIqSessionResultUnlocked(sessionId));
  aiUnlocked = aiUnlocked || (await isIqSessionAiUnlocked(sessionId));

  const labelLocale = iqQuote(
    opts.locale ?? (stripeSessionId ? "en" : "pt"),
    stripeSessionId ? "en" : "pt",
  );
  const amountCentavos = iqAmountCents(labelLocale.locale, focusItem);
  const freshFocusUnlocked =
    focusItem === "ai_upsell"
      ? aiUnlocked
      : focusItem === "combo"
        ? resultUnlocked && aiUnlocked
        : resultUnlocked;

  return {
    unlocked: resultUnlocked,
    resultUnlocked,
    aiUnlocked,
    itemType: focusItem,
    sessionId,
    status: fresh?.status ?? (resultUnlocked || aiUnlocked ? "paid" : "unknown"),
    paymentId: fresh?.paymentId ?? fresh?.order_nsu ?? null,
    order_nsu: fresh?.order_nsu ?? fresh?.paymentId ?? null,
    amountCentavos,
    amountLabel: formatIqMoney(amountCentavos, labelLocale.currency),
    currency: labelLocale.currency,
    provider: labelLocale.provider,
    locale: labelLocale.locale,
    resultAmountCentavos: iqAmountCents(labelLocale.locale, "result"),
    resultAmountLabel: formatIqMoney(
      iqAmountCents(labelLocale.locale, "result"),
      labelLocale.currency,
    ),
    aiAmountCentavos: iqAmountCents(labelLocale.locale, "ai_upsell"),
    aiAmountLabel: formatIqMoney(
      iqAmountCents(labelLocale.locale, "ai_upsell"),
      labelLocale.currency,
    ),
    comboAmountCentavos: iqAmountCents(labelLocale.locale, "combo"),
    comboAmountLabel: formatIqMoney(
      iqAmountCents(labelLocale.locale, "combo"),
      labelLocale.currency,
    ),
    paidAt: fresh?.paidAt ?? null,
    expiresAt: fresh?.expiresAt ?? null,
    simulated: Boolean(fresh?.simulated),
    canSimApprove:
      !freshFocusUnlocked &&
      local &&
      (iqPaymentSimulateLocal(req.url) ||
        Boolean(fresh?.simulated ?? rec?.simulated)),
  };
}

function parseReturnHints(
  url: URL,
  body?: {
    order_nsu?: unknown;
    transaction_nsu?: unknown;
    slug?: unknown;
    simulated?: unknown;
    locale?: unknown;
    lang?: unknown;
    stripeSessionId?: unknown;
    stripe_session_id?: unknown;
  },
): Pick<
  ResolveOpts,
  | "order_nsu"
  | "transaction_nsu"
  | "slug"
  | "simulated"
  | "locale"
  | "stripeSessionId"
> {
  return {
    order_nsu:
      pickString(body?.order_nsu) ||
      pickString(url.searchParams.get("order_nsu")),
    transaction_nsu:
      pickString(body?.transaction_nsu) ||
      pickString(url.searchParams.get("transaction_nsu")),
    slug:
      pickString(body?.slug) || pickString(url.searchParams.get("slug")),
    simulated:
      body?.simulated === true ||
      body?.simulated === "1" ||
      body?.simulated === 1 ||
      url.searchParams.get("simulated") === "1" ||
      url.searchParams.get("simulated") === "true",
    locale:
      body?.locale ??
      body?.lang ??
      url.searchParams.get("locale") ??
      url.searchParams.get("lang"),
    stripeSessionId:
      pickString(body?.stripeSessionId) ||
      pickString(body?.stripe_session_id) ||
      pickString(url.searchParams.get("stripe_session_id")) ||
      pickString(url.searchParams.get("stripeSessionId")),
  };
}

/**
 * Server source of truth for unlock. Client localStorage/query alone cannot unlock.
 * Polling: GET /api/payment/pix/status?sessionId=iq_…&itemType=result|ai_upsell|combo
 * Return reconcile: also pass order_nsu (+ transaction_nsu/slug when available).
 * Dev-only: &simApprove=1 on localhost marks simulated payment as paid.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sessionId = sanitizeSessionId(url.searchParams.get("sessionId"));
  if (!sessionId) {
    return NextResponse.json(
      {
        unlocked: false,
        resultUnlocked: false,
        aiUnlocked: false,
        error: "sessionId inválido",
        code: "BAD_SESSION",
      },
      { status: 400 },
    );
  }

  try {
    const payload = await resolveStatus(sessionId, req, {
      simApprove: wantsSimApprove(url),
      itemType: parseIqUnlockItemType(url.searchParams.get("itemType")),
      ...parseReturnHints(url),
    });
    return NextResponse.json(payload);
  } catch (err) {
    console.error(
      "[iq-pix-status]",
      redactSecrets(err instanceof Error ? err.message : "status_error"),
    );
    return NextResponse.json(
      {
        unlocked: false,
        resultUnlocked: false,
        aiUnlocked: false,
        error: "Não foi possível consultar o pagamento.",
        code: "SERVER_ERROR",
      },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      sessionId?: unknown;
      simApprove?: unknown;
      itemType?: unknown;
      order_nsu?: unknown;
      transaction_nsu?: unknown;
      slug?: unknown;
      simulated?: unknown;
      locale?: unknown;
      lang?: unknown;
      stripeSessionId?: unknown;
      stripe_session_id?: unknown;
    };
    const sessionId = sanitizeSessionId(
      typeof body.sessionId === "string" ? body.sessionId : "",
    );
    if (!sessionId) {
      return NextResponse.json(
        {
          unlocked: false,
          resultUnlocked: false,
          aiUnlocked: false,
          error: "sessionId inválido",
          code: "BAD_SESSION",
        },
        { status: 400 },
      );
    }
    const url = new URL(req.url);
    const payload = await resolveStatus(sessionId, req, {
      simApprove: wantsSimApprove(url, body),
      itemType:
        parseIqUnlockItemType(body.itemType) ??
        parseIqUnlockItemType(url.searchParams.get("itemType")),
      ...parseReturnHints(url, body),
    });
    return NextResponse.json(payload);
  } catch (err) {
    console.error(
      "[iq-pix-status]",
      redactSecrets(err instanceof Error ? err.message : "status_error"),
    );
    return NextResponse.json(
      {
        unlocked: false,
        resultUnlocked: false,
        aiUnlocked: false,
        error: "Não foi possível consultar o pagamento.",
        code: "SERVER_ERROR",
      },
      { status: 500 },
    );
  }
}

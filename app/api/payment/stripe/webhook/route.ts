import { NextResponse } from "next/server";
import { markIqSessionPaid } from "@/lib/iq-payment/sessionUnlock";
import { claimWebhookIdempotency } from "@/lib/infinitepay/store";
import {
  acceptedStripeCharge,
  redactSecrets,
  stripeWebhookConfigured,
  verifyAndParseStripeEvent,
} from "@/lib/iq-payment/stripe-checkout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAID_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
]);

/**
 * Stripe webhook for the English IQ unlock (USD).
 * Return-url confirmation also unlocks when the webhook has not arrived yet.
 */
export async function POST(req: Request) {
  if (!stripeWebhookConfigured()) {
    return NextResponse.json(
      { error: "Stripe webhook is not configured. Set STRIPE_WEBHOOK_SECRET." },
      { status: 503 },
    );
  }

  const raw = await req.text();
  const event = verifyAndParseStripeEvent(
    raw,
    req.headers.get("stripe-signature"),
  );
  if (!event) {
    return NextResponse.json(
      { error: "Invalid Stripe signature." },
      { status: 400 },
    );
  }

  if (!PAID_EVENTS.has(event.type) || !event.session) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const sessionId = event.session.iqSessionId;
  if (!sessionId) {
    return NextResponse.json({ ok: true, ignored: true, reason: "not_iq" });
  }

  const accepted = acceptedStripeCharge(event.session, sessionId);
  if (!accepted) {
    return NextResponse.json({
      ok: true,
      ignored: true,
      reason: "amount_or_currency",
    });
  }

  try {
    if (claimWebhookIdempotency(`iq-stripe:${event.id}`)) {
      return NextResponse.json({ ok: true, received: true, duplicate: true });
    }

    const paid = await markIqSessionPaid(sessionId, {
      paymentId: event.session.id,
      order_nsu: event.session.id,
      amountCentavos: accepted.amountCents,
      simulated: false,
      itemType: accepted.itemType,
    });

    return NextResponse.json({
      ok: true,
      sessionId,
      itemType: accepted.itemType,
      unlocked: Boolean(paid.resultUnlocked),
      resultUnlocked: Boolean(paid.resultUnlocked),
      aiUnlocked: Boolean(paid.aiUnlocked),
    });
  } catch (err) {
    console.error(
      "[iq-stripe-webhook]",
      redactSecrets(err instanceof Error ? err.message : "webhook_error"),
    );
    return NextResponse.json({ error: "Webhook failed." }, { status: 500 });
  }
}

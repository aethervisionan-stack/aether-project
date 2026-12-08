import { NextResponse } from "next/server";
import { verifyAsaasWebhookToken } from "@/lib/saas/asaas";
import {
  findSiteOrderByAsaasPaymentId,
  getSiteOrder,
  markSiteOrderPaid,
} from "@/lib/saas/site-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAID_EVENTS = new Set([
  "PAYMENT_RECEIVED",
  "PAYMENT_CONFIRMED",
  "PAYMENT_RECEIVED_IN_CASH",
]);

/**
 * POST /api/webhooks/asaas
 * On PAYMENT_RECEIVED / PAYMENT_CONFIRMED → mark order paid, then
 * call /api/delivery/99-dispatch (WhatsApp alert included there).
 */
export async function POST(request: Request) {
  if (!verifyAsaasWebhookToken(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const event = String(body.event || body.type || "").trim().toUpperCase();
    const payment =
      body.payment && typeof body.payment === "object"
        ? (body.payment as Record<string, unknown>)
        : body;

    if (!PAID_EVENTS.has(event) && !String(payment.status || "").match(/RECEIVED|CONFIRMED/i)) {
      return NextResponse.json({
        ok: true,
        ignored: true,
        event,
      });
    }

    const paymentId = String(payment.id || "").trim();
    const externalReference = String(
      payment.externalReference || payment.external_reference || "",
    ).trim();

    let order =
      (externalReference ? getSiteOrder(externalReference) : null) ||
      (paymentId ? findSiteOrderByAsaasPaymentId(paymentId) : null);

    if (!order) {
      return NextResponse.json(
        {
          ok: false,
          error: "order_not_found",
          paymentId,
          externalReference,
        },
        { status: 404 },
      );
    }

    if (order.status !== "paid") {
      order = markSiteOrderPaid(order.id) || order;
    }

    let uberDispatch: unknown = null;
    try {
      const { triggerUberDirectDispatch } = await import(
        "@/lib/saas/uber-direct-dispatch"
      );
      uberDispatch = await triggerUberDirectDispatch(order.id);
    } catch (err) {
      console.warn("[asaas webhook] uber dispatch failed", err);
      uberDispatch = { error: "uber_dispatch_failed" };
    }

    // Internal dispatch + WhatsApp (same origin) — skip 99 when Uber succeeded
    const origin = new URL(request.url).origin;
    let dispatch: unknown = null;
    if ((uberDispatch as { ok?: boolean } | null)?.ok) {
      dispatch = { skipped: true, reason: "uber_direct" };
    } else {
      try {
        const res = await fetch(`${origin}/api/delivery/99-dispatch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: order.id }),
        });
        dispatch = await res.json();
      } catch (err) {
        console.warn("[asaas webhook] 99-dispatch failed", err);
        dispatch = { error: "dispatch_call_failed" };
      }
    }

    return NextResponse.json({
      ok: true,
      event,
      orderId: order.id,
      status: order.status,
      uberDispatch,
      dispatch,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "webhook_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

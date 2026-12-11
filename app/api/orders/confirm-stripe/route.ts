import { NextResponse } from "next/server";
import {
  getSiteOrder,
  markSiteOrderPaid,
} from "@/lib/saas/site-orders";
import { getStripe, hasStripeSecretKey } from "@/lib/saas/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Validated return from Stripe Checkout (success_url).
 * Marks the store order paid only when the session itself is paid.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      orderId?: string;
      sessionId?: string;
    };
    const orderId = String(body.orderId || "").trim();
    const sessionId = String(body.sessionId || "").trim();
    if (!orderId || !sessionId || sessionId.includes("{")) {
      return NextResponse.json(
        { error: "orderId e sessionId são obrigatórios." },
        { status: 400 },
      );
    }

    const order = getSiteOrder(orderId);
    if (!order) {
      return NextResponse.json({ error: "order_not_found" }, { status: 404 });
    }
    if (order.pagamento_confirmado || order.status === "paid") {
      return NextResponse.json({ ok: true, already: true, orderId: order.id });
    }
    if (!hasStripeSecretKey()) {
      return NextResponse.json(
        { ok: false, awaiting: true },
        { status: 409 },
      );
    }

    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    const metaOrder = String(session.metadata?.orderId || "").trim();
    const paid = session.payment_status === "paid";
    if (!paid || (metaOrder && metaOrder !== order.id)) {
      return NextResponse.json(
        { ok: false, awaiting: true },
        { status: 409 },
      );
    }
    if (order.stripeSessionId && order.stripeSessionId !== session.id) {
      return NextResponse.json(
        { ok: false, awaiting: true },
        { status: 409 },
      );
    }

    const next = markSiteOrderPaid(order.id);
    return NextResponse.json({
      ok: true,
      orderId: next?.id || order.id,
      fila_status: next?.fila_status,
      pagamento_confirmado: true,
    });
  } catch (err) {
    console.error("[confirm-stripe]", err);
    return NextResponse.json(
      { error: "Não foi possível confirmar o pagamento do cartão." },
      { status: 400 },
    );
  }
}

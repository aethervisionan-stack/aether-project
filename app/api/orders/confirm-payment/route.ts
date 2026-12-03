import { NextResponse } from "next/server";
import {
  createSiteOrder,
  getSiteOrder,
  markSiteOrderPaid,
  type CreateSiteOrderInput,
  type SiteOrder,
} from "@/lib/saas/site-orders";

export const runtime = "nodejs";

async function trigger99Dispatch(
  request: Request,
  order: SiteOrder,
): Promise<unknown> {
  if (order.fulfillment !== "delivery") return null;
  const origin = new URL(request.url).origin;
  try {
    const res = await fetch(`${origin}/api/delivery/99-dispatch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id }),
    });
    return await res.json();
  } catch (err) {
    console.warn("[confirm-payment] 99-dispatch failed", err);
    return { error: "dispatch_call_failed" };
  }
}

/**
 * Completo checkout:
 * - POST body with order payload → creates order and immediately confirms (demo/local)
 * - POST/GET with { orderId } or ?orderId= → webhook-style confirm of an existing order
 * - On paid + delivery → hooks /api/delivery/99-dispatch (Plano B)
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    // Webhook / delayed confirm / "Simular Pagamento Aprovado" path
    const orderId =
      typeof body.orderId === "string"
        ? body.orderId
        : typeof body.id === "string"
          ? body.id
          : "";
    if (orderId && !body.items && !body.lines && !body.cart) {
      const paid = markSiteOrderPaid(orderId);
      if (!paid) {
        return NextResponse.json({ error: "order_not_found" }, { status: 404 });
      }
      const dispatch = await trigger99Dispatch(request, paid);
      return NextResponse.json({
        status: paid.status,
        order: paid,
        confirmed: true,
        source: body.simulate ? "simulate" : "webhook",
        dispatch,
        ticketMessage: paid.ticketMessage,
      });
    }

    const siteId = String(body.siteId || "").trim();
    const empresa = String(body.empresa || "").trim();
    const whatsapp = String(body.whatsapp || "").trim();
    if (!siteId || !empresa) {
      return NextResponse.json(
        { error: "siteId and empresa required" },
        { status: 400 },
      );
    }

    const payMethod = (body.payMethod || "pix") as CreateSiteOrderInput["payMethod"];
    const fulfillment = (body.fulfillment ||
      "pickup") as CreateSiteOrderInput["fulfillment"];
    const linesRaw = Array.isArray(body.lines)
      ? body.lines
      : Array.isArray(body.items)
        ? body.items
        : [];

    const lines = linesRaw
      .map((row) => {
        const r = (row || {}) as Record<string, unknown>;
        const product = (r.product || r) as Record<string, unknown>;
        const nome = String(product.nome || r.nome || "Item");
        const preco = Number(product.preco ?? r.preco ?? 0) || 0;
        const qty = Math.max(1, Number(r.qty ?? product.qty ?? 1) || 1);
        const id = String(product.id || r.id || nome);
        return {
          product: {
            id,
            nome,
            descricao: String(product.descricao || ""),
            preco,
            categoria: String(product.categoria || "Geral"),
            destaque: Boolean(product.destaque),
          },
          qty,
          subtotal: Number(r.subtotal ?? preco * qty) || preco * qty,
        };
      })
      .filter((l) => l.product.nome);

    if (lines.length === 0) {
      return NextResponse.json({ error: "items required" }, { status: 400 });
    }

    const total =
      Number(body.total) ||
      lines.reduce((sum, l) => sum + l.subtotal, 0);

    const order = createSiteOrder({
      siteId,
      empresa,
      whatsapp,
      payMethod:
        payMethod === "card" ||
        payMethod === "on_delivery" ||
        payMethod === "link"
          ? payMethod
          : "pix",
      fulfillment: fulfillment === "delivery" ? "delivery" : "pickup",
      customerName: String(body.customerName || "").trim(),
      address: String(body.address || "").trim(),
      notes: String(body.notes || "").trim(),
      lines,
      total,
      pixPayload:
        typeof body.pixPayload === "string" ? body.pixPayload : undefined,
    });

    // Immediate confirm (local/demo) + webhook-compatible paid state
    const paid = markSiteOrderPaid(order.id);

    const finalOrder = paid ?? order;
    const dispatch = await trigger99Dispatch(request, finalOrder);
    return NextResponse.json({
      status: finalOrder.status,
      order: finalOrder,
      confirmed: finalOrder.status === "paid",
      source: "immediate",
      ticketMessage: finalOrder.ticketMessage,
      dispatch,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "confirm_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Gateway webhook: ?orderId=… marks paid */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = searchParams.get("orderId") || searchParams.get("id");
    if (!orderId) {
      return NextResponse.json({ error: "orderId required" }, { status: 400 });
    }
    const existing = getSiteOrder(orderId);
    if (!existing) {
      return NextResponse.json({ error: "order_not_found" }, { status: 404 });
    }
    const paid = markSiteOrderPaid(orderId)!;
    const origin = new URL(request.url).origin;
    let dispatch: unknown = null;
    if (paid.fulfillment === "delivery") {
      try {
        const res = await fetch(`${origin}/api/delivery/99-dispatch`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId: paid.id }),
        });
        dispatch = await res.json();
      } catch {
        dispatch = { error: "dispatch_call_failed" };
      }
    }
    return NextResponse.json({
      status: paid.status,
      order: paid,
      confirmed: true,
      source: "webhook",
      dispatch,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "confirm_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

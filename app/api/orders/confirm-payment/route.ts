import { NextResponse } from "next/server";
import {
  createSiteOrder,
  getSiteOrder,
  markSiteOrderPaid,
  type CreateSiteOrderInput,
} from "@/lib/saas/site-orders";

export const runtime = "nodejs";

/**
 * Completo checkout:
 * - POST body with order payload → creates order and immediately confirms (demo/local)
 * - POST/GET with { orderId } or ?orderId= → webhook-style confirm of an existing order
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    // Webhook / delayed confirm path
    const orderId =
      typeof body.orderId === "string"
        ? body.orderId
        : typeof body.id === "string"
          ? body.id
          : "";
    if (orderId && !body.items && !body.lines) {
      const paid = markSiteOrderPaid(orderId);
      if (!paid) {
        return NextResponse.json({ error: "order_not_found" }, { status: 404 });
      }
      return NextResponse.json({
        status: paid.status,
        order: paid,
        confirmed: true,
        source: "webhook",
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
    const paid =
      payMethod === "on_delivery"
        ? markSiteOrderPaid(order.id) // still green "confirmado" for production queue
        : markSiteOrderPaid(order.id);

    const finalOrder = paid ?? order;
    return NextResponse.json({
      status: finalOrder.status,
      order: finalOrder,
      confirmed: finalOrder.status === "paid",
      source: "immediate",
      ticketMessage: finalOrder.ticketMessage,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "confirm_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Gateway webhook: ?orderId=… marks paid */
export async function GET(request: Request) {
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
  return NextResponse.json({
    status: paid.status,
    order: paid,
    confirmed: true,
    source: "webhook",
  });
}

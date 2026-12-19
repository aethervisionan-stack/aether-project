import { NextResponse } from "next/server";
import {
  createSiteOrder,
  flushLojaPedido,
  getSiteOrder,
  markSiteOrderPaid,
  patchSiteOrder,
  type CreateSiteOrderInput,
  type SiteOrder,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  couponDiscountBrl,
  findActiveCoupon,
  orderTotalBrl,
  parseStoreCoupons,
  resolveOwnDeliveryFeeBrl,
} from "@/lib/saas/delivery-ops";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";
import { parseSelectedComplements } from "@/lib/saas/complementos";
import { triggerUberDirectDispatch } from "@/lib/saas/uber-direct-dispatch";
import {
  canOfferUberDirectFreight,
  ensureFreshUberQuote,
  storeFromSiteRow,
} from "@/services/uberDirect";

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

async function refreshUberQuoteBeforePay(
  orderLike: {
    siteId: string;
    address: string;
    valorProdutos?: number;
    quote_id?: string;
    quote_expires_at?: string;
    uber_fee_cents?: number;
  },
): Promise<{
  quote_id?: string;
  quote_expires_at?: string;
  uber_fee_cents?: number;
  customer_fee_cents?: number;
  valorFreteUber?: number;
  refreshed?: boolean;
} | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("sites")
      .select("*")
      .eq("id", orderLike.siteId)
      .maybeSingle();
    if (!data) return null;
    const store = storeFromSiteRow(data as Record<string, unknown>);
    if (!canOfferUberDirectFreight(store)) return null;
    if (!orderLike.address.trim()) return null;

    const quote = await ensureFreshUberQuote(store, {
      dropoffAddress: orderLike.address,
      orderProductsBrl: orderLike.valorProdutos,
      quoteId: orderLike.quote_id,
      quoteExpiresAt: orderLike.quote_expires_at,
      uberFeeCents: orderLike.uber_fee_cents,
    });
    if (!quote.ok) return null;
    return {
      quote_id: quote.quote_id,
      quote_expires_at: quote.quote_expires_at,
      uber_fee_cents: quote.uber_fee_cents,
      customer_fee_cents: quote.customer_fee_cents,
      valorFreteUber: quote.fee,
      refreshed: quote.refreshed,
    };
  } catch (err) {
    console.warn("[confirm-payment] uber quote refresh failed", err);
    return null;
  }
}

/**
 * Completo checkout:
 * - POST body with order payload → creates order and immediately confirms (demo/local)
 * - POST/GET with { orderId } or ?orderId= → webhook-style confirm of an existing order
 * - On paid + delivery → Uber Direct dispatch (post-pay) + 99 fallback hook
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
      const existing = getSiteOrder(orderId);
      if (
        existing?.fulfillment === "delivery" &&
        existing.delivery_option !== "own"
      ) {
        const refreshed = await refreshUberQuoteBeforePay({
          siteId: existing.siteId,
          address: existing.address,
          valorProdutos: existing.valorProdutos,
          quote_id: existing.quote_id,
          quote_expires_at: existing.quote_expires_at,
          uber_fee_cents: existing.uber_fee_cents,
        });
        if (refreshed) {
          patchSiteOrder(orderId, {
            quote_id: refreshed.quote_id,
            quote_expires_at: refreshed.quote_expires_at,
            uber_fee_cents: refreshed.uber_fee_cents,
            customer_fee_cents: refreshed.customer_fee_cents,
            valorFreteUber: refreshed.valorFreteUber,
            total: Number(
              (
                (existing.valorProdutos || 0) + (refreshed.valorFreteUber || 0)
              ).toFixed(2),
            ),
          });
        }
      }

      const paid = markSiteOrderPaid(orderId);
      if (!paid) {
        return NextResponse.json({ error: "order_not_found" }, { status: 404 });
      }
      const uberDispatch =
        paid.delivery_option === "own"
          ? { ok: false, reason: "own_delivery" }
          : await triggerUberDirectDispatch(paid.id);
      const ownDelivery =
        paid.delivery_option === "own" ||
        (uberDispatch as { reason?: string })?.reason === "own_delivery";
      const dispatch99 = ownDelivery
        ? {
            skipped: true,
            reason:
              "own_delivery",
            message:
              "Aguardando envio próprio",
          }
        : (uberDispatch as { ok?: boolean; skipped?: boolean })?.ok ||
            (uberDispatch as { delivery?: { ok?: boolean } })?.delivery?.ok
          ? { skipped: true, reason: "uber_direct" }
          : await trigger99Dispatch(request, paid);
      return NextResponse.json({
        status: paid.status,
        order: getSiteOrder(paid.id) || paid,
        confirmed: true,
        source: body.simulate ? "simulate" : "webhook",
        uberDispatch,
        dispatch: dispatch99,
        ticketMessage: (getSiteOrder(paid.id) || paid).ticketMessage,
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
    if (payMethod === "card") {
      return NextResponse.json(
        {
          error:
            "Cartão só entra na cozinha depois que a Stripe confirmar o pagamento.",
        },
        { status: 409 },
      );
    }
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
          notes: String(r.notes || ""),
          complementos: parseSelectedComplements(r.complementos),
        };
      })
      .filter((l) => l.product.nome);

    if (lines.length === 0) {
      return NextResponse.json({ error: "items required" }, { status: 400 });
    }

    const valorProdutos =
      Number(body.valorProdutos) ||
      lines.reduce((sum, l) => sum + l.subtotal, 0);
    const address = String(body.address || "").trim();

    const rawDeliveryOption = String(
      body.delivery_option || body.deliveryOption || "",
    )
      .trim()
      .toLowerCase();
    const delivery_option: "uber" | "own" | undefined =
      rawDeliveryOption === "uber" ||
      rawDeliveryOption === "own" 
        ? (rawDeliveryOption as "uber" | "own")
        : undefined;

    let quote_id = String(body.quote_id || body.uberQuoteId || "").trim() || undefined;
    let quote_expires_at =
      String(body.quote_expires_at || body.quoteExpiresAt || "").trim() ||
      undefined;
    let uber_fee_cents =
      Number(body.uber_fee_cents ?? body.uberFeeCents) || undefined;
    let customer_fee_cents =
      Number(body.customer_fee_cents ?? body.customerFeeCents) || undefined;
    let valorFreteUber =
      Number(body.valorFreteUber ?? body.valorFrete99 ?? 0) || 0;

    if (
      fulfillment === "delivery" &&
      delivery_option !== "own"
    ) {
      const refreshed = await refreshUberQuoteBeforePay({
        siteId,
        address,
        valorProdutos,
        quote_id,
        quote_expires_at,
        uber_fee_cents,
      });
      if (refreshed) {
        quote_id = refreshed.quote_id;
        quote_expires_at = refreshed.quote_expires_at;
        uber_fee_cents = refreshed.uber_fee_cents;
        customer_fee_cents = refreshed.customer_fee_cents;
        valorFreteUber = refreshed.valorFreteUber || 0;
      }
    }

    let couponCode = "";
    let couponDiscount = 0;
    if (delivery_option === "own" || body.couponCode || body.coupon) {
      const supabase = getSupabaseAdmin();
      const { data: siteRow } = await supabase
        .from("sites")
        .select("conteudo_json, cidade, estilo")
        .eq("id", siteId)
        .maybeSingle();
      const content = withContentDefaults(
        (siteRow?.conteudo_json || {}) as Partial<ConteudoSite>,
        { cidade: String(siteRow?.cidade || ""), estilo: siteRow?.estilo },
      );
      if (fulfillment === "delivery" && delivery_option === "own") {
        valorFreteUber = resolveOwnDeliveryFeeBrl(content, {
          fulfillment,
          productsBrl: valorProdutos,
          bairro: String(body.bairro || ""),
          address,
        });
      }
      const coupon = findActiveCoupon(
        parseStoreCoupons(content.store_coupons),
        String(body.couponCode || body.coupon || ""),
      );
      couponCode = coupon?.code || "";
      couponDiscount = couponDiscountBrl(coupon, valorProdutos);
    }

    const total = orderTotalBrl(
      valorProdutos,
      valorFreteUber,
      couponDiscount,
    );

    const order = createSiteOrder({
      siteId,
      empresa,
      whatsapp,
      payMethod:
        payMethod === "on_delivery" || payMethod === "link" ? payMethod : "pix",
      fulfillment: fulfillment === "delivery" ? "delivery" : "pickup",
      customerName: String(body.customerName || "").trim(),
      address,
      notes: String(body.notes || "").trim(),
      lines,
      total,
      couponCode: couponCode || undefined,
      couponDiscount,
      bairro: String(body.bairro || "").trim() || undefined,
      changeFor: Number(body.changeFor) || undefined,
      pixPayload:
        typeof body.pixPayload === "string" ? body.pixPayload : undefined,
      valorProdutos: Number(valorProdutos.toFixed(2)),
      valorFrete99: Number(valorFreteUber.toFixed(2)),
      valorFreteUber:
        delivery_option === "own"
          ? undefined
          : Number(valorFreteUber.toFixed(2)),
      quote_id:
        delivery_option === "own" ? undefined : quote_id,
      quote_expires_at:
        delivery_option === "own"
          ? undefined
          : quote_expires_at,
      uber_fee_cents:
        delivery_option === "own"
          ? undefined
          : uber_fee_cents,
      customer_fee_cents:
        delivery_option === "own"
          ? undefined
          : customer_fee_cents,
      delivery_option,
      fulfillment_status:
        delivery_option === "own"
          ? "awaiting_own_delivery"
          : undefined,
    });

    // Immediate confirm (local/demo) + webhook-compatible paid state
    const paid = markSiteOrderPaid(order.id);
    const finalOrder = paid ?? order;
    const uberDispatch =
      delivery_option === "own"
        ? { ok: false, reason: "own_delivery" }
        : await triggerUberDirectDispatch(finalOrder.id);
    const ownDelivery =
      delivery_option === "own" ||
      (uberDispatch as { reason?: string })?.reason === "own_delivery";
    const dispatch99 = ownDelivery
      ? {
          skipped: true,
          reason:
            "own_delivery",
          message:
            "Aguardando envio próprio",
        }
      : (uberDispatch as { ok?: boolean })?.ok
        ? { skipped: true, reason: "uber_direct" }
        : await trigger99Dispatch(request, finalOrder);

    const latest = getSiteOrder(finalOrder.id) || finalOrder;
    await flushLojaPedido(latest.id);
    return NextResponse.json({
      status: latest.status,
      order: latest,
      confirmed: latest.status === "paid",
      source: "immediate",
      ticketMessage: latest.ticketMessage,
      uberDispatch,
      dispatch: dispatch99,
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
    if (
      existing.fulfillment === "delivery" &&
      existing.delivery_option !== "own"
    ) {
      const refreshed = await refreshUberQuoteBeforePay({
        siteId: existing.siteId,
        address: existing.address,
        valorProdutos: existing.valorProdutos,
        quote_id: existing.quote_id,
        quote_expires_at: existing.quote_expires_at,
        uber_fee_cents: existing.uber_fee_cents,
      });
      if (refreshed) {
        patchSiteOrder(orderId, {
          quote_id: refreshed.quote_id,
          quote_expires_at: refreshed.quote_expires_at,
          uber_fee_cents: refreshed.uber_fee_cents,
          customer_fee_cents: refreshed.customer_fee_cents,
          valorFreteUber: refreshed.valorFreteUber,
        });
      }
    }
    const paid = markSiteOrderPaid(orderId)!;
    const uberDispatch =
      paid.delivery_option === "own"
        ? { ok: false, reason: "own_delivery" }
        : await triggerUberDirectDispatch(paid.id);
    let dispatch: unknown = null;
    if (
      paid.delivery_option === "own" ||
      (uberDispatch as { reason?: string })?.reason === "own_delivery"
    ) {
      dispatch = {
        skipped: true,
        reason:
          "own_delivery",
        message:
          "Aguardando envio próprio",
      };
    } else if (
      !(uberDispatch as { ok?: boolean })?.ok &&
      paid.fulfillment === "delivery"
    ) {
      const origin = new URL(request.url).origin;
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
      order: getSiteOrder(paid.id) || paid,
      confirmed: true,
      source: "webhook",
      uberDispatch,
      dispatch,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "confirm_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

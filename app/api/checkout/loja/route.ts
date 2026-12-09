import { NextResponse } from "next/server";
import {
  appBaseUrl,
  createDestinationCheckoutSession,
} from "@/lib/saas/stripe";
import {
  createSiteOrder,
  patchSiteOrder,
  type CreateSiteOrderInput,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults } from "@/lib/saas/types";
import {
  getOwnDeliveryFeeBrl,
  offersOwnDelivery,
  offersUberDelivery,
} from "@/lib/saas/flexible-delivery";
import {
  canOfferUberDirectFreight,
  ensureFreshUberQuote,
  storeFromSiteRow,
} from "@/services/uberDirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/checkout/loja
 * End-customer store checkout via Stripe Connect Destination Charges.
 * mode=payment, transfer_data.destination = loja.stripe_account_id,
 * application_fee_amount = uber_fee_cents when Uber delivery (else 0).
 * Card + Pix (Pix fallback).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const siteId = String(body.siteId || "").trim();
    const empresa = String(body.empresa || "").trim();
    const whatsapp = String(body.whatsapp || "").trim();

    if (!siteId || !empresa) {
      return NextResponse.json(
        { error: "siteId and empresa required" },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: site, error: siteErr } = await supabase
      .from("sites")
      .select("*")
      .eq("id", siteId)
      .maybeSingle();
    if (siteErr) throw siteErr;
    if (!site) {
      return NextResponse.json({ error: "site_not_found" }, { status: 404 });
    }

    const content = withContentDefaults(
      site.conteudo_json as Record<string, unknown>,
      { cidade: String(site.cidade || ""), estilo: site.estilo },
    );
    const stripeAccountId = String(
      body.stripeAccountId ||
        body.stripe_account_id ||
        content.stripe_account_id ||
        "",
    ).trim();

    if (!stripeAccountId || !content.stripe_connect_enabled) {
      return NextResponse.json(
        {
          error: "stripe_connect_required",
          message:
            "Loja ainda não conectou a conta bancária. Use WhatsApp para pedidos.",
          whatsappFallback: true,
          stripe_connect_enabled: Boolean(content.stripe_connect_enabled),
          stripe_account_id: stripeAccountId || "",
        },
        { status: 409 },
      );
    }

    const fulfillment =
      body.fulfillment === "delivery" ? "delivery" : "pickup";
    const linesRaw = Array.isArray(body.cart)
      ? body.cart
      : Array.isArray(body.lines)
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
      return NextResponse.json({ error: "cart/items required" }, { status: 400 });
    }

    const valorProdutos = Number(
      body.valorProdutos ??
        lines.reduce((sum, l) => sum + l.subtotal, 0),
    );
    const address = String(body.address || "").trim();

    const store = storeFromSiteRow(site as Record<string, unknown>);
    const rawDeliveryOption = String(
      body.delivery_option || body.deliveryOption || "",
    )
      .trim()
      .toLowerCase();
    let delivery_option:
      | "uber"
      | "own"
      | "lalamove"
      | undefined =
      rawDeliveryOption === "uber" ||
      rawDeliveryOption === "own" ||
      rawDeliveryOption === "lalamove"
        ? (rawDeliveryOption as "uber" | "own" | "lalamove")
        : undefined;
    if (fulfillment === "delivery" && !delivery_option) {
      if (offersOwnDelivery(store)) {
        delivery_option = "own";
      } else if (offersUberDelivery(store) && canOfferUberDirectFreight(store)) {
        delivery_option = "uber";
      } else if (offersOwnDelivery(store)) {
        delivery_option = "own";
      }
    }

    let valorFrete99 =
      fulfillment === "delivery"
        ? Math.max(0, Number(body.valorFrete99 ?? body.frete99 ?? 0) || 0)
        : 0;
    let quote_id = String(body.quote_id || body.uberQuoteId || "").trim() || undefined;
    let quote_expires_at =
      String(body.quote_expires_at || body.quoteExpiresAt || "").trim() ||
      undefined;
    let uber_fee_cents =
      Number(body.uber_fee_cents ?? body.uberFeeCents) || undefined;
    let customer_fee_cents =
      Number(body.customer_fee_cents ?? body.customerFeeCents) || undefined;
    let valorFreteUber =
      Number(body.valorFreteUber) || undefined;

    // Before creating payment: refresh Uber quote if expired / apply pass-through
    if (fulfillment === "delivery" && delivery_option === "uber") {
      try {
        if (canOfferUberDirectFreight(store) && address) {
          const quote = await ensureFreshUberQuote(store, {
            dropoffAddress: address,
            orderProductsBrl: valorProdutos,
            quoteId: quote_id,
            quoteExpiresAt: quote_expires_at,
            uberFeeCents: uber_fee_cents,
          });
          if (quote.ok) {
            quote_id = quote.quote_id;
            quote_expires_at = quote.quote_expires_at;
            uber_fee_cents = quote.uber_fee_cents;
            customer_fee_cents = quote.customer_fee_cents;
            valorFreteUber = quote.fee;
            valorFrete99 = quote.fee;
          }
        }
      } catch (err) {
        console.warn("[checkout/loja] uber quote refresh failed", err);
      }
    } else if (fulfillment === "delivery" && delivery_option === "own") {
      const ownFee = getOwnDeliveryFeeBrl(store, valorProdutos);
      valorFrete99 = ownFee;
      valorFreteUber = undefined;
      quote_id = undefined;
      quote_expires_at = undefined;
      uber_fee_cents = undefined;
      customer_fee_cents = undefined;
    } else if (fulfillment === "delivery" && delivery_option === "lalamove") {
      const fee = Math.max(0, Number(body.valorFreteUber ?? body.valorFrete99 ?? 0) || 0);
      valorFrete99 = fee;
      valorFreteUber = fee || undefined;
      // Keep quote_id (Lalamove quotationId) for 1-click dispatch
      uber_fee_cents = undefined;
      customer_fee_cents = undefined;
    }

    const total = Number((valorProdutos + valorFrete99).toFixed(2));

    const buyer =
      body.buyer && typeof body.buyer === "object"
        ? (body.buyer as Record<string, unknown>)
        : {};
    const customerName = String(
      buyer.name || body.customerName || "",
    ).trim();
    const buyerEmail = String(buyer.email || body.buyerEmail || "").trim();

    const orderInput: CreateSiteOrderInput = {
      siteId,
      empresa: empresa || String(site.nome_empresa || ""),
      whatsapp: whatsapp || String(site.whatsapp || ""),
      payMethod: "card",
      fulfillment,
      customerName,
      address,
      notes: String(body.notes || "").trim(),
      lines,
      total,
      valorProdutos: Number(valorProdutos.toFixed(2)),
      valorFrete99: Number(valorFrete99.toFixed(2)),
      valorFreteUber:
        valorFreteUber != null
          ? Number(valorFreteUber.toFixed(2))
          : Number(valorFrete99.toFixed(2)),
      buyerEmail,
      quote_id: delivery_option === "uber" ? quote_id : undefined,
      quote_expires_at:
        delivery_option === "uber" ? quote_expires_at : undefined,
      uber_fee_cents: delivery_option === "uber" ? uber_fee_cents : undefined,
      customer_fee_cents:
        delivery_option === "uber" ? customer_fee_cents : undefined,
      delivery_option,
    };

    const order = createSiteOrder(orderInput);
    const base = appBaseUrl(request);
    const slugOrId = encodeURIComponent(
      String(site.dominio || site.id || siteId),
    );
    const successUrl = String(
      body.successUrl ||
        `${base}/loja/${slugOrId}?pedido=sucesso&order_id=${encodeURIComponent(order.id)}&session_id={CHECKOUT_SESSION_ID}`,
    ).trim();
    const cancelUrl = String(
      body.cancelUrl ||
        `${base}/loja/${slugOrId}?pedido=cancelado&order_id=${encodeURIComponent(order.id)}`,
    ).trim();

    const checkout = await createDestinationCheckoutSession({
      orderId: order.id,
      siteId,
      empresa: orderInput.empresa,
      stripeAccountId,
      valorProdutos: orderInput.valorProdutos!,
      valorFrete99: orderInput.valorFrete99!,
      uberFeeCents:
        delivery_option === "uber"
          ? orderInput.uber_fee_cents || uber_fee_cents || 0
          : 0,
      quoteId: delivery_option === "uber" ? orderInput.quote_id || quote_id : undefined,
      successUrl,
      cancelUrl,
      customerEmail: buyerEmail || undefined,
      lineItems: lines.map((l) => ({
        nome: l.product.nome,
        qty: l.qty,
        unitAmountCents: Math.max(
          0,
          Math.round((l.subtotal / Math.max(1, l.qty)) * 100),
        ),
      })),
    });

    const patched = patchSiteOrder(order.id, {
      stripeSessionId: checkout.sessionId,
    });

    return NextResponse.json({
      ok: true,
      orderId: order.id,
      order: patched || order,
      sessionId: checkout.sessionId,
      url: checkout.url,
      total: checkout.total,
      valorProdutos: checkout.valorProdutos,
      valorFrete99: checkout.valorFrete99,
      lojistaNet: checkout.lojistaNet,
      application_fee_amount: checkout.applicationFeeAmount,
      plataformaComissaoPct: 0,
      simulated: checkout.simulated,
      status: "pending",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "checkout_loja_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

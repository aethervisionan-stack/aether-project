import { NextResponse } from "next/server";
import {
  appBaseUrl,
  createDestinationCheckoutSession,
  FRETE_99_PADRAO,
} from "@/lib/saas/stripe";
import {
  createSiteOrder,
  patchSiteOrder,
  type CreateSiteOrderInput,
} from "@/lib/saas/site-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/loja/checkout-split
 * Creates a pending order + Stripe Checkout with Destination Charges:
 * - transfer_data.destination → lojista (produtos)
 * - application_fee_amount → plataforma (frete 99)
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;

    const siteId = String(body.siteId || "").trim();
    const empresa = String(body.empresa || "").trim();
    const whatsapp = String(body.whatsapp || "").trim();
    const stripeAccountId = String(
      body.stripeAccountId ||
        body.stripe_account_id ||
        body.lojistaWalletId ||
        body.asaas_wallet_id ||
        "",
    ).trim();

    if (!siteId || !empresa) {
      return NextResponse.json(
        { error: "siteId and empresa required" },
        { status: 400 },
      );
    }
    if (!stripeAccountId) {
      return NextResponse.json(
        {
          error:
            "stripe_account_id required — use Conectar Conta Bancária (Stripe Connect)",
        },
        { status: 400 },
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
    const valorFrete99 =
      fulfillment === "delivery"
        ? Number(body.valorFrete99 ?? body.frete99 ?? FRETE_99_PADRAO) ||
          FRETE_99_PADRAO
        : 0;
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
      empresa,
      whatsapp,
      payMethod: "card",
      fulfillment,
      customerName,
      address: String(body.address || "").trim(),
      notes: String(body.notes || "").trim(),
      lines,
      total,
      lojistaWalletId: stripeAccountId,
      valorProdutos: Number(valorProdutos.toFixed(2)),
      valorFrete99: Number(valorFrete99.toFixed(2)),
      buyerEmail,
    };

    const order = createSiteOrder(orderInput);
    const base = appBaseUrl(request);
    const successUrl = String(
      body.successUrl ||
        `${base}/preview/${siteId}?pedido=sucesso&order_id=${order.id}&session_id={CHECKOUT_SESSION_ID}`,
    ).trim();
    const cancelUrl = String(
      body.cancelUrl ||
        `${base}/preview/${siteId}?pedido=cancelado&order_id=${order.id}`,
    ).trim();

    const checkout = await createDestinationCheckoutSession({
      orderId: order.id,
      siteId,
      empresa,
      stripeAccountId,
      valorProdutos: orderInput.valorProdutos!,
      valorFrete99: orderInput.valorFrete99!,
      successUrl,
      cancelUrl,
      customerEmail: buyerEmail || undefined,
      lineItems: lines.map((l) => ({
        nome: l.product.nome,
        qty: l.qty,
        unitAmountCents: Math.round(l.product.preco * 100),
      })),
    });

    const patched = patchSiteOrder(order.id, {
      stripeSessionId: checkout.sessionId,
      lojistaWalletId: stripeAccountId,
      // Clear legacy Asaas payment id
      asaasPaymentId: undefined,
    });

    return NextResponse.json({
      ok: true,
      orderId: order.id,
      order: patched || order,
      sessionId: checkout.sessionId,
      url: checkout.url,
      checkoutUrl: checkout.url,
      valorProdutos: checkout.valorProdutos,
      valorFrete99: checkout.valorFrete99,
      lojistaNet: checkout.lojistaNet,
      applicationFee: checkout.applicationFee,
      applicationFeeAmount: checkout.applicationFeeAmount,
      transfer_data: { destination: stripeAccountId },
      application_fee_amount: checkout.applicationFeeAmount,
      plataformaComissaoPct: 0,
      total: checkout.total,
      simulated: checkout.simulated,
      status: "pending",
      provider: "stripe_connect",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "checkout_split_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

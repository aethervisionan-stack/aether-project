import { NextResponse } from "next/server";
import { createSplitPixPayment } from "@/lib/saas/asaas";
import {
  createSiteOrder,
  patchSiteOrder,
  type CreateSiteOrderInput,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults } from "@/lib/saas/types";
import { resolveOwnDeliveryFeeBrl } from "@/lib/saas/delivery-ops";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/loja/checkout-split
 * Creates a pending order + Asaas Pix with split:
 * - lojista net = valorProdutos - R$1.99 (standard Pix bank fee)
 * - master retains valorFrete99 + R$1.99 (never negative)
 * - 0% platform commission
 */
export async function POST(request: Request) {
  try {
    const { enforceCommerceRateLimit } = await import("@/lib/security/rateLimit");
    const limited = enforceCommerceRateLimit(request, "checkout");
    if (limited) return limited;
    const body = (await request.json()) as Record<string, unknown>;

    const siteId = String(body.siteId || "").trim();
    const empresa = String(body.empresa || "").trim();
    const whatsapp = String(body.whatsapp || "").trim();
    const lojistaWalletId = String(
      body.lojistaWalletId || body.asaas_wallet_id || "",
    ).trim();

    if (!siteId || !empresa) {
      return NextResponse.json(
        { error: "siteId and empresa required" },
        { status: 400 },
      );
    }
    if (!lojistaWalletId) {
      return NextResponse.json(
        { error: "lojistaWalletId required — crie a carteira split do lojista" },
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

    const supabase = getSupabaseAdmin();
    const { data: site } = await supabase
      .from("sites")
      .select("id, cidade, estilo, conteudo_json")
      .eq("id", siteId)
      .maybeSingle();
    if (!site) {
      return NextResponse.json({ error: "site_not_found" }, { status: 404 });
    }
    const content = withContentDefaults(
      site.conteudo_json as Record<string, unknown>,
      { cidade: String(site.cidade || ""), estilo: site.estilo },
    );
    const { repriceCartFromCatalog } = await import("@/lib/security/priceGuard");
    let lines;
    let valorProdutos;
    try {
      const priced = repriceCartFromCatalog(content.catalogo || [], linesRaw);
      lines = priced.lines;
      valorProdutos = priced.valorProdutos;
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Preço inválido." },
        { status: 400 },
      );
    }
    const valorFrete99 =
      fulfillment === "delivery"
        ? resolveOwnDeliveryFeeBrl(content, {
            fulfillment,
            productsBrl: valorProdutos,
            bairro: String(body.bairro || ""),
            address: String(body.address || ""),
          })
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
    const buyerCpf = String(buyer.cpfCnpj || body.buyerCpfCnpj || "").trim();
    const buyerPhone = String(
      buyer.phone || body.buyerPhone || whatsapp || "",
    ).trim();

    const orderInput: CreateSiteOrderInput = {
      siteId,
      empresa,
      whatsapp,
      payMethod: "pix",
      fulfillment,
      customerName,
      address: String(body.address || "").trim(),
      notes: String(body.notes || "").trim(),
      lines,
      total,
      lojistaWalletId,
      valorProdutos: Number(valorProdutos.toFixed(2)),
      valorFrete99: Number(valorFrete99.toFixed(2)),
      buyerEmail,
    };

    const order = createSiteOrder(orderInput);

    const pix = await createSplitPixPayment({
      orderId: order.id,
      valorProdutos: orderInput.valorProdutos!,
      valorFrete99: orderInput.valorFrete99!,
      lojistaWalletId,
      buyer: {
        name: customerName || "Cliente",
        email: buyerEmail,
        cpfCnpj: buyerCpf,
        phone: buyerPhone,
      },
      description: `Loja ${empresa} · pedido ${order.id.slice(0, 8)}`,
    });

    const patched = patchSiteOrder(order.id, {
      asaasPaymentId: pix.paymentId,
      pixPayload: pix.pixCopiaCola,
    });

    return NextResponse.json({
      ok: true,
      orderId: order.id,
      order: patched || order,
      paymentId: pix.paymentId,
      pixCopiaCola: pix.pixCopiaCola,
      qrCodeImage: pix.qrCodeImage,
      valorProdutos: pix.valorProdutos,
      valorFrete99: pix.valorFrete99,
      taxaPixPadrao: pix.taxaPixPadrao,
      lojistaNet: pix.lojistaNet,
      masterRetain: pix.masterRetain,
      plataformaComissaoPct: 0,
      total: pix.total,
      simulated: pix.simulated,
      split: pix.split,
      status: "pending",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "checkout_split_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

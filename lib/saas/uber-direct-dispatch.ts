import {
  canOfferUberDirectFreight,
  dispatchUberDirectAfterPayment,
  storeFromSiteRow,
} from "@/services/uberDirect";
import {
  getSiteOrder,
  patchSiteOrder,
  type SiteOrder,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

/**
 * After payment confirmation: create Uber Direct delivery (never before pay).
 * Refreshes quote automatically if quote_expires_at passed.
 */
export async function triggerUberDirectDispatch(
  orderId: string,
): Promise<unknown> {
  const order = getSiteOrder(orderId);
  if (!order) return { error: "order_not_found" };
  if (order.fulfillment !== "delivery") {
    return { skipped: true, reason: "pickup" };
  }
  if (order.status !== "paid") {
    return { skipped: true, reason: "not_paid" };
  }
  if (order.delivery_option === "own") {
    patchSiteOrder(order.id, {
      fulfillment_status: "awaiting_own_delivery",
    });
    return {
      skipped: true,
      reason: "own_delivery",
      fulfillment_status: "awaiting_own_delivery",
      message: "Aguardando envio próprio",
    };
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("sites")
      .select("*")
      .eq("id", order.siteId)
      .maybeSingle();

    const store = data
      ? storeFromSiteRow(data as Record<string, unknown>)
      : {
          id: order.siteId,
          uber_direct_enabled: Boolean(order.quote_id),
          uber_direct_mode: "demo" as const,
          conteudo_json: {
            uber_direct_enabled: Boolean(order.quote_id),
            uber_direct_mode: "demo",
          },
        };

    if (!canOfferUberDirectFreight(store) && !order.quote_id) {
      return { skipped: true, reason: "uber_disabled" };
    }

    const result = await dispatchUberDirectAfterPayment(store, {
      id: order.id,
      address: order.address,
      customerName: order.customerName,
      whatsapp: order.whatsapp,
      notes: order.notes,
      valorProdutos: order.valorProdutos,
      quote_id: order.quote_id,
      quote_expires_at: order.quote_expires_at,
      uber_fee_cents: order.uber_fee_cents,
      items: order.items.map((i) => ({ nome: i.nome, qty: i.qty })),
    });

    const patch: Partial<SiteOrder> = {
      delivery_option: order.delivery_option || "uber",
      quote_id: result.quote.quote_id || order.quote_id,
      quote_expires_at:
        result.quote.quote_expires_at || order.quote_expires_at,
      uber_fee_cents:
        result.quote.uber_fee_cents || order.uber_fee_cents,
      customer_fee_cents:
        result.quote.customer_fee_cents ?? order.customer_fee_cents,
      valorFreteUber: result.quote.fee ?? order.valorFreteUber,
      uberDirectId: result.delivery.delivery_id || order.uberDirectId,
      uberDirectStatus: result.delivery.status || order.uberDirectStatus,
      uberTrackingUrl:
        result.delivery.tracking_url || order.uberTrackingUrl,
      fulfillment_status: result.ok ? "uber_dispatched" : order.fulfillment_status,
    };
    patchSiteOrder(order.id, patch);

    return {
      ok: result.ok,
      refreshedQuote: result.quote.refreshed,
      quote: result.quote,
      delivery: result.delivery,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "uber_dispatch_failed";
    console.warn("[uber-dispatch]", message);
    return { error: message };
  }
}

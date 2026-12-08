import { NextResponse } from "next/server";
import {
  findSiteOrderByUberDirectId,
  getSiteOrder,
  patchSiteOrder,
} from "@/lib/saas/site-orders";
import { mapUberWebhookStatus } from "@/services/uberDirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Uber Direct webhook receiver.
 * Updates in-memory site order delivery status from real Uber events.
 * Configure the webhook URL in the Uber Direct dashboard to:
 *   POST {APP_URL}/api/webhooks/uber-direct
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const data =
      body.data && typeof body.data === "object"
        ? (body.data as Record<string, unknown>)
        : body;

    const deliveryId = String(
      data.id ||
        data.delivery_id ||
        data.deliveryId ||
        body.delivery_id ||
        body.id ||
        "",
    ).trim();
    const status = String(
      data.status || body.status || body.kind || data.kind || "",
    ).trim();
    const externalId = String(
      data.external_id ||
        data.externalId ||
        body.external_id ||
        body.orderId ||
        "",
    ).trim();

    if (!deliveryId && !externalId) {
      return NextResponse.json(
        { error: "delivery id or external_id required" },
        { status: 400 },
      );
    }

    const mapped = mapUberWebhookStatus(status);
    let order =
      (externalId ? getSiteOrder(externalId) : null) ||
      (deliveryId ? findSiteOrderByUberDirectId(deliveryId) : null);

    if (order) {
      order =
        patchSiteOrder(order.id, {
          uberDirectId: deliveryId || order.uberDirectId,
          uberDirectStatus: mapped.deliveryStatus,
        }) || order;
    }

    console.info("[uber-direct webhook]", {
      deliveryId,
      status,
      mapped: mapped.deliveryStatus,
      orderId: order?.id || null,
    });

    return NextResponse.json({
      ok: true,
      deliveryId,
      status: mapped.deliveryStatus,
      orderId: order?.id || null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "webhook_failed";
    console.warn("[uber-direct webhook] error", message);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Uber may ping with GET for verification. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "uber-direct-webhook",
    authUrl: "https://auth.uber.com/oauth/v2/token",
  });
}

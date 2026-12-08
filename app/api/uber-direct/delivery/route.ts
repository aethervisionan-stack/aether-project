import { NextResponse } from "next/server";
import {
  getSiteOrder,
  patchSiteOrder,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  cancelDelivery,
  createDelivery,
  getDemoDeliveryTracking,
  storeFromSiteRow,
} from "@/services/uberDirect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || "create").trim().toLowerCase();
    const siteId = String(body.siteId || body.storeId || "").trim();
    const deliveryId = String(body.deliveryId || body.delivery_id || "").trim();

    if (action === "tracking" || action === "status") {
      if (!deliveryId) {
        return NextResponse.json(
          { error: "deliveryId obrigatório" },
          { status: 400 },
        );
      }
      const tracking = getDemoDeliveryTracking(deliveryId);
      if (tracking) return NextResponse.json(tracking);
      return NextResponse.json({
        ok: true,
        demo: false,
        delivery_id: deliveryId,
        status: String(body.status || "pending"),
        message: "Acompanhar Entrega no Mapa em tempo real quando disponível.",
      });
    }

    if (action === "cancel") {
      if (!siteId || !deliveryId) {
        return NextResponse.json(
          { error: "siteId e deliveryId obrigatórios" },
          { status: 400 },
        );
      }
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("sites")
        .select("*")
        .eq("id", siteId)
        .maybeSingle();
      const store = data
        ? storeFromSiteRow(data as Record<string, unknown>)
        : {
            id: siteId,
            uber_direct_enabled: true,
            uber_direct_mode: "demo" as const,
          };
      const result = await cancelDelivery(store, deliveryId);
      const orderId = String(body.orderId || "").trim();
      if (orderId && result.ok) {
        patchSiteOrder(orderId, {
          uberDirectId: deliveryId,
          uberDirectStatus: result.status,
        });
      }
      return NextResponse.json(result, { status: result.ok ? 200 : 400 });
    }

    const quoteId = String(body.quoteId || body.quote_id || "").trim();
    const dropoffAddress = String(
      body.dropoffAddress || body.address || "",
    ).trim();
    if (!siteId || !quoteId || !dropoffAddress) {
      return NextResponse.json(
        { error: "siteId, quoteId e dropoffAddress são obrigatórios" },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", siteId)
      .maybeSingle();

    let store;
    if (data) {
      store = storeFromSiteRow(data as Record<string, unknown>);
    } else if (
      String(body.demo || "").trim() === "true" ||
      siteId.startsWith("demo")
    ) {
      store = {
        id: siteId,
        uber_direct_enabled: true,
        uber_direct_mode: "demo" as const,
        nome_empresa: "Demo",
        conteudo_json: {
          uber_direct_enabled: true,
          uber_direct_mode: "demo",
        },
      };
    } else {
      return NextResponse.json(
        { error: error?.message || "Loja não encontrada." },
        { status: 404 },
      );
    }

    const orderId = String(body.orderId || "").trim();
    const result = await createDelivery(store, {
      quoteId,
      dropoffAddress,
      dropoffName: String(body.dropoffName || body.customerName || "").trim(),
      dropoffPhone: String(body.dropoffPhone || body.whatsapp || "").trim(),
      dropoffNotes: String(body.notes || "").trim(),
      orderId: orderId || undefined,
      manifestItems: Array.isArray(body.items)
        ? (body.items as { name?: string; quantity?: number }[]).map((i) => ({
            name: String(i.name || "Item"),
            quantity: Number(i.quantity) || 1,
          }))
        : undefined,
    });

    if (result.ok && orderId) {
      const order = getSiteOrder(orderId);
      if (order) {
        patchSiteOrder(orderId, {
          uberDirectId: result.delivery_id,
          uberDirectStatus: result.status,
          valorFreteUber: result.fee,
        });
      }
    }

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "delivery_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

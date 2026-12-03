import { NextResponse } from "next/server";
import {
  buildLojistaPaidAlert,
  dispatchNinetyNine,
  notifyLojistaWhatsApp,
} from "@/lib/saas/ninety-nine";
import {
  getSiteOrder,
  patchSiteOrder,
  type SiteOrder,
} from "@/lib/saas/site-orders";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const orderId = String(body.orderId || body.id || "").trim();
    if (!orderId) {
      return NextResponse.json({ error: "orderId required" }, { status: 400 });
    }

    let order: SiteOrder | null = getSiteOrder(orderId);
    if (!order) {
      return NextResponse.json({ error: "order_not_found" }, { status: 404 });
    }

    let pickupAddress = String(body.pickupAddress || "").trim();
    let lojistaWhatsapp = String(body.whatsapp || order.whatsapp || "").trim();
    let lojistaNome = String(body.empresa || order.empresa || "").trim();
    let tokenWhatsappApi = "";

    try {
      const supabase = getSupabaseAdmin();
      const { data: site } = await supabase
        .from("sites")
        .select("whatsapp, nome_empresa, cidade, estilo, conteudo_json")
        .eq("id", order.siteId)
        .maybeSingle();
      if (site) {
        lojistaWhatsapp = String(site.whatsapp || lojistaWhatsapp);
        lojistaNome = String(site.nome_empresa || lojistaNome);
        const content = withContentDefaults(
          site.conteudo_json as Partial<ConteudoSite>,
          { cidade: String(site.cidade || ""), estilo: site.estilo },
        );
        pickupAddress = pickupAddress || content.enderecoSugestao || "";
        tokenWhatsappApi = content.tokenWhatsappApi || "";
      }
    } catch (err) {
      console.warn("[99-dispatch] site lookup skipped", err);
    }

    const dispatch = await dispatchNinetyNine({
      order,
      pickupAddress,
      lojistaWhatsapp,
      lojistaNome,
    });

    order =
      patchSiteOrder(order.id, {
        dispatch99Id: dispatch.dispatchId,
        dispatch99Status: dispatch.status,
      }) || order;

    const alert = buildLojistaPaidAlert(order, dispatch);
    const notify = await notifyLojistaWhatsApp({
      phone: lojistaWhatsapp,
      message: alert,
      tokenWhatsappApi,
    });

    return NextResponse.json({
      ok: dispatch.ok,
      dispatch,
      order,
      whatsapp: notify,
      alert,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "dispatch_failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

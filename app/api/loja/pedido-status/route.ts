import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function etapaPublica(fulfillmentStatus?: string, filaStatus?: string): string {
  const fs = String(fulfillmentStatus || "").toLowerCase();
  const fila = String(filaStatus || "").toLowerCase();
  if (
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "concluidos" ||
    fs === "done" ||
    fila === "concluido"
  ) {
    return "entregue";
  }
  if (
    fs === "out_for_delivery" ||
    fs === "uber_dispatched" ||
    fs === "em_entrega" ||
    fs === "em_rota" ||
    fs === "retirada" ||
    fs === "ready" ||
    fila === "em_rota"
  ) {
    return "saiu";
  }
  if (
    fs === "preparing" ||
    fs === "em_preparo" ||
    fs === "preparo" ||
    fila === "em_preparo"
  ) {
    return "preparo";
  }
  return "recebido";
}

export async function GET(request: Request) {
  const id = String(new URL(request.url).searchParams.get("id") || "").trim();
  if (!id || id.length > 80) {
    return NextResponse.json({ error: "Pedido não informado." }, { status: 400 });
  }
  try {
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const { data, error } = await supabase
      .from("loja_pedidos")
      .select("payload, site_id, updated_at")
      .eq("id", id)
      .maybeSingle();
    if (error || !data) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }
    const row = data as {
      payload?: Record<string, unknown>;
      site_id?: string;
      updated_at?: string;
    };
    const payload = row.payload || {};
    const siteId = String(row.site_id || payload.siteId || "");
    let storeName = String(payload.empresa || "Loja");
    let storeWhatsapp = "";
    if (siteId) {
      const site = await supabase
        .from("sites")
        .select("nome_empresa, whatsapp")
        .eq("id", siteId)
        .maybeSingle();
      const siteRow = site.data as { nome_empresa?: string; whatsapp?: string } | null;
      if (siteRow?.nome_empresa) storeName = String(siteRow.nome_empresa);
      storeWhatsapp = String(siteRow?.whatsapp || "");
    }
    const fulfillment =
      String(payload.fulfillment || "") === "pickup" ? "pickup" : "delivery";
    return NextResponse.json({
      ok: true,
      id,
      etapa: etapaPublica(
        String(payload.fulfillment_status || ""),
        String(payload.fila_status || ""),
      ),
      fulfillment,
      storeName,
      storeWhatsapp,
      updatedAt: String(payload.updatedAt || row.updated_at || ""),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao acompanhar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

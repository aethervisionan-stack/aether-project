import { NextResponse } from "next/server";
import { conectarWhatsapp, resolveOwnerSiteId } from "@/lib/saas/whatsapp-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      site_id?: string;
      code?: string;
      wabaId?: string;
      waba_id?: string;
      phoneNumberId?: string;
      phone_number_id?: string;
      featureType?: string;
      feature_type?: string;
    };
    const owner = await resolveOwnerSiteId(body.siteId || body.site_id);
    if ("error" in owner) {
      return NextResponse.json({ error: owner.error }, { status: owner.status });
    }
    const code = String(body.code || "").trim();
    if (!code) {
      return NextResponse.json(
        { error: "Não recebemos a autorização do WhatsApp. Tente de novo." },
        { status: 400 },
      );
    }
    const featureType = String(body.featureType || body.feature_type || "").trim();
    const coexistencia = featureType === "whatsapp_business_app_onboarding";
    const conexao = await conectarWhatsapp({
      siteId: owner.siteId,
      code,
      wabaId: body.wabaId || body.waba_id,
      phoneNumberId: body.phoneNumberId || body.phone_number_id,
      featureType,
      pularRegistro: coexistencia,
    });
    return NextResponse.json({ ok: true, conexao });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Não foi possível conectar o WhatsApp.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

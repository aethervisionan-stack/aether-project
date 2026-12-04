import { NextResponse } from "next/server";
import { completarPreviaWizard } from "@/lib/saas/previas-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      id?: string;
      nomeEmpresa?: string;
      whatsapp?: string;
      cidade?: string;
      dominio?: string;
      tipo_dominio?: "subdominio_gratis" | "dominio_proprio";
      descricao?: string;
      corPrimaria?: string;
      corSecundaria?: string;
      paletaPreset?: string;
    };

    const siteId = String(body.siteId || body.id || "").trim();
    if (!siteId) {
      return NextResponse.json(
        { error: "Informe o id da prévia." },
        { status: 400 },
      );
    }

    const site = await completarPreviaWizard({
      siteId,
      userId: user.id,
      nomeEmpresa: body.nomeEmpresa,
      whatsapp: body.whatsapp,
      cidade: body.cidade,
      dominio: body.dominio,
      tipo_dominio: body.tipo_dominio,
      descricao: body.descricao,
      corPrimaria: body.corPrimaria,
      corSecundaria: body.corSecundaria,
      paletaPreset: body.paletaPreset,
    });

    return NextResponse.json({
      ok: true,
      site,
      previewPath: `/preview/${site.id}`,
      checkoutHint: "Cliente finaliza em /preview/[id] com Stripe (ref preservada).",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao completar prévia.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

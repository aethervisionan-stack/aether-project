import { NextResponse } from "next/server";
import {
  createPreviaRapida,
  listPreviasDoAfiliado,
} from "@/lib/saas/previas-server";
import { ensureAfiliadoForUser } from "@/lib/saas/afiliados-server";
import { parseNichoPreviaId } from "@/lib/saas/previas";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const { afiliado } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
    });

    const previas = await listPreviasDoAfiliado(afiliado.codigo, afiliado.id);
    return NextResponse.json({ previas, afiliado });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao listar prévias.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      nomeEmpresa?: string;
      nome?: string;
      nicho?: string;
      nichoId?: string;
      corPrimaria?: string;
      corSecundaria?: string;
      paletaPreset?: string;
      whatsapp?: string;
      cidade?: string;
      domainType?: string;
      domain_type?: string;
      setupFee?: number | string;
      setup_fee?: number | string;
      customMonthlyPrice?: number | string;
      custom_monthly_price?: number | string;
    };

    const nomeEmpresa = String(body.nomeEmpresa || body.nome || "").trim();
    if (!nomeEmpresa) {
      return NextResponse.json(
        { error: "Nome do negócio é obrigatório." },
        { status: 400 },
      );
    }

    const result = await createPreviaRapida({
      userId: user.id,
      email: user.email || "",
      nomeEmpresa,
      nichoId: parseNichoPreviaId(body.nichoId || body.nicho),
      corPrimaria: body.corPrimaria,
      corSecundaria: body.corSecundaria,
      paletaPreset: body.paletaPreset,
      whatsapp: body.whatsapp,
      cidade: body.cidade,
      domainType: body.domainType || body.domain_type,
      setupFee: body.setupFee ?? body.setup_fee,
    });

    return NextResponse.json({
      ok: true,
      siteId: result.siteId,
      previa: result.previa,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao criar prévia.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await readPainelSessionFromCookies();
    if (!session?.siteId) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select("*")
      .eq("id", session.siteId)
      .maybeSingle();

    if (error || !data) {
      return NextResponse.json(
        { error: "Sessão inválida. Entre novamente." },
        { status: 401 },
      );
    }

    const conteudo = withContentDefaults(
      data.conteudo_json as Partial<ConteudoSite>,
      { cidade: data.cidade, estilo: data.estilo },
    );

    return NextResponse.json({
      site: {
        id: data.id,
        nome_empresa: data.nome_empresa,
        dominio: data.dominio,
        whatsapp: data.whatsapp,
        cidade: data.cidade,
        estilo: data.estilo,
        imagens_urls: data.imagens_urls || [],
        status_pagamento: data.status_pagamento,
        conteudo_json: conteudo,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao carregar o painel.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import {
  generateAccessCode,
  nextChargeDateISO,
} from "@/lib/saas/access-code";
import {
  COMISSAO_AFILIADO_CENTAVOS,
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
} from "@/lib/saas/afiliados";
import { toComBrDomain } from "@/lib/saas/domain";
import { provisionarDominioEApontarDNS } from "@/lib/saas/provision-domain";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      dominio?: string;
    };
    const id = body.id?.trim();

    if (!id) {
      return NextResponse.json(
        { error: "Identificador do site ausente. Recarregue a prévia." },
        { status: 400 },
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: existing, error: fetchError } = await supabase
      .from("sites")
      .select("id, dominio, status_pagamento, cidade, estilo, conteudo_json")
      .eq("id", id)
      .single();

    if (fetchError || !existing) {
      return NextResponse.json(
        {
          error:
            fetchError?.message ||
            "Não encontramos este site para publicar. Gere uma nova prévia.",
        },
        { status: 404 },
      );
    }

    const dominio =
      toComBrDomain(body.dominio || "") ||
      toComBrDomain(existing.dominio) ||
      existing.dominio;

    const provision = await provisionarDominioEApontarDNS(id, dominio);

    if (!provision.ok && !provision.site) {
      return NextResponse.json(
        { error: provision.mensagem || "Falha ao provisionar o domínio." },
        { status: 500 },
      );
    }

    const prevContent = withContentDefaults(
      (provision.site?.conteudo_json ||
        existing.conteudo_json) as Partial<ConteudoSite>,
      { cidade: existing.cidade, estilo: existing.estilo },
    );

    const codigo_acesso =
      prevContent.codigo_acesso || generateAccessCode();
    const afiliadoRef = normalizeAfiliadoCodigo(prevContent.afiliado_ref);
    const afiliadoAtivo = isAfiliadoCodigoAtivo(afiliadoRef);
    const priorComissao = prevContent.comissao_status;
    const conteudo = withContentDefaults(
      {
        ...prevContent,
        dominio_status: provision.dominio_status,
        codigo_acesso,
        assinatura_status: "ativa",
        assinatura_proxima_cobranca:
          prevContent.assinatura_proxima_cobranca || nextChargeDateISO(),
        ...(afiliadoAtivo
          ? {
              afiliado_ref: afiliadoRef,
              comissao_afiliado_centavos:
                prevContent.comissao_afiliado_centavos ||
                COMISSAO_AFILIADO_CENTAVOS,
              comissao_status:
                priorComissao === "pago" ||
                priorComissao === "solicitado" ||
                priorComissao === "liberado"
                  ? priorComissao
                  : ("liberado" as const),
            }
          : {}),
      },
      { cidade: existing.cidade, estilo: existing.estilo },
    );

    const { data, error } = await supabase
      .from("sites")
      .update({
        status_pagamento: "ativo",
        dominio: provision.dominio,
        conteudo_json: conteudo,
      })
      .eq("id", id)
      .select("id, status_pagamento, dominio, conteudo_json")
      .single();

    if (error || !data) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "Não encontramos este site para publicar. Gere uma nova prévia.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      id: data.id,
      status_pagamento: data.status_pagamento,
      dominio: data.dominio,
      dominio_status: provision.dominio_status,
      codigo_acesso,
      painel_url: "/painel",
      mensagem: provision.mensagem,
      provision: {
        registrar: provision.registrar,
        vercel: provision.vercel,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Não foi possível publicar o site. Tente de novo.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

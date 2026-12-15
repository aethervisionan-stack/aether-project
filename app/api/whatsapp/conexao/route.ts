import { NextResponse } from "next/server";
import {
  atualizarWhatsapp,
  loadConexaoPublica,
  parseTom,
  resolveOwnerSiteId,
} from "@/lib/saas/whatsapp-ia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const siteId = new URL(request.url).searchParams.get("siteId") || "";
  const owner = await resolveOwnerSiteId(siteId);
  if ("error" in owner) {
    return NextResponse.json({ error: owner.error }, { status: owner.status });
  }
  const conexao = await loadConexaoPublica(owner.siteId);
  if ("error" in conexao) {
    return NextResponse.json({ error: conexao.error }, { status: conexao.status });
  }
  return NextResponse.json({ conexao });
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      site_id?: string;
      ativo?: boolean;
      tom?: string;
    };
    const owner = await resolveOwnerSiteId(body.siteId || body.site_id);
    if ("error" in owner) {
      return NextResponse.json({ error: owner.error }, { status: owner.status });
    }
    const conexao = await atualizarWhatsapp({
      siteId: owner.siteId,
      ativo: typeof body.ativo === "boolean" ? body.ativo : undefined,
      tom: body.tom ? parseTom(body.tom) : undefined,
    });
    return NextResponse.json({ ok: true, conexao });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Não foi possível atualizar o atendente.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

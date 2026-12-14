import { NextResponse } from "next/server";
import { lerRascunho } from "@/lib/saas/estudio-loja";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const rascunho = await lerRascunho(id);
  if (!rascunho || rascunho.status === "rascunho" || !rascunho.dados_vitrine.nome) {
    return NextResponse.json({ error: "Esta proposta não está disponível." }, { status: 404 });
  }
  return NextResponse.json({
    id: rascunho.id,
    status: rascunho.status,
    valor: rascunho.valor_implantacao,
    vitrine: rascunho.dados_vitrine,
    dominio:
      rascunho.status === "ativa"
        ? rascunho.dominio_proprio || rascunho.subdominio
        : "",
  });
}

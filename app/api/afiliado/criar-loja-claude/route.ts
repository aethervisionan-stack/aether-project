import { NextResponse } from "next/server";
import { afiliadoDoUsuario, lerRascunho } from "@/lib/saas/estudio-loja";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    { error: "O chat do estúdio usa a chave Gemini do afiliado em /api/afiliado/estudio-chat." },
    { status: 410 },
  );
}

export async function GET(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!id) return NextResponse.json({ error: "Rascunho ausente." }, { status: 400 });
  const afiliado = await afiliadoDoUsuario(user.id, user.email);
  const rascunho = await lerRascunho(id);
  if (!rascunho || rascunho.afiliado_id !== afiliado.id) {
    return NextResponse.json({ error: "Rascunho não encontrado." }, { status: 404 });
  }
  return NextResponse.json({
    id: rascunho.id,
    vitrine: rascunho.dados_vitrine,
    valor: rascunho.valor_implantacao,
    status: rascunho.status,
    link: `https://www.mynewstore.com.br/ativar-loja/${rascunho.id}`,
    stripeConectado: Boolean(afiliado.stripeAccountId),
  });
}

import { NextResponse } from "next/server";
import {
  CLAUDE_LIMITE_DIA,
  afiliadoDoUsuario,
  contarClaudeHoje,
  lapidarComHaiku,
  lerRascunho,
  mensagemEstudio,
  publicarAcabamento,
  registrarClaudeUso,
} from "@/lib/saas/estudio-loja";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    cidade?: string;
  };
  const afiliado = await afiliadoDoUsuario(user.id, user.email);
  const rascunho = await lerRascunho(String(body.id || ""));
  if (!rascunho || rascunho.afiliado_id !== afiliado.id) {
    return NextResponse.json({ error: "Monte a vitrine no chat antes do acabamento." }, { status: 404 });
  }
  if (rascunho.status === "ativa") {
    return NextResponse.json({ error: "Esta loja já foi publicada." }, { status: 400 });
  }
  if (!rascunho.dados_vitrine.categorias.length) {
    return NextResponse.json(
      { error: "A vitrine ainda não tem itens. Envie o cardápio no chat." },
      { status: 400 },
    );
  }
  const usados = await contarClaudeHoje(afiliado.id);
  if (usados >= CLAUDE_LIMITE_DIA) {
    return NextResponse.json(
      { error: `Limite de ${CLAUDE_LIMITE_DIA} finalizações com Claude hoje. Continue amanhã.` },
      { status: 429 },
    );
  }
  try {
    await registrarClaudeUso(afiliado.id);
    const cidade = String(body.cidade || rascunho.dados_vitrine.cidade || "").trim();
    const vitrine = await lapidarComHaiku({ vitrine: rascunho.dados_vitrine, cidade });
    const pronta = await publicarAcabamento({
      id: rascunho.id,
      afiliadoId: afiliado.id,
      vitrine,
      usadosHoje: usados + 1,
    });
    return NextResponse.json({
      ok: true,
      id: pronta.id,
      status: pronta.status,
      vitrine: pronta.dados_vitrine,
      restantes: Math.max(0, CLAUDE_LIMITE_DIA - usados - 1),
      link: `https://www.mynewstore.com.br/ativar-loja/${pronta.id}`,
    });
  } catch (err) {
    const message = mensagemEstudio(err);
    console.error("[Estúdio IA]", message.slice(0, 240));
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

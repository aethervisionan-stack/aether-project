import { NextResponse } from "next/server";
import {
  CLAUDE_LIMITE_DIA,
  IMPLANTACAO_MIN,
  IMPLANTACAO_PADRAO,
  afiliadoDoUsuario,
  chamarClaude,
  contarClaudeHoje,
  lerRascunho,
  registrarClaudeUso,
  salvarRascunho,
} from "@/lib/saas/estudio-loja";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

function imagensDoBody(raw: unknown): Array<{ mediaType: string; data: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ mediaType: string; data: string }> = [];
  for (const item of raw.slice(0, 4)) {
    if (!item || typeof item !== "object") continue;
    const row = item as { mediaType?: string; data?: string };
    const mediaType = String(row.mediaType || "");
    const data = String(row.data || "").replace(/^data:[^;]+;base64,/, "");
    if (!/^image\/(jpeg|png|webp|gif)$/.test(mediaType)) continue;
    if (data.length < 40 || data.length > 1_800_000) continue;
    out.push({ mediaType, data });
  }
  return out;
}

export async function POST(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const afiliado = await afiliadoDoUsuario(user.id, user.email);
  const usados = await contarClaudeHoje(afiliado.id);
  if (usados >= CLAUDE_LIMITE_DIA) {
    return NextResponse.json(
      {
        error: `Limite de ${CLAUDE_LIMITE_DIA} mensagens do Claude hoje. Continue amanhã.`,
      },
      { status: 429 },
    );
  }
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    nicho?: string;
    valor?: number;
    texto?: string;
    imagens?: unknown;
  };
  const texto = String(body.texto || "").trim();
  const imagens = imagensDoBody(body.imagens);
  if (texto.length < 2 && imagens.length === 0) {
    return NextResponse.json(
      { error: "Escreva o pedido ou anexe o cardápio." },
      { status: 400 },
    );
  }
  const valor = Number(body.valor);
  const valorOk = Number.isFinite(valor) && valor >= IMPLANTACAO_MIN ? valor : IMPLANTACAO_PADRAO;
  try {
    await registrarClaudeUso(afiliado.id);
    const vitrine = await chamarClaude({
      nicho: String(body.nicho || ""),
      texto,
      imagens,
    });
    const rascunho = await salvarRascunho({
      id: body.id,
      afiliadoId: afiliado.id,
      valor: valorOk,
      nicho: String(body.nicho || vitrine.nicho),
      vitrine,
    });
    return NextResponse.json({
      ok: true,
      id: rascunho.id,
      vitrine: rascunho.dados_vitrine,
      restantes: Math.max(0, CLAUDE_LIMITE_DIA - usados - 1),
      link: `https://www.mynewstore.com.br/ativar-loja/${rascunho.id}`,
    });
  } catch (err) {
    let message = err instanceof Error ? err.message : "Falha no Estúdio IA.";
    if (/lojas_rascunho|loja_claude|schema cache|stripe_account_id/i.test(message)) {
      message =
        "Aplique supabase/migrations/20261214_lojas_rascunho_estudio.sql no Supabase para abrir o Estúdio IA.";
    }
    console.error("[Estúdio IA]", message.slice(0, 240));
    return NextResponse.json({ error: message }, { status: 500 });
  }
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

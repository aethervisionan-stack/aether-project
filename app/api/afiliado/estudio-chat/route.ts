import { NextResponse } from "next/server";
import { loadAffiliateGeminiKey } from "@/lib/saas/gemini-affiliate-key";
import {
  CLAUDE_LIMITE_DIA,
  IMPLANTACAO_MIN,
  IMPLANTACAO_PADRAO,
  afiliadoDoUsuario,
  chamarGeminiVitrine,
  contarClaudeHoje,
  lerRascunho,
  mensagemEstudio,
  salvarRascunho,
} from "@/lib/saas/estudio-loja";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

const CHAVE_AUSENTE =
  "Salve sua chave gratuita do Google AI Studio para montar a vitrine. Não precisa de cartão e leva menos de 1 minuto.";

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
  const chave = await loadAffiliateGeminiKey(user.id);
  if (!chave.ok) {
    return NextResponse.json({ error: CHAVE_AUSENTE, precisaChave: true }, { status: 400 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    nicho?: string;
    cidade?: string;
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
  const afiliado = await afiliadoDoUsuario(user.id, user.email);
  const atual = body.id ? await lerRascunho(body.id) : null;
  if (body.id && (!atual || atual.afiliado_id !== afiliado.id)) {
    return NextResponse.json({ error: "Rascunho não encontrado." }, { status: 404 });
  }
  if (atual?.status === "ativa") {
    return NextResponse.json({ error: "Esta loja já foi publicada." }, { status: 400 });
  }
  const valor = Number(body.valor);
  const valorOk = Number.isFinite(valor) && valor >= IMPLANTACAO_MIN ? valor : IMPLANTACAO_PADRAO;
  const nicho = String(body.nicho || atual?.dados_vitrine.nicho || "");
  const cidade = String(body.cidade || atual?.dados_vitrine.cidade || "").trim();
  try {
    const vitrine = await chamarGeminiVitrine({
      apiKey: chave.key,
      nicho,
      cidade,
      texto,
      atual: atual?.dados_vitrine,
      imagens,
    });
    if (cidade) vitrine.cidade = cidade;
    const rascunho = await salvarRascunho({
      id: body.id,
      afiliadoId: afiliado.id,
      valor: valorOk,
      nicho,
      vitrine,
    });
    const usados = await contarClaudeHoje(afiliado.id);
    return NextResponse.json({
      ok: true,
      id: rascunho.id,
      status: rascunho.status,
      vitrine: rascunho.dados_vitrine,
      restantes: Math.max(0, CLAUDE_LIMITE_DIA - usados),
    });
  } catch (err) {
    const message = mensagemEstudio(err);
    console.error("[Estúdio IA]", message.slice(0, 240));
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

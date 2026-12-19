import { NextResponse } from "next/server";
import { ensureAfiliadoForUser } from "@/lib/saas/afiliados-server";
import {
  CRIATIVOS_GRATIS_TOTAL,
  debitCriativo,
  readCriativosWallet,
} from "@/lib/saas/criativos-creditos";
import { copyLocalEstudio, roteiroLocal } from "@/lib/saas/criativo-estudio";
import {
  gerarCriativoChat,
  type CriativoFormato,
  type QualidadeCriativo,
  type TipoSaidaCriativo,
} from "@/lib/saas/gerar-criativo-ia";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

function formatoOf(raw: unknown): CriativoFormato | null {
  const value = String(raw || "").trim();
  if (value === "9:16" || value === "1:1") return value;
  return null;
}

function tipoOf(raw: unknown): TipoSaidaCriativo | null {
  const value = String(raw || "").trim();
  if (value === "arte" || value === "stories" || value === "video") return value;
  return null;
}

function qualidadeOf(raw: unknown): QualidadeCriativo {
  return String(raw || "").trim() === "fhd" ? "fhd" : "4k";
}

async function afiliadoDaSessao() {
  const user = await getSupabaseAuthUser();
  if (!user) return null;
  const { afiliado } = await ensureAfiliadoForUser({
    userId: user.id,
    email: user.email || "",
  });
  return { userId: user.id, afiliadoId: afiliado.id };
}

export async function GET() {
  try {
    const session = await afiliadoDaSessao();
    if (!session) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const wallet = await readCriativosWallet(session.userId, session.afiliadoId);
    return NextResponse.json({
      gratisTotal: CRIATIVOS_GRATIS_TOTAL,
      ...wallet,
      precoImagem: "R$ 2,00",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Não foi possível ler a cota." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { enforceAiRateLimit } = await import("@/lib/security/rateLimit");
    const limited = enforceAiRateLimit(request);
    if (limited) return limited;
    const session = await afiliadoDaSessao();
    if (!session) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const before = await readCriativosWallet(session.userId, session.afiliadoId);
    if (!before.podeGerar) {
      return NextResponse.json(
        {
          error: "Suas 3 artes grátis acabaram. Recarregue créditos a R$ 2,00 por imagem.",
          code: "NO_QUOTA",
          gratisTotal: CRIATIVOS_GRATIS_TOTAL,
          ...before,
        },
        { status: 402 },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      mensagemUsuario?: string;
      tipoSaida?: string;
      qualidade?: string;
      formato?: string;
      link?: string;
      nicho?: string;
      oferta?: string;
      gancho?: string;
      gratisRestantes?: unknown;
      creditosPagos?: unknown;
      podeGerar?: unknown;
    };
    // Browser counters are ignored; quota is always the server wallet.
    void body.gratisRestantes;
    void body.creditosPagos;
    void body.podeGerar;
    const tipoSaida = tipoOf(body.tipoSaida) || "arte";
    const formato =
      formatoOf(body.formato) || (tipoSaida === "arte" ? "1:1" : "9:16");
    const legado = [body.nicho, body.oferta, body.gancho]
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .join(". ");
    const mensagemUsuario = String(body.mensagemUsuario || legado).trim();
    if (!mensagemUsuario) {
      return NextResponse.json(
        { error: "Escreva o que a arte deve mostrar." },
        { status: 400 },
      );
    }

    const wallet = await debitCriativo(session.userId, session.afiliadoId);
    let created: Awaited<ReturnType<typeof gerarCriativoChat>>;
    try {
      created = await gerarCriativoChat({
        mensagemUsuario,
        tipoSaida,
        qualidade: qualidadeOf(body.qualidade),
        formato,
        link: String(body.link || "").trim(),
      });
    } catch (err) {
      console.error(
        "[gerar-criativo]",
        tipoSaida,
        0,
        err instanceof Error ? err.message : "falha",
      );
      created =
        tipoSaida === "video"
          ? {
              kind: "video",
              storyboard: roteiroLocal(mensagemUsuario),
              legenda: roteiroLocal(mensagemUsuario),
              model: "estudio-local",
            }
          : {
              ...copyLocalEstudio(mensagemUsuario, formato),
              kind: "studio",
              fallbackStudio: true,
              model: "estudio-local",
            };
    }
    return NextResponse.json({
      ok: true,
      kind: created.kind,
      image: created.kind === "image" ? created.dataUrl : "",
      fallbackStudio: created.kind === "studio",
      headline: created.kind === "studio" ? created.headline : "",
      subtitulo: created.kind === "studio" ? created.subtitulo : "",
      oferta: created.kind === "studio" ? created.oferta : "",
      nicho: created.kind === "studio" ? created.nicho : "",
      formato: created.kind === "studio" ? created.formato : formato,
      foto4kUrl: created.kind === "studio" ? created.foto4kUrl : "",
      storyboard: created.kind === "video" ? created.storyboard : "",
      legenda: created.kind === "video" ? created.legenda : "",
      model: created.model,
      gratisTotal: CRIATIVOS_GRATIS_TOTAL,
      ...wallet,
    });
  } catch (err) {
    const raw = err instanceof Error ? err.message : "";
    console.error("[gerar-criativo]", "rota", 0, raw || "falha");
    if (raw === "NO_QUOTA") {
      return NextResponse.json(
        {
          error: "Suas 3 artes grátis acabaram. Recarregue créditos a R$ 2,00 por imagem.",
          code: "NO_QUOTA",
        },
        { status: 402 },
      );
    }
    return NextResponse.json(
      { error: "Envie o pedido mais uma vez." },
      { status: 500 },
    );
  }
}

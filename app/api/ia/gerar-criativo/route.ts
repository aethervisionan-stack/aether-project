import { NextResponse } from "next/server";
import { ensureAfiliadoForUser } from "@/lib/saas/afiliados-server";
import {
  CRIATIVOS_GRATIS_TOTAL,
  debitCriativo,
  readCriativosWallet,
} from "@/lib/saas/criativos-creditos";
import { gerarCriativoIa, type CriativoFormato } from "@/lib/saas/gerar-criativo-ia";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

function formatoOf(raw: unknown): CriativoFormato | null {
  const value = String(raw || "").trim();
  if (value === "9:16" || value === "1:1") return value;
  return null;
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
      nicho?: string;
      oferta?: string;
      formato?: string;
      gancho?: string;
      link?: string;
    };
    const nicho = String(body.nicho || "").trim();
    const oferta = String(body.oferta || "").trim();
    const formato = formatoOf(body.formato);
    const gancho = String(body.gancho || "").trim();
    if (!nicho || !oferta || !formato) {
      return NextResponse.json(
        { error: "Informe nicho, valor da oferta e formato." },
        { status: 400 },
      );
    }

    const image = await gerarCriativoIa({
      nicho,
      oferta,
      formato,
      gancho,
      link: String(body.link || "").trim(),
    });
    const wallet = await debitCriativo(session.userId, session.afiliadoId);
    return NextResponse.json({
      ok: true,
      image: image.dataUrl,
      model: image.model,
      gratisTotal: CRIATIVOS_GRATIS_TOTAL,
      ...wallet,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao gerar a arte.";
    if (message === "NO_QUOTA") {
      return NextResponse.json(
        { error: "Suas 3 artes grátis acabaram. Recarregue créditos a R$ 2,00 por imagem.", code: "NO_QUOTA" },
        { status: 402 },
      );
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

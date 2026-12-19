import { NextResponse } from "next/server";
import { erroImagemAmigavel } from "@/lib/saas/gemini-imagem";
import { gerarFotoPratoIa } from "@/lib/saas/melhorar-foto";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = {
  nome?: string;
  descricao?: string;
  nicho?: string;
  dishName?: string;
  category?: string;
  niche?: string;
};

/**
 * POST /api/ia/gerar-foto-produto
 * Body: { nome, descricao?, nicho? }
 * Gemini/Imagen text→image + sharp HD polish.
 */
export async function POST(req: Request) {
  try {
    const { enforceAiRateLimit } = await import("@/lib/security/rateLimit");
    const limited = enforceAiRateLimit(req);
    if (limited) return limited;
    const body = (await req.json().catch(() => ({}))) as Body;
    const nome = String(body.nome || body.dishName || "").trim();
    const descricao = String(body.descricao || body.category || "").trim();
    const nicho = String(body.nicho || body.niche || "").trim() || undefined;

    if (!nome) {
      return NextResponse.json(
        { ok: false, error: "Informe o nome do produto/serviço." },
        { status: 400 },
      );
    }

    const gen = await gerarFotoPratoIa({
      dishName: nome,
      category: descricao || "Cardápio",
      niche: nicho,
    });

    if (!gen.ok) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Não foi possível gerar a foto agora. Tente de novo em instantes.",
          reason: gen.reason,
        },
        { status: 200 },
      );
    }

    return NextResponse.json({
      ok: true,
      imageUrl: gen.dataUrl,
      dataUrl: gen.dataUrl,
      mimeType: gen.mimeType,
      model: gen.model || null,
      nome,
      nicho: nicho || null,
    });
  } catch (err) {
    console.error("[api/ia/gerar-foto-produto]", err);
    return NextResponse.json(
      {
        ok: false,
        error: erroImagemAmigavel(err, "Não foi possível gerar a foto agora. Tente de novo em instantes."),
      },
      { status: 500 },
    );
  }
}

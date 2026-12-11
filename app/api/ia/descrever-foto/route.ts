import { NextResponse } from "next/server";
import { descreverFotoProduto } from "@/lib/saas/descrever-foto";
import { enforceIpRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

type Body = {
  imageBase64?: string;
  mimeType?: string;
  nicho?: string;
  nomeAtual?: string;
};

/**
 * Suggest product name + caption from an uploaded photo (Gemini Vision).
 * Failures are soft: clients must never block photo upload on errors.
 */
export async function POST(req: Request) {
  try {
    const limited = enforceIpRateLimit(req, "ia-descrever-foto", {
      limit: 20,
      windowMs: 60_000,
    });
    if (limited) return limited;

    let body: Body = {};
    try {
      body = (await req.json()) as Body;
    } catch {
      return NextResponse.json(
        { ok: false, error: "JSON inválido.", code: "BAD_JSON" },
        { status: 400 },
      );
    }

    const imageBase64 = String(body.imageBase64 || "").trim();
    if (!imageBase64) {
      return NextResponse.json(
        { ok: false, error: "Informe imageBase64.", code: "MISSING_IMAGE" },
        { status: 400 },
      );
    }

    const result = await descreverFotoProduto({
      imageBase64,
      mimeType: String(body.mimeType || "").trim() || undefined,
      nicho: String(body.nicho || "").trim() || undefined,
      nomeAtual: String(body.nomeAtual || "").trim() || undefined,
    });

    if (!result.ok) {
      // Soft failure for missing key / model issues — upload must continue.
      const soft =
        result.code === "MISSING_API_KEY" ||
        result.code === "EMPTY_REPLY" ||
        result.code === "BAD_PAYLOAD" ||
        result.code === "GEMINI_ERROR";
      return NextResponse.json(
        { ok: false, error: result.error, code: result.code },
        { status: soft ? 200 : 400 },
      );
    }

    return NextResponse.json({
      ok: true,
      nome: result.nome,
      descricao: result.descricao,
      model: result.model,
    });
  } catch (err) {
    console.error("[api/ia/descrever-foto]", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          "Não conseguimos analisar a foto agora. Sua imagem já está salva — preencha nome e descrição à mão.",
        code: "UNEXPECTED",
      },
      { status: 200 },
    );
  }
}

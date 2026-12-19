import { NextResponse } from "next/server";
import { erroImagemAmigavel } from "@/lib/saas/gemini-imagem";
import {
  gerarFotoPratoIa,
  melhorarFotoPrato,
} from "@/lib/saas/melhorar-foto";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = {
  imageBase64?: string;
  imageUrl?: string;
  dishName?: string;
  category?: string;
  nome?: string;
  categoria?: string;
  niche?: string;
  /** When true (or no image), generate a 4K dish photo from the name. */
  generate?: boolean;
};

export async function POST(req: Request) {
  try {
    const { enforceAiRateLimit } = await import("@/lib/security/rateLimit");
    const limited = enforceAiRateLimit(req);
    if (limited) return limited;
    const body = (await req.json()) as Body;
    const imageBase64 = String(body.imageBase64 || "").trim() || undefined;
    const imageUrl = String(body.imageUrl || "").trim() || undefined;
    const dishName = String(body.dishName || body.nome || "").trim();
    const category = String(body.category || body.categoria || "").trim();
    const niche = String(body.niche || "").trim() || undefined;
    const wantsGenerate =
      body.generate === true || (!imageBase64 && !imageUrl);

    if (wantsGenerate) {
      if (!dishName) {
        return NextResponse.json(
          { ok: false, error: "Informe o nome do item para gerar a foto 4K." },
          { status: 400 },
        );
      }
      const gen = await gerarFotoPratoIa({ dishName, category, niche });
      if (!gen.ok) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Não foi possível gerar a foto 4K agora. Tente de novo ou envie uma imagem.",
          },
          { status: 200 },
        );
      }
      return NextResponse.json({
        ok: true,
        antes: null,
        depois: gen.dataUrl,
        via: "gemini",
        mimeType: gen.mimeType,
        model: gen.model || null,
        applyUrl: gen.dataUrl,
        generated: true,
      });
    }

    const result = await melhorarFotoPrato({
      imageBase64,
      imageUrl,
      dishName,
      category,
    });

    return NextResponse.json({
      ok: true,
      antes: result.antes,
      depois: result.depois,
      via: result.via,
      mimeType: result.mimeType,
      model: result.model || null,
      applyUrl: result.depois,
    });
  } catch (err) {
    // Absolute safety net: never leave the client without a recoverable path.
    // If even sharp pipeline throws, surface a clear error (client can retry).
    console.error("[api/ia/melhorar-foto]", err);
    return NextResponse.json(
      {
        ok: false,
        error: erroImagemAmigavel(err, "Não foi possível melhorar a foto."),
      },
      { status: 500 },
    );
  }
}

import { NextResponse } from "next/server";
import { melhorarFotoPrato } from "@/lib/saas/melhorar-foto";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = {
  imageBase64?: string;
  imageUrl?: string;
  dishName?: string;
  category?: string;
  nome?: string;
  categoria?: string;
};

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Body;
    const imageBase64 = String(body.imageBase64 || "").trim() || undefined;
    const imageUrl = String(body.imageUrl || "").trim() || undefined;
    const dishName = String(body.dishName || body.nome || "").trim();
    const category = String(body.category || body.categoria || "").trim();

    if (!imageBase64 && !imageUrl) {
      return NextResponse.json(
        { ok: false, error: "Envie imageBase64 ou imageUrl." },
        { status: 400 },
      );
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
        error:
          err instanceof Error
            ? err.message
            : "Não foi possível melhorar a foto.",
      },
      { status: 500 },
    );
  }
}

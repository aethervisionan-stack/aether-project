import { NextResponse } from "next/server";
import { searchHunterConcorrencia } from "@/lib/saas/hunter-concorrencia";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      cidade?: string;
      nicho?: string;
      concorrente?: string;
    };

    const cidade = String(body.cidade || "").trim();
    if (!cidade) {
      return NextResponse.json(
        { error: "Cidade é obrigatória." },
        { status: 400 },
      );
    }

    const result = await searchHunterConcorrencia({
      cidade,
      nicho: String(body.nicho || "").trim() || undefined,
      concorrente: String(body.concorrente || "").trim() || undefined,
    });

    return NextResponse.json({
      ok: true,
      source: result.source,
      oportunidades: result.oportunidades,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Falha no Hunter na Concorrência.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

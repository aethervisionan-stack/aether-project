import { NextResponse } from "next/server";
import { searchRadarClientes } from "@/lib/saas/radar-clientes";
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
    };

    const cidade = String(body.cidade || "").trim();
    const nicho = String(body.nicho || "").trim();

    if (!cidade) {
      return NextResponse.json(
        { error: "Cidade é obrigatória." },
        { status: 400 },
      );
    }
    if (!nicho) {
      return NextResponse.json(
        { error: "Nicho é obrigatório." },
        { status: 400 },
      );
    }

    const result = await searchRadarClientes(cidade, nicho);

    return NextResponse.json({
      ok: true,
      source: result.source,
      clientes: result.clientes,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha no radar de clientes.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

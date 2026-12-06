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
      localidade?: string;
      nicho?: string;
    };

    const localidade = String(body.localidade || body.cidade || "").trim();
    const nicho = String(body.nicho || "").trim();

    if (!localidade) {
      return NextResponse.json(
        { error: "Cidade / país é obrigatório." },
        { status: 400 },
      );
    }
    if (!nicho) {
      return NextResponse.json(
        { error: "Nicho é obrigatório." },
        { status: 400 },
      );
    }

    const result = await searchRadarClientes(localidade, nicho);

    return NextResponse.json({
      ok: true,
      source: result.source,
      clientes: result.clientes,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha no Hunter Global.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

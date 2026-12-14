import { NextResponse } from "next/server";
import { scanRadarGlobal } from "@/lib/saas/lojas-globais";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    nicho?: string;
    cidade?: string;
  };
  const result = await scanRadarGlobal({
    userId: user.id,
    nicho: body.nicho,
    cidade: body.cidade,
  });
  return NextResponse.json({
    ok: true,
    lojas: result.lojas,
    esgotado: result.esgotado,
    vazio: result.vazio,
    warning: result.warning || null,
  });
}

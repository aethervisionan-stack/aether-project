import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function DELETE() {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const supabase = getSupabaseAdmin();
  const { error, count } = await supabase
    .from("historico_afiliados")
    .delete({ count: "exact" })
    .eq("user_id", user.id);
  if (error) {
    const ausente =
      error.code === "42P01" ||
      error.code === "PGRST205" ||
      /historico_afiliados|schema cache/i.test(error.message || "");
    return NextResponse.json(
      {
        error: ausente
          ? "Aplique supabase/migrations/20261214_lojas_globais_byok.sql no Supabase para limpar o histórico."
          : "Não foi possível limpar o histórico agora.",
      },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, removidas: count || 0 });
}

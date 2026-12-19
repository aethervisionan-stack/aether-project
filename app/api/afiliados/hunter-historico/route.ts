import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const { foreignPartnerResponse } = await import(
    "@/lib/security/partnerGuard"
  );
  const foreign = foreignPartnerResponse(request, { userId: user.id });
  if (foreign) return foreign;
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("historico_afiliados")
    .select("loja_id, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) {
    return NextResponse.json({ historico: [] });
  }
  return NextResponse.json({ historico: data || [] });
}

export async function DELETE(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const { foreignPartnerResponse } = await import(
    "@/lib/security/partnerGuard"
  );
  const foreign = foreignPartnerResponse(request, { userId: user.id });
  if (foreign) return foreign;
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

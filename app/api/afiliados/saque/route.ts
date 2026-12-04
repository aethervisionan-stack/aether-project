import { NextResponse } from "next/server";
import { formatBRLFromCentavos } from "@/lib/saas/afiliados";
import { solicitarSaqueAfiliado } from "@/lib/saas/afiliados-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function POST() {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const result = await solicitarSaqueAfiliado({ userId: user.id });

    return NextResponse.json({
      ok: true,
      status: "Solicitado — Pagamento em até 24h",
      valor_centavos: result.valor_centavos,
      valor_label: formatBRLFromCentavos(result.valor_centavos),
      sites_marcados: result.sites_marcados,
      saque: result.saque,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao solicitar saque.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

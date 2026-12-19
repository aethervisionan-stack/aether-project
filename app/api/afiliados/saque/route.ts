import { NextResponse } from "next/server";
import { formatBRLFromCentavos } from "@/lib/saas/afiliados";
import { solicitarSaqueAfiliado } from "@/lib/saas/afiliados-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import { enforceIpRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

/**
 * POST — solicita saque apenas do saldo disponível
 * (comissões com available_at <= now; valores em liberação CDC Art. 49 ficam de fora).
 */
export async function POST(request: Request) {
  try {
    const limited = enforceIpRateLimit(request, "afiliados-saque", {
      limit: 5,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const { foreignPartnerResponse } = await import(
      "@/lib/security/partnerGuard"
    );
    const foreign = foreignPartnerResponse(request, { userId: user.id }, body);
    if (foreign) return foreign;

    const result = await solicitarSaqueAfiliado({ userId: user.id });

    return NextResponse.json({
      ok: true,
      status: "Solicitado — Pagamento em até 24h",
      valor_centavos: result.valor_centavos,
      valor_label: formatBRLFromCentavos(result.valor_centavos),
      sites_marcados: result.sites_marcados,
      saque: result.saque,
      note: "Valor limitado ao saldo disponível (fora da trava de 7 dias / CDC Art. 49).",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao solicitar saque.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

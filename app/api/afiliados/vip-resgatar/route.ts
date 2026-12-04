import { NextResponse } from "next/server";
import { VIP_NIVEIS, type VipNivelId } from "@/lib/saas/afiliados";
import { resgatarPremioVip } from "@/lib/saas/afiliados-server";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      nivel?: number;
    };
    const nivel = Number(body.nivel);
    if (!Number.isInteger(nivel) || nivel < 1 || nivel > 7) {
      return NextResponse.json(
        { error: "Informe um patamar válido (Tier I–VII)." },
        { status: 400 },
      );
    }

    const meta = VIP_NIVEIS.find((v) => v.id === nivel);
    const result = await resgatarPremioVip({
      userId: user.id,
      nivel: nivel as VipNivelId,
    });

    return NextResponse.json({
      ok: true,
      nivel,
      recompensa: meta?.recompensa || "",
      status: "solicitado",
      message: `Resgate ${meta?.nome || `Tier ${nivel}`} solicitado via Pix — ${meta?.recompensa || "bonificação"}. Pagamento/envio em até 48h úteis.`,
      ...result,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao resgatar bonificação.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

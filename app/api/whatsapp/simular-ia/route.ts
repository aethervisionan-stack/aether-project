import { NextResponse } from "next/server";
import { resolveOwnerSiteId, simularAtendenteIa } from "@/lib/saas/whatsapp-ia";
import { enforceAiRateLimit } from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const limited = enforceAiRateLimit(request);
    if (limited) return limited;
    const body = (await request.json().catch(() => ({}))) as {
      siteId?: string;
      site_id?: string;
      message?: string;
      mensagem?: string;
      history?: unknown;
    };
    const owner = await resolveOwnerSiteId(body.siteId || body.site_id);
    if ("error" in owner) {
      return NextResponse.json({ error: owner.error }, { status: owner.status });
    }
    const resultado = await simularAtendenteIa({
      siteId: owner.siteId,
      message: body.message || body.mensagem || "",
      history: body.history,
    });
    if ("error" in resultado) {
      return NextResponse.json({ error: resultado.error }, { status: resultado.status });
    }
    return NextResponse.json({ reply: resultado.reply });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível simular o atendente.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

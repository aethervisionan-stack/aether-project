import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { abastecerRadarPorBusca } from "@/lib/saas/radar-abastecer";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const auth = await assertAdminRequest(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const body = (await request.json().catch(() => ({}))) as {
    nicho?: string;
    cidade?: string;
    capitais?: boolean;
    quantidade?: number;
  };
  try {
    const result = await abastecerRadarPorBusca({
      nicho: String(body.nicho || ""),
      cidade: String(body.cidade || ""),
      capitais: Boolean(body.capitais),
      quantidade: Number(body.quantidade) || 15,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha no abastecimento.";
    console.error("[Radar Admin Error]", message.slice(0, 240));
    const status = /limite gratuito|429/.test(message) ? 429 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

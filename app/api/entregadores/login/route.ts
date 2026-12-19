import { NextResponse } from "next/server";
import { loginPartnerDriver } from "@/lib/saas/entregadores-parceiros";
import { sanitizeDomainSlug } from "@/lib/saas/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const result = await loginPartnerDriver({
      slug: sanitizeDomainSlug(String(body.slug || body.loja || "")),
      whatsapp: String(body.whatsapp || ""),
      pin: String(body.pin || ""),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao entrar.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}

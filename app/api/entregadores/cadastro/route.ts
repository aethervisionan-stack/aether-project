import { NextResponse } from "next/server";
import { registerPartnerDriver } from "@/lib/saas/entregadores-parceiros";
import { sanitizeDomainSlug } from "@/lib/saas/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const result = await registerPartnerDriver({
      slug: sanitizeDomainSlug(String(body.slug || body.loja || "")),
      nome: String(body.nome || ""),
      whatsapp: String(body.whatsapp || ""),
      pin: String(body.pin || ""),
      pix: String(body.pix || ""),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha no cadastro.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

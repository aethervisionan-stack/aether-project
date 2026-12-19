import { NextResponse } from "next/server";
import {
  driverSessionCookie,
  loginPartnerDriver,
} from "@/lib/saas/entregadores-parceiros";
import { sanitizeDomainSlug } from "@/lib/saas/domain";
import {
  clearDriverPinFailures,
  driverPinLockResponse,
  recordDriverPinFailure,
} from "@/lib/security/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let slug = "";
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    slug = sanitizeDomainSlug(String(body.slug || body.loja || ""));
    const locked = driverPinLockResponse(request, slug);
    if (locked) return locked;
    const result = await loginPartnerDriver({
      slug,
      whatsapp: String(body.whatsapp || ""),
      pin: String(body.pin || ""),
    });
    clearDriverPinFailures(request, slug);
    const response = NextResponse.json({ ok: true, ...result });
    response.cookies.set(driverSessionCookie(result.session));
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao entrar.";
    recordDriverPinFailure(request, slug);
    return NextResponse.json({ error: message }, { status: 401 });
  }
}

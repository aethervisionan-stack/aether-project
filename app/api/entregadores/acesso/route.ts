import { NextResponse } from "next/server";
import {
  driverSessionCookie,
  openStoreDriverSession,
} from "@/lib/saas/entregadores-parceiros";
import { sanitizeDomainSlug } from "@/lib/saas/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const result = await openStoreDriverSession({
      slug: sanitizeDomainSlug(String(body.slug || "")),
      pin: String(body.pin || ""),
      token: String(body.token || ""),
    });
    const response = NextResponse.json({ ok: true, ...result });
    response.cookies.set(driverSessionCookie(result.session));
    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao entrar.";
    const status = message === "Loja não encontrada." ? 404 : 401;
    return NextResponse.json({ error: message }, { status });
  }
}

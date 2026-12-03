import { NextResponse } from "next/server";
import { PAINEL_COOKIE, painelCookieOptions } from "@/lib/saas/painel-session";

export const runtime = "nodejs";

export async function POST() {
  try {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(PAINEL_COOKIE, "", {
      ...painelCookieOptions(0),
      maxAge: 0,
    });
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "logout_failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

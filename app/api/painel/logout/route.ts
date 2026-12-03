import { NextResponse } from "next/server";
import { PAINEL_COOKIE, painelCookieOptions } from "@/lib/saas/painel-session";

export const runtime = "nodejs";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PAINEL_COOKIE, "", { ...painelCookieOptions(0), maxAge: 0 });
  return res;
}

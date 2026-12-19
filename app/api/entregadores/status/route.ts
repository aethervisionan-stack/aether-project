import { NextResponse } from "next/server";
import {
  DRIVER_SESSION_COOKIE,
  setPartnerOnline,
} from "@/lib/saas/entregadores-parceiros";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sessionFrom(request: Request, body?: Record<string, unknown>) {
  const url = new URL(request.url);
  const cookie = request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${DRIVER_SESSION_COOKIE}=`));
  const cookieValue = cookie
    ? decodeURIComponent(cookie.slice(DRIVER_SESSION_COOKIE.length + 1))
    : "";
  return String(
    body?.session ||
      body?.token ||
      url.searchParams.get("session") ||
      url.searchParams.get("token") ||
      request.headers.get("x-entregador-session") ||
      cookieValue ||
      "",
  ).trim();
}

export async function PATCH(request: Request) {
  try {
    getSupabaseAdmin({ cache: "no-store" });
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const session = sessionFrom(request, body);
    if (!session) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }
    if (typeof body.online !== "boolean") {
      return NextResponse.json(
        { error: "Informe online verdadeiro ou falso." },
        { status: 400 },
      );
    }
    const driver = await setPartnerOnline(session, body.online);
    if (!driver) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }
    return NextResponse.json({
      ok: true,
      online: driver.online,
      driverId: driver.id,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao atualizar o status.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

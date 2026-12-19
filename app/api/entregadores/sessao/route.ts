import { NextResponse } from "next/server";
import {
  confirmPartnerDelivery,
  ordersForPartner,
  partnerFromSession,
  setPartnerOnline,
  settlementForDriver,
} from "@/lib/saas/entregadores-parceiros";
import { listPartnerVisibleOrders } from "@/lib/saas/entregador-portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sessionFrom(request: Request, body?: Record<string, unknown>) {
  const url = new URL(request.url);
  return String(
    body?.session ||
      url.searchParams.get("session") ||
      request.headers.get("x-entregador-session") ||
      "",
  ).trim();
}

export async function GET(request: Request) {
  try {
    const found = await partnerFromSession(sessionFrom(request));
    if (!found) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }
    if (found.driver.status !== "aprovado") {
      return NextResponse.json(
        { error: "Seu vínculo ainda não está aprovado." },
        { status: 403 },
      );
    }
    const orders = await ordersForPartner(found.siteId, found.content, found.driver);
    const all = await listPartnerVisibleOrders(found.siteId);
    return NextResponse.json({
      ok: true,
      storeName: found.storeName,
      slug: found.slug,
      online: found.driver.online,
      driverName: found.driver.nome,
      orders,
      settlement: settlementForDriver(all, found.driver.id),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao carregar.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const session = sessionFrom(request, body);
    const action = String(body.action || "");
    if (action === "online") {
      const driver = await setPartnerOnline(session, body.online === true);
      if (!driver) {
        return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
      }
      return NextResponse.json({ ok: true, online: driver.online });
    }
    if (action === "confirmar") {
      const order = await confirmPartnerDelivery(
        session,
        String(body.orderId || ""),
      );
      if (!order) {
        return NextResponse.json(
          { error: "Não foi possível confirmar essa entrega." },
          { status: 409 },
        );
      }
      return NextResponse.json({ ok: true, order });
    }
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao atualizar.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

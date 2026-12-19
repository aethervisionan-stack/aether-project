import { NextResponse } from "next/server";
import {
  claimPartnerOrder,
  confirmPartnerDelivery,
  confirmStoreSessionDelivery,
  DRIVER_SESSION_COOKIE,
  partnerFromSession,
  partnerQueueBoard,
  releasePartnerOrder,
  setPartnerOnline,
  settlementForDriver,
  skipPartnerOrder,
  storeFleetDriver,
  storeSessionSite,
} from "@/lib/saas/entregadores-parceiros";
import { listPartnerVisibleOrders } from "@/lib/saas/entregador-portal";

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
      url.searchParams.get("session") ||
      request.headers.get("x-entregador-session") ||
      cookieValue ||
      "",
  ).trim();
}

export async function GET(request: Request) {
  try {
    const session = sessionFrom(request);
    const partner = await partnerFromSession(session);
    if (partner) {
      if (partner.driver.status !== "aprovado") {
        return NextResponse.json(
          { error: "Seu vínculo ainda não está aprovado." },
          { status: 403 },
        );
      }
      const board = await partnerQueueBoard(partner.siteId, partner.driver);
      const all = await listPartnerVisibleOrders(partner.siteId);
      return NextResponse.json({
        ok: true,
        storeName: partner.storeName,
        slug: partner.slug,
        online: partner.driver.online,
        driverName: partner.driver.nome,
        driverId: partner.driver.id,
        partner: true,
        orders: board.mine,
        mine: board.mine,
        queue: board.queue,
        disponiveis: board.queue,
        settlement: settlementForDriver(all, partner.driver.id),
      });
    }

    const store = await storeSessionSite(session);
    if (!store) {
      return NextResponse.json({ error: "Sessão inválida." }, { status: 401 });
    }
    const fleet = storeFleetDriver();
    const board = await partnerQueueBoard(store.siteId, fleet);
    const all = await listPartnerVisibleOrders(store.siteId);
    return NextResponse.json({
      ok: true,
      storeName: store.storeName,
      slug: store.slug,
      online: true,
      partner: false,
      orders: board.mine,
      mine: board.mine,
      queue: board.queue,
      disponiveis: board.queue,
      settlement: settlementForDriver(all, fleet.id),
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
      const orderId = String(body.orderId || "");
      const partnerOrder = await confirmPartnerDelivery(session, orderId);
      const order =
        partnerOrder || (await confirmStoreSessionDelivery(session, orderId));
      if (!order) {
        return NextResponse.json(
          { error: "Não foi possível confirmar essa entrega." },
          { status: 409 },
        );
      }
      return NextResponse.json({ ok: true, order });
    }
    if (action === "pegar") {
      const claimed = await claimPartnerOrder(session, String(body.orderId || ""));
      if (!claimed.ok) {
        return NextResponse.json(
          { error: claimed.error, taken: claimed.taken },
          { status: claimed.taken ? 409 : 400 },
        );
      }
      return NextResponse.json({ ok: true });
    }
    if (action === "pular") {
      const skipped = await skipPartnerOrder(session, String(body.orderId || ""));
      if (!skipped) {
        return NextResponse.json(
          { error: "Não foi possível pular este pedido." },
          { status: 409 },
        );
      }
      return NextResponse.json({ ok: true });
    }
    if (action === "devolver") {
      const released = await releasePartnerOrder(session, String(body.orderId || ""));
      if (!released) {
        return NextResponse.json(
          { error: "Não foi possível devolver este pedido para a fila." },
          { status: 409 },
        );
      }
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao atualizar.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

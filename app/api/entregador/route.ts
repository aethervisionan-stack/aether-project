import { NextResponse } from "next/server";
import {
  confirmDriverDelivery,
  driverAccessOk,
  isOutForDelivery,
  listDriverOrders,
  loadDriverSite,
  settlementFromOrders,
} from "@/lib/saas/entregador-portal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function credentials(request: Request, body?: Record<string, unknown>) {
  const url = new URL(request.url);
  return {
    slug: String(body?.slug || url.searchParams.get("slug") || "").trim(),
    pin: String(body?.pin || url.searchParams.get("pin") || "").trim(),
    token: String(body?.token || url.searchParams.get("token") || "").trim(),
  };
}

export async function GET(request: Request) {
  try {
    const creds = credentials(request);
    const loaded = await loadDriverSite(creds.slug);
    if (!loaded) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }
    if (!driverAccessOk(loaded.content, creds)) {
      return NextResponse.json({ error: "PIN ou link inválido." }, { status: 401 });
    }
    const orders = await listDriverOrders(loaded.site.id);
    const settlement = settlementFromOrders(orders);
    const disponiveis = orders.filter((order) =>
      isOutForDelivery({
        ...order,
        status: order.status,
        tipo_entrega: order.tipo_entrega,
      }),
    );
    return NextResponse.json({
      ok: true,
      storeName: loaded.site.nome_empresa,
      orders: disponiveis,
      disponiveis,
      settlement: {
        corridasHoje: settlement.corridasHoje,
        taxasHoje: settlement.taxasHoje,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao carregar entregas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const creds = credentials(request, body);
    const loaded = await loadDriverSite(creds.slug);
    if (!loaded) {
      return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    }
    if (!driverAccessOk(loaded.content, creds)) {
      return NextResponse.json({ error: "PIN ou link inválido." }, { status: 401 });
    }
    const orderId = String(body.orderId || "").trim();
    if (!orderId) {
      return NextResponse.json({ error: "Pedido obrigatório." }, { status: 400 });
    }
    const order = await confirmDriverDelivery(loaded.site.id, orderId);
    if (!order) {
      return NextResponse.json(
        { error: "Esse pedido não está em entrega." },
        { status: 409 },
      );
    }
    const orders = await listDriverOrders(loaded.site.id);
    const settlement = settlementFromOrders(orders);
    return NextResponse.json({
      ok: true,
      order,
      settlement: {
        corridasHoje: settlement.corridasHoje,
        taxasHoje: settlement.taxasHoje,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao confirmar entrega.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

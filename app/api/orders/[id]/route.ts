import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { toPublicOrder } from "@/lib/public-order";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const orderId = String(id || "").trim();
    if (!orderId) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }
    const order = await getOrder(orderId);
    if (!order) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    return NextResponse.json({ order: toPublicOrder(order) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "order_get_failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

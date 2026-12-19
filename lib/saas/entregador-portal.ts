import { randomBytes } from "crypto";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite, type SiteRecord } from "@/lib/saas/types";
import { loadSiteByStorefrontSlug } from "@/lib/saas/store-seo";

export type DriverOrder = {
  id: string;
  customerName: string;
  whatsapp: string;
  address: string;
  total: number;
  fee: number;
  payMethod: string;
  paidOnline: boolean;
  changeFor: number;
  createdAt: string;
  deliveredAt: string;
  fulfillment: string;
  fulfillment_status: string;
  fila_status: string;
  entregador_id: string;
};

export function newDriverToken(): string {
  return randomBytes(16).toString("hex");
}

export function normalizeDriverPin(raw: unknown): string {
  return String(raw || "")
    .replace(/\D+/g, "")
    .slice(0, 4);
}

export function driverAccessOk(
  content: ConteudoSite,
  input: { pin?: string; token?: string },
): boolean {
  const token = String(input.token || "").trim();
  if (token && content.entregador_token && token === content.entregador_token) {
    return true;
  }
  const pin = normalizeDriverPin(input.pin);
  return pin.length === 4 && pin === content.entregador_pin;
}

export function isOutForDelivery(order: {
  fulfillment?: string;
  fulfillment_status?: string;
  fila_status?: string;
}): boolean {
  if (String(order.fulfillment || "") === "pickup") return false;
  const fs = String(order.fulfillment_status || "").toLowerCase();
  const fila = String(order.fila_status || "").toLowerCase();
  if (
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "done" ||
    fila === "concluido"
  ) {
    return false;
  }
  return (
    fs === "out_for_delivery" ||
    fs === "uber_dispatched" ||
    fs === "em_entrega" ||
    fs === "em_rota" ||
    fs === "retirada" ||
    fs === "ready" ||
    fila === "em_rota"
  );
}

export function isDeliveredToday(
  order: {
    fulfillment?: string;
    fulfillment_status?: string;
    fila_status?: string;
    deliveredAt?: string;
    createdAt?: string;
  },
  startMs: number,
): boolean {
  if (String(order.fulfillment || "") === "pickup") return false;
  const fs = String(order.fulfillment_status || "").toLowerCase();
  const fila = String(order.fila_status || "").toLowerCase();
  const done =
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "done" ||
    fila === "concluido";
  if (!done) return false;
  const stamp = Date.parse(order.deliveredAt || order.createdAt || "");
  return Number.isFinite(stamp) && stamp >= startMs;
}

export function startOfSaoPauloDay(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return Date.parse(`${year}-${month}-${day}T00:00:00-03:00`);
}

export function orderPayloadPaid(payload: Record<string, unknown>): boolean {
  const status = String(payload.status || "").toLowerCase();
  return (
    payload.pagamento_confirmado === true ||
    status === "paid" ||
    status === "pago" ||
    status === "pix_pago" ||
    status === "cartao_pago" ||
    Boolean(String(payload.paidAt || "").trim())
  );
}

function paidOnline(payload: Record<string, unknown>): boolean {
  const method = String(payload.payMethod || "").toLowerCase();
  return orderPayloadPaid(payload) && (method === "pix" || method === "card");
}

function toDriverOrder(
  payload: Record<string, unknown>,
  requirePaid = true,
): DriverOrder | null {
  const id = String(payload.id || "").trim();
  if (!id) return null;
  const paid = orderPayloadPaid(payload);
  if (requirePaid && !paid) return null;
  return {
    id,
    customerName: String(payload.customerName || "Cliente"),
    whatsapp: String(payload.whatsapp || ""),
    address: String(payload.address || ""),
    total: Number(payload.total) || 0,
    fee: Number(payload.valorFrete99 ?? payload.valorFreteUber) || 0,
    payMethod: String(payload.payMethod || ""),
    paidOnline: paidOnline(payload),
    changeFor: Number(payload.changeFor) || 0,
    createdAt: String(payload.createdAt || ""),
    deliveredAt: String(payload.deliveredAt || ""),
    fulfillment: String(payload.fulfillment || "delivery"),
    fulfillment_status: String(payload.fulfillment_status || ""),
    fila_status: String(payload.fila_status || ""),
    entregador_id: String(payload.entregador_id || ""),
  };
}

export async function loadDriverSite(slug: string): Promise<{
  site: SiteRecord;
  content: ConteudoSite;
} | null> {
  const site = await loadSiteByStorefrontSlug(slug);
  if (!site) return null;
  return {
    site,
    content: withContentDefaults(site.conteudo_json, {
      cidade: site.cidade,
      estilo: site.estilo,
    }),
  };
}

export async function listDriverOrders(siteId: string): Promise<DriverOrder[]> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("loja_pedidos")
    .select("payload")
    .eq("site_id", siteId)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error || !Array.isArray(data)) return [];
  const rows: DriverOrder[] = [];
  for (const row of data) {
    const payload = (row as { payload?: unknown }).payload;
    if (!payload || typeof payload !== "object") continue;
    const order = toDriverOrder(payload as Record<string, unknown>);
    if (order) rows.push(order);
  }
  return rows;
}

export async function listPartnerVisibleOrders(siteId: string): Promise<DriverOrder[]> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("loja_pedidos")
    .select("payload")
    .eq("site_id", siteId)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error || !Array.isArray(data)) return [];
  const rows: DriverOrder[] = [];
  for (const row of data) {
    const payload = (row as { payload?: unknown }).payload;
    if (!payload || typeof payload !== "object") continue;
    const record = payload as Record<string, unknown>;
    const order = toDriverOrder(record, false);
    if (!order) continue;
    if (orderPayloadPaid(record) || isOutForDelivery(order)) rows.push(order);
  }
  return rows;
}

export function settlementFromOrders(orders: DriverOrder[]) {
  const start = startOfSaoPauloDay();
  const done = orders.filter((order) => isDeliveredToday(order, start));
  const taxas = done.reduce((sum, order) => sum + (Number(order.fee) || 0), 0);
  return {
    corridasHoje: done.length,
    taxasHoje: Number(taxas.toFixed(2)),
    concluidas: done,
  };
}

export async function confirmDriverDelivery(
  siteId: string,
  orderId: string,
): Promise<DriverOrder | null> {
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  const { data, error } = await supabase
    .from("loja_pedidos")
    .select("payload, site_id")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !data) return null;
  if (String((data as { site_id?: string }).site_id || "") !== siteId) return null;
  const raw = (data as { payload?: unknown }).payload;
  if (!raw || typeof raw !== "object") return null;
  const payload = { ...(raw as Record<string, unknown>) };
  const current = toDriverOrder(payload);
  if (!current || !isOutForDelivery(current)) return null;
  const deliveredAt = new Date().toISOString();
  payload.fulfillment_status = "delivered";
  payload.fila_status = "concluido";
  payload.visualizado = true;
  payload.deliveredAt = deliveredAt;
  payload.updatedAt = deliveredAt;
  const write = await supabase
    .from("loja_pedidos")
    .update({ payload, updated_at: deliveredAt })
    .eq("id", orderId)
    .eq("site_id", siteId);
  if (write.error) return null;
  await supabase.from("loja_pedido_status").upsert(
    {
      id: orderId,
      site_id: siteId,
      etapa: "entregue",
      fulfillment: "delivery",
      updated_at: deliveredAt,
    },
    { onConflict: "id" },
  );
  return toDriverOrder(payload);
}

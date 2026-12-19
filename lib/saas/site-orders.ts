import { randomUUID } from "crypto";
import { formatBRL, type CatalogoProduto } from "@/lib/saas/commerce";
import {
  formatComplementPlain,
  type SelectedComplement,
} from "@/lib/saas/complementos";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  deleteLojaPedido,
  getLojaPedido,
  listLojaPedidoPayloads,
  upsertLojaPedido,
} from "@/lib/saas/loja-pedidos-store";

export type SiteOrderLine = {
  id: string;
  nome: string;
  qty: number;
  preco: number;
  subtotal: number;
  complementos?: SelectedComplement[];
  obs?: string;
};

export type SiteOrder = {
  id: string;
  siteId: string;
  empresa: string;
  whatsapp: string;
  status: "pending" | "paid" | "failed";
  payMethod: "pix" | "card" | "on_delivery" | "link";
  fulfillment: "delivery" | "pickup";
  customerName: string;
  address: string;
  notes: string;
  items: SiteOrderLine[];
  total: number;
  pixPayload?: string;
  ticketMessage: string;
  createdAt: string;
  paidAt?: string;
  /** Split checkout extras */
  stripeSessionId?: string;
  /** @deprecated Legacy Asaas payment id */
  asaasPaymentId?: string;
  lojistaWalletId?: string;
  valorProdutos?: number;
  valorFrete99?: number;
  valorFreteUber?: number;
  buyerEmail?: string;
  dispatch99Id?: string;
  dispatch99Status?: string;
  uberDirectId?: string;
  uberDirectStatus?: string;
  uberTrackingUrl?: string;
  /** Uber Direct quote id used for checkout / dispatch */
  quote_id?: string;
  quote_expires_at?: string;
  /** Raw Uber fee in cents (platform-retained ride cost) */
  uber_fee_cents?: number;
  /** Customer-facing Uber fee in cents after pass-through */
  customer_fee_cents?: number;
  /** Customer choice at checkout when hybrid / single mode */
  delivery_option?: "uber" | "own";
  /** Lojista fulfillment: own riders wait here after pay */
  fulfillment_status?:
    | "aguardando_pagamento"
    | "novo"
    | "em_preparo"
    | "awaiting_own_delivery"
    | "uber_dispatched"
    | "out_for_delivery"
    | "delivered"
    | string;
  /**
   * Kitchen queue. `aguardando_pagamento` stays off the board and silent.
   * `novo` is a confirmed order that rings until viewed or accepted.
   */
  fila_status?:
    | "aguardando_pagamento"
    | "novo"
    | "em_preparo"
    | "em_rota"
    | "concluido";
  /** True only after Stripe paid, or after the customer confirms Pix/WhatsApp. */
  pagamento_confirmado?: boolean;
  /** Merchant opened this confirmed order or accepted it. Stops its bell. */
  visualizado?: boolean;
  /** Manual launch from iFood / 99Food board */
  external_source?: string;
  couponCode?: string;
  couponDiscount?: number;
  bairro?: string;
  changeFor?: number;
  /** Partner driver assigned when the merchant accepts a delivery order. */
  entregador_id?: string;
  entregador_nome?: string;
  /** Temporary kitchen simulation. Excluded from real cash totals. */
  isDemo?: boolean;
  /** Last local mutation, used to merge with the Supabase copy. */
  updatedAt?: string;
};

export type CreateSiteOrderInput = {
  siteId: string;
  empresa: string;
  whatsapp: string;
  payMethod: SiteOrder["payMethod"];
  fulfillment: SiteOrder["fulfillment"];
  customerName: string;
  address: string;
  notes: string;
  lines: {
    product: CatalogoProduto;
    qty: number;
    subtotal: number;
    notes?: string;
    complementos?: SelectedComplement[];
  }[];
  total: number;
  pixPayload?: string;
  stripeSessionId?: string;
  asaasPaymentId?: string;
  lojistaWalletId?: string;
  valorProdutos?: number;
  valorFrete99?: number;
  valorFreteUber?: number;
  buyerEmail?: string;
  quote_id?: string;
  quote_expires_at?: string;
  uber_fee_cents?: number;
  customer_fee_cents?: number;
  delivery_option?: "uber" | "own";
  fulfillment_status?: SiteOrder["fulfillment_status"];
  fila_status?: SiteOrder["fila_status"];
  pagamento_confirmado?: boolean;
  visualizado?: boolean;
  external_source?: string;
  couponCode?: string;
  couponDiscount?: number;
  bairro?: string;
  changeFor?: number;
};

const g = globalThis as typeof globalThis & {
  __saasSiteOrders?: Map<string, SiteOrder>;
};

function store(): Map<string, SiteOrder> {
  if (!g.__saasSiteOrders) g.__saasSiteOrders = new Map();
  return g.__saasSiteOrders;
}

export function buildOwnerTicket(order: Omit<SiteOrder, "ticketMessage">): string {
  const itemsText = order.items
    .map((l) => {
      const detail = formatComplementPlain(l.complementos || [], l.obs);
      return `• ${l.qty}x ${l.nome}${detail ? `\n${detail}` : ""} — ${formatBRL(l.subtotal)}`;
    })
    .join("\n");
  const fulfillmentLabel =
    order.fulfillment === "delivery" ? "Entrega" : "Retirada";
  const payLabel =
    order.payMethod === "pix"
      ? "Pix Instantâneo"
      : order.payMethod === "card"
        ? "Cartão"
        : order.payMethod === "on_delivery"
          ? "Pagar na entrega/retirada"
          : "Link de pagamento";
  const statusLine =
    order.status === "paid"
      ? "✅ PAGO CONFIRMADO"
      : order.status === "failed"
        ? "❌ FALHOU"
        : "⏳ AGUARDANDO PAGAMENTO";

  let msg =
    `*🎫 TICKET DE PRODUÇÃO — ${order.empresa}*\n` +
    `━━━━━━━━━━━━━━\n` +
    `*Pedido:* #${order.id.slice(0, 8).toUpperCase()}\n` +
    `*Status:* ${statusLine}\n` +
    `*Cliente:* ${order.customerName || "—"}\n` +
    `*Modalidade:* ${fulfillmentLabel}\n`;
  if (order.fulfillment === "delivery") {
    msg += `*Endereço:* ${order.address || "—"}\n`;
    if (order.delivery_option === "uber") {
      msg += `*Entrega:* Entrega Automática via Uber\n`;
    } else if (order.delivery_option === "own") {
      msg += `*Entrega:* Própria (lojista)\n`;
    }
  }
  msg +=
    `\n*Itens:*\n${itemsText}\n\n` +
    `*Total:* ${formatBRL(order.total)}\n` +
    `*Pagamento:* ${payLabel}\n`;
  if (order.notes.trim()) msg += `*Obs.:* ${order.notes.trim()}\n`;
  if (order.payMethod === "pix" && order.pixPayload) {
    msg += `\n*Pix copia-e-cola:*\n${order.pixPayload}\n`;
  }
  const awaitingOwn =
    order.status === "paid" &&
    (order.fulfillment_status === "awaiting_own_delivery" ||
      order.delivery_option === "own");
  msg +=
    `━━━━━━━━━━━━━━\n` +
    (awaitingOwn
      ? "Aguardando envio próprio."
      : order.status === "paid"
        ? "Produzir agora e avisar o cliente."
        : "Aguardando confirmação de pagamento.");
  return msg;
}

export function createSiteOrder(input: CreateSiteOrderInput): SiteOrder {
  const id = randomUUID();
  const items: SiteOrderLine[] = input.lines.map((l) => ({
    id: l.product.id,
    nome: l.product.nome,
    qty: l.qty,
    preco: l.product.preco,
    subtotal: l.subtotal,
    ...(l.complementos?.length ? { complementos: l.complementos } : {}),
    ...(l.notes?.trim() ? { obs: l.notes.trim() } : {}),
  }));
  const base: Omit<SiteOrder, "ticketMessage"> = {
    id,
    siteId: input.siteId,
    empresa: input.empresa,
    whatsapp: input.whatsapp,
    status: "pending",
    payMethod: input.payMethod,
    fulfillment: input.fulfillment,
    customerName: input.customerName,
    address: input.address,
    notes: input.notes,
    items,
    total: input.total,
    pixPayload: input.pixPayload,
    stripeSessionId: input.stripeSessionId,
    asaasPaymentId: input.asaasPaymentId,
    lojistaWalletId: input.lojistaWalletId,
    valorProdutos: input.valorProdutos,
    valorFrete99: input.valorFrete99,
    valorFreteUber: input.valorFreteUber,
    buyerEmail: input.buyerEmail,
    quote_id: input.quote_id,
    quote_expires_at: input.quote_expires_at,
    uber_fee_cents: input.uber_fee_cents,
    customer_fee_cents: input.customer_fee_cents,
    delivery_option: input.delivery_option,
    fulfillment_status: input.fulfillment_status || "aguardando_pagamento",
    fila_status: input.fila_status || "aguardando_pagamento",
    pagamento_confirmado: false,
    visualizado: false,
    external_source: input.external_source,
    couponCode: input.couponCode,
    couponDiscount: input.couponDiscount,
    bairro: input.bairro,
    changeFor: input.changeFor,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const order: SiteOrder = {
    ...base,
    ticketMessage: buildOwnerTicket(base),
  };
  store().set(id, order);
  persistLojaPedido(order);
  return order;
}

export function getSiteOrder(id: string): SiteOrder | null {
  return store().get(id) ?? null;
}

export function findSiteOrderByAsaasPaymentId(
  paymentId: string,
): SiteOrder | null {
  const id = String(paymentId || "").trim();
  if (!id) return null;
  for (const order of store().values()) {
    if (order.asaasPaymentId === id) return order;
  }
  return null;
}

export function findSiteOrderByStripeSessionId(
  sessionId: string,
): SiteOrder | null {
  const id = String(sessionId || "").trim();
  if (!id) return null;
  for (const order of store().values()) {
    if (order.stripeSessionId === id) return order;
  }
  return null;
}

export function findSiteOrderByUberDirectId(
  deliveryId: string,
): SiteOrder | null {
  const id = String(deliveryId || "").trim();
  if (!id) return null;
  for (const order of store().values()) {
    if (order.uberDirectId === id) return order;
  }
  return null;
}

export function patchSiteOrder(
  id: string,
  patch: Partial<SiteOrder>,
): SiteOrder | null {
  const existing = store().get(id);
  if (!existing) return null;
  const nextBase: Omit<SiteOrder, "ticketMessage"> = {
    ...existing,
    ...patch,
    id: existing.id,
    updatedAt: new Date().toISOString(),
  };
  const next: SiteOrder = {
    ...nextBase,
    ticketMessage: buildOwnerTicket(nextBase),
  };
  store().set(id, next);
  persistLojaPedido(next);
  return next;
}

function pedidoPayload(order: SiteOrder, updatedAt: string) {
  return {
    id: order.id,
    siteId: order.siteId,
    status: order.status,
    payMethod: order.payMethod,
    fulfillment: order.fulfillment,
    customerName: order.customerName,
    whatsapp: order.whatsapp,
    buyerEmail: order.buyerEmail || "",
    address: order.address || "",
    notes: order.notes || "",
    items: order.items.map((item) => ({
      nome: item.nome,
      qty: item.qty,
      subtotal: item.subtotal,
      ...(item.complementos?.length ? { complementos: item.complementos } : {}),
      ...(item.obs ? { obs: item.obs } : {}),
    })),
    total: order.total,
    createdAt: order.createdAt,
    paidAt: order.paidAt || "",
    updatedAt,
    fila_status: order.fila_status || "",
    fulfillment_status: order.fulfillment_status || "",
    pagamento_confirmado: order.pagamento_confirmado === true,
    delivery_option: order.delivery_option || "",
    valorProdutos: order.valorProdutos || 0,
    valorFrete99: order.valorFrete99 || 0,
    couponCode: order.couponCode || "",
    couponDiscount: order.couponDiscount || 0,
    bairro: order.bairro || "",
    changeFor: order.changeFor || 0,
    entregador_id: order.entregador_id || "",
    entregador_nome: order.entregador_nome || "",
    isDemo: order.isDemo === true,
    external_source: order.external_source || "",
  };
}

function missingTable(message: string): boolean {
  return /does not exist|schema cache|42P01/i.test(message);
}

/** Grava o pedido e o status público que a tela do cliente acompanha. */
export async function saveLojaPedido(order: SiteOrder): Promise<void> {
  const updatedAt = order.updatedAt || new Date().toISOString();
  try {
    const saved = await upsertLojaPedido({
      id: order.id,
      siteId: order.siteId,
      payload: pedidoPayload(order, updatedAt),
      createdAt: order.createdAt,
      updatedAt,
    });
    if (!saved) {
      console.error("[loja_pedidos]", "falha ao gravar pedido");
    }
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const etapa = etapaPublica(order.fulfillment_status, order.fila_status);
    const statusWrite = await supabase.from("loja_pedido_status").upsert(
      {
        id: order.id,
        site_id: order.siteId,
        etapa,
        fulfillment: order.fulfillment === "pickup" ? "pickup" : "delivery",
        updated_at: updatedAt,
      },
      { onConflict: "id" },
    );
    if (statusWrite.error && !missingTable(statusWrite.error.message)) {
      console.error("[loja_pedido_status]", statusWrite.error.message);
    }
  } catch {
    /* a loja segue no processo atual se a tabela ainda não existir */
  }
}

function persistLojaPedido(order: SiteOrder): void {
  void saveLojaPedido(order);
}

export async function flushLojaPedido(id: string): Promise<void> {
  const order = getSiteOrder(id);
  if (order) await saveLojaPedido(order);
}

function etapaPublica(fulfillmentStatus?: string, filaStatus?: string): string {
  const fs = String(fulfillmentStatus || "").toLowerCase();
  const fila = String(filaStatus || "").toLowerCase();
  if (
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "concluidos" ||
    fs === "done" ||
    fila === "concluido"
  ) {
    return "entregue";
  }
  if (
    fs === "out_for_delivery" ||
    fs === "uber_dispatched" ||
    fs === "em_entrega" ||
    fs === "em_rota" ||
    fs === "entrega" ||
    fs === "saiu_para_entrega" ||
    fs === "retirada" ||
    fs === "ready" ||
    fila === "em_rota" ||
    fila === "entrega"
  ) {
    return "saiu";
  }
  if (
    fs === "preparing" ||
    fs === "em_preparo" ||
    fs === "preparo" ||
    fila === "em_preparo"
  ) {
    return "preparo";
  }
  return "recebido";
}

export async function updatePersistedPedidoStatus(
  siteId: string,
  orderId: string,
  patch: {
    fulfillment_status?: string;
    fila_status?: string;
    visualizado?: boolean;
  },
): Promise<boolean> {
  try {
    const stored = await getLojaPedido(orderId, siteId);
    if (!stored || stored.site_id !== siteId) return false;
    const payload = { ...stored.payload };
    const updatedAt = new Date().toISOString();
    if (patch.fulfillment_status) {
      payload.fulfillment_status = patch.fulfillment_status;
    }
    if (patch.fila_status) payload.fila_status = patch.fila_status;
    if (patch.visualizado === true) payload.visualizado = true;
    const goingOut =
      patch.fulfillment_status === "out_for_delivery" ||
      patch.fulfillment_status === "entrega" ||
      patch.fulfillment_status === "saiu_para_entrega" ||
      patch.fila_status === "em_rota" ||
      patch.fila_status === "entrega";
    if (goingOut) {
      payload.fulfillment_status = "out_for_delivery";
      payload.fila_status = "em_rota";
      payload.status = "entrega";
      payload.tipo_entrega =
        String(payload.fulfillment || "") === "pickup" ? "retirada" : "entrega";
    }
    payload.updatedAt = updatedAt;
    const write = await upsertLojaPedido({
      id: orderId,
      siteId,
      payload,
      updatedAt,
    });
    if (!write) return false;
    const supabase = getSupabaseAdmin({ cache: "no-store" });
    const etapa = etapaPublica(
      String(payload.fulfillment_status || ""),
      String(payload.fila_status || ""),
    );
    const fulfillment =
      String(payload.fulfillment || "") === "pickup" ? "pickup" : "delivery";
    await supabase.from("loja_pedido_status").upsert(
      {
        id: orderId,
        site_id: siteId,
        etapa,
        fulfillment,
        updated_at: updatedAt,
      },
      { onConflict: "id" },
    );
    const accepted =
      patch.fulfillment_status === "em_preparo" ||
      patch.fulfillment_status === "preparing" ||
      patch.fulfillment_status === "out_for_delivery" ||
      patch.fulfillment_status === "entrega" ||
      patch.fulfillment_status === "saiu_para_entrega" ||
      patch.fila_status === "em_preparo" ||
      patch.fila_status === "em_rota" ||
      patch.fila_status === "entrega";
    if (accepted) {
      const { routeAcceptedDeliveryOrder } = await import(
        "@/lib/saas/entregadores-parceiros"
      );
      await routeAcceptedDeliveryOrder(siteId, orderId);
      const routed = await getLojaPedido(orderId, siteId);
      const memory = getSiteOrder(orderId);
      if (memory && routed) {
        patchSiteOrder(orderId, {
          entregador_id: String(routed.payload.entregador_id || ""),
          entregador_nome: String(routed.payload.entregador_nome || ""),
        });
      }
    }
    return true;
  } catch {
    return false;
  }
}

export type PersistedPainelOrder = {
  id: string;
  status: string;
  payMethod?: string;
  fulfillment: string;
  delivery_option?: string;
  fulfillment_status?: string;
  fila_status?: string;
  pagamento_confirmado?: boolean;
  visualizado?: boolean;
  customerName: string;
  whatsapp?: string;
  address: string;
  notes?: string;
  total: number;
  createdAt: string;
  paidAt?: string;
  items?: { nome: string; qty: number; subtotal: number; obs?: string }[];
  empresa?: string;
  valorProdutos?: number;
  valorFrete?: number;
  couponCode?: string;
  couponDiscount?: number;
  changeFor?: number;
  bairro?: string;
  uberDirectId?: string;
  uberDirectStatus?: string;
  uberTrackingUrl?: string;
  external_source?: string;
  entregador_id?: string;
  entregador_nome?: string;
  isDemo?: boolean;
};

export async function listPersistedPainelOrders(
  siteId: string,
): Promise<PersistedPainelOrder[]> {
  try {
    const payloads = await listLojaPedidoPayloads(siteId, 80);
    const rows: PersistedPainelOrder[] = [];
    for (const p of payloads) {
      const id = String(p.id || "").trim();
      if (!id) continue;
      const paid =
        p.pagamento_confirmado === true ||
        String(p.status || "") === "paid" ||
        String(p.status || "") === "entrega" ||
        String(p.status || "") === "saiu_para_entrega";
      if (!paid) continue;
      rows.push({
        id,
        status: String(p.fila_status || "") === "novo" ? "novo" : String(p.status || ""),
        payMethod: String(p.payMethod || ""),
        fulfillment: String(p.fulfillment || "delivery"),
        delivery_option: String(p.delivery_option || ""),
        fulfillment_status: String(p.fulfillment_status || ""),
        fila_status: String(p.fila_status || ""),
        pagamento_confirmado: p.pagamento_confirmado === true,
        visualizado: p.visualizado === true,
        customerName: String(p.customerName || ""),
        whatsapp: String(p.whatsapp || ""),
        address: String(p.address || ""),
        notes: String(p.notes || ""),
        total: Number(p.total) || 0,
        createdAt: String(p.createdAt || ""),
        paidAt: String(p.paidAt || ""),
        items: Array.isArray(p.items)
          ? (p.items as PersistedPainelOrder["items"])
          : [],
        valorProdutos: Number(p.valorProdutos) || 0,
        valorFrete: Number(p.valorFrete99 ?? p.valorFreteUber) || 0,
        couponCode: String(p.couponCode || ""),
        couponDiscount: Number(p.couponDiscount) || 0,
        changeFor: Number(p.changeFor) || 0,
        bairro: String(p.bairro || ""),
        entregador_id: String(p.entregador_id || ""),
        entregador_nome: String(p.entregador_nome || ""),
        external_source: String(p.external_source || ""),
        isDemo: p.isDemo === true || String(p.id || "") === "DEMO-01",
      });
    }
    return rows;
  } catch {
    return [];
  }
}

function kitchenStillWaiting(order: SiteOrder): boolean {
  const fila = String(order.fila_status || "");
  const fs = String(order.fulfillment_status || "");
  return (
    !fila ||
    fila === "aguardando_pagamento" ||
    fs === "aguardando_pagamento" ||
    fs === "new"
  );
}

/** Confirmed payment: enters the kitchen as `novo` and may ring the bell. */
export function markSiteOrderPaid(id: string): SiteOrder | null {
  const existing = store().get(id);
  if (!existing) return null;
  const waiting = kitchenStillWaiting(existing);
  return patchSiteOrder(id, {
    status: "paid",
    paidAt: existing.paidAt || new Date().toISOString(),
    pagamento_confirmado: true,
    fila_status: waiting ? "novo" : existing.fila_status,
    fulfillment_status: waiting ? "novo" : existing.fulfillment_status,
    visualizado: waiting ? false : existing.visualizado,
  });
}

export function listSiteOrdersBySiteId(siteId: string): SiteOrder[] {
  const id = String(siteId || "").trim();
  if (!id) return [];
  return Array.from(store().values())
    .filter((o) => o.siteId === id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export const DEMO_ORDER_ID = "DEMO-01";

export function isDemoPedidoPayload(payload: Record<string, unknown> | null | undefined): boolean {
  if (!payload) return false;
  return (
    payload.isDemo === true ||
    String(payload.id || "") === DEMO_ORDER_ID ||
    String(payload.external_source || "") === "DEMO"
  );
}

/** Temporary paid delivery used by the kitchen simulation. */
export async function createDemoDeliveryOrder(
  siteId: string,
  empresa: string,
): Promise<Record<string, unknown>> {
  await removeDemoDeliveryOrder(siteId);
  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    id: DEMO_ORDER_ID,
    siteId,
    empresa,
    isDemo: true,
    external_source: "DEMO",
    status: "paid",
    payMethod: "pix",
    fulfillment: "delivery",
    tipo_entrega: "entrega",
    delivery_option: "own",
    customerName: "Cliente Demo",
    whatsapp: "",
    address: "Rua das Flores, 120 - Centro",
    notes: "Pedido de demonstração",
    items: [
      { nome: "Combo Smash", qty: 1, subtotal: 32 },
      { nome: "Refri", qty: 1, subtotal: 10 },
    ],
    valorProdutos: 42,
    valorFrete99: 6,
    total: 48,
    pagamento_confirmado: true,
    fulfillment_status: "novo",
    fila_status: "novo",
    visualizado: false,
    createdAt: now,
    paidAt: now,
    updatedAt: now,
    entregador_id: "",
    entregador_nome: "",
  };
  const saved = await upsertLojaPedido({
    id: DEMO_ORDER_ID,
    siteId,
    payload,
    createdAt: now,
    updatedAt: now,
  });
  if (!saved) throw new Error("Não foi possível salvar o pedido de demonstração.");
  const supabase = getSupabaseAdmin({ cache: "no-store" });
  await supabase.from("loja_pedido_status").upsert(
    {
      id: DEMO_ORDER_ID,
      site_id: siteId,
      etapa: "recebido",
      fulfillment: "delivery",
      updated_at: now,
    },
    { onConflict: "id" },
  );
  return payload;
}

export async function removeDemoDeliveryOrder(siteId: string): Promise<void> {
  await deleteLojaPedido(DEMO_ORDER_ID, siteId);
}

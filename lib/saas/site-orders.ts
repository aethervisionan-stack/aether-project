import { randomUUID } from "crypto";
import { formatBRL, type CatalogoProduto } from "@/lib/saas/commerce";
import {
  formatComplementPlain,
  type SelectedComplement,
} from "@/lib/saas/complementos";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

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

function persistLojaPedido(order: SiteOrder): void {
  const updatedAt = order.updatedAt || new Date().toISOString();
  void (async () => {
    try {
      const supabase = getSupabaseAdmin({ cache: "no-store" });
      const { error } = await supabase.from("loja_pedidos").upsert(
        {
          id: order.id,
          site_id: order.siteId,
          payload: {
            id: order.id,
            siteId: order.siteId,
            status: order.status,
            payMethod: order.payMethod,
            fulfillment: order.fulfillment,
            customerName: order.customerName,
            whatsapp: order.whatsapp,
            buyerEmail: order.buyerEmail || "",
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
          },
          created_at: order.createdAt,
          updated_at: updatedAt,
        },
        { onConflict: "id" },
      );
      if (
        error &&
        !/does not exist|schema cache|42P01/i.test(error.message)
      ) {
        console.error("[loja_pedidos]", error.message);
      }
    } catch {
      /* a loja segue no processo atual se a tabela ainda não existir */
    }
  })();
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

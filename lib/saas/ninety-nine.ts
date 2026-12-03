import { randomUUID } from "crypto";
import type { SiteOrder } from "@/lib/saas/site-orders";

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function waLink(whatsapp: string, message?: string): string {
  const wa = digitsOnly(String(whatsapp || ""));
  if (!wa) return "#";
  const phone = wa.startsWith("55") ? wa : `55${wa}`;
  const base = `https://wa.me/${phone}`;
  const text = typeof message === "string" ? message.trim() : "";
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function ninetyNineMasterApiKey(): string {
  return String(process.env.NINETY_NINE_MASTER_API_KEY || "").trim();
}

export function hasNinetyNineKey(): boolean {
  const key = ninetyNineMasterApiKey();
  return Boolean(key) && !/^sua_|your_|xxx|placeholder/i.test(key);
}

export type Dispatch99Input = {
  order: SiteOrder;
  pickupAddress?: string;
  lojistaWhatsapp?: string;
  lojistaNome?: string;
};

export type Dispatch99Result = {
  ok: boolean;
  simulated: boolean;
  dispatchId: string;
  status: string;
  message: string;
  raw?: Record<string, unknown>;
};

/**
 * Dispatch 99 delivery using the SaaS master key.
 * Real HTTP endpoint is stubbed until partner credentials are live — always
 * returns a trackable dispatch id (simulated when key missing).
 */
export async function dispatchNinetyNine(
  input: Dispatch99Input,
): Promise<Dispatch99Result> {
  const order = input.order;
  if (order.fulfillment !== "delivery") {
    return {
      ok: true,
      simulated: true,
      dispatchId: "skip_pickup",
      status: "skipped",
      message: "Pedido é retirada — sem despacho 99.",
    };
  }

  const payload = {
    externalOrderId: order.id,
    merchantName: input.lojistaNome || order.empresa,
    pickupAddress: input.pickupAddress || "Endereço do lojista",
    dropoffAddress: order.address || "Endereço do cliente",
    customerName: order.customerName || "Cliente",
    customerPhone: order.whatsapp,
    notes: order.notes || "",
    amountFreight: order.valorFrete99 ?? 0,
  };

  if (!hasNinetyNineKey()) {
    const dispatchId = `sim_99_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    return {
      ok: true,
      simulated: true,
      dispatchId,
      status: "simulated_dispatched",
      message: `Frete 99 simulado (${dispatchId}) — defina NINETY_NINE_MASTER_API_KEY para despacho real.`,
      raw: payload,
    };
  }

  // Partner API shape is not public here; POST to configurable URL when set.
  const endpoint =
    process.env.NINETY_NINE_DISPATCH_URL?.trim() ||
    "https://openapi.99app.com/v1/deliveries";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ninetyNineMasterApiKey()}`,
        "X-Api-Key": ninetyNineMasterApiKey(),
      },
      body: JSON.stringify(payload),
    });
    let data: Record<string, unknown> = {};
    try {
      data = (await res.json()) as Record<string, unknown>;
    } catch {
      data = {};
    }
    const dispatchId = String(
      data.id || data.dispatchId || data.order_id || `99_${order.id.slice(0, 8)}`,
    );
    if (!res.ok) {
      console.warn("[99-dispatch] partner error", res.status, data);
      return {
        ok: false,
        simulated: false,
        dispatchId,
        status: "error",
        message: `Falha no despacho 99 (HTTP ${res.status})`,
        raw: data,
      };
    }
    return {
      ok: true,
      simulated: false,
      dispatchId,
      status: String(data.status || "dispatched"),
      message: "Despacho 99 enviado.",
      raw: data,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "dispatch_failed";
    console.warn("[99-dispatch] network error", message);
    const dispatchId = `sim_99_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    return {
      ok: true,
      simulated: true,
      dispatchId,
      status: "simulated_after_error",
      message: `Despacho 99 simulado após erro de rede: ${message}`,
      raw: payload,
    };
  }
}

export function buildLojistaPaidAlert(order: SiteOrder, dispatch: Dispatch99Result): string {
  const frete =
    typeof order.valorFrete99 === "number"
      ? order.valorFrete99.toFixed(2)
      : "0.00";
  const produtos =
    typeof order.valorProdutos === "number"
      ? order.valorProdutos.toFixed(2)
      : order.total.toFixed(2);
  return (
    `*💰 Pagamento confirmado — ${order.empresa}*\n` +
    `Pedido #${order.id.slice(0, 8).toUpperCase()}\n` +
    `Cliente: ${order.customerName || "—"}\n` +
    `Produtos: R$ ${produtos}\n` +
    `Frete 99: R$ ${frete}\n` +
    `Total: R$ ${order.total.toFixed(2)}\n` +
    `99: ${dispatch.status} · ${dispatch.dispatchId}\n` +
    (order.address ? `Entrega: ${order.address}\n` : "") +
    `\nProduza o pedido — o frete já foi acionado pela plataforma.`
  );
}

/** Best-effort server-side WhatsApp notify (Cloud API if token set; else wa link). */
export async function notifyLojistaWhatsApp(opts: {
  phone: string;
  message: string;
  tokenWhatsappApi?: string;
}): Promise<{ sent: boolean; mode: string; waUrl: string }> {
  const waUrl = waLink(opts.phone, opts.message);
  const token = String(opts.tokenWhatsappApi || "").trim();
  const phone = opts.phone.replace(/\D+/g, "");
  if (!token || !phone) {
    console.info("[whatsapp] alert ready (open link):", waUrl.slice(0, 80));
    return { sent: false, mode: "link_only", waUrl };
  }

  try {
    // Meta Cloud API style — phone_number_id may be embedded as token:phoneNumberId
    const [accessToken, phoneNumberId] = token.includes(":")
      ? token.split(":", 2)
      : [token, process.env.WHATSAPP_PHONE_NUMBER_ID || ""];
    if (!phoneNumberId) {
      console.info("[whatsapp] token set but phone number id missing — link only");
      return { sent: false, mode: "link_only", waUrl };
    }
    const to = phone.startsWith("55") ? phone : `55${phone}`;
    const res = await fetch(
      `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: opts.message },
        }),
      },
    );
    if (!res.ok) {
      const text = await res.text();
      console.warn("[whatsapp] send failed", res.status, text.slice(0, 200));
      return { sent: false, mode: "api_error", waUrl };
    }
    return { sent: true, mode: "cloud_api", waUrl };
  } catch (err) {
    console.warn("[whatsapp] send error", err);
    return { sent: false, mode: "api_error", waUrl };
  }
}

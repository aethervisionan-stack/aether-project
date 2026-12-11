"use client";

import { formatBRL } from "@/lib/saas/commerce";

export type ThermalReceiptItem = {
  nome: string;
  qty: number;
  unitPrice?: number;
  subtotal?: number;
  obs?: string;
  complementos?: { grupo: string; nome: string; qty: number; preco: number }[];
};

export type ThermalReceiptOrder = {
  id: string;
  customerName?: string;
  whatsapp?: string;
  address?: string;
  notes?: string;
  total: number;
  createdAt?: string;
  paidAt?: string;
  status?: string;
  fulfillment?: string;
  delivery_option?: string;
  external_source?: string;
  items?: ThermalReceiptItem[];
  subtotal?: number;
  deliveryFee?: number;
  paymentLabel?: string;
  changeFor?: number;
  kind?: "delivery" | "pickup" | "appointment";
};

export type ThermalReceiptStore = {
  name: string;
  phone?: string;
  whatsapp?: string;
};

function escapeHtml(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatDateTime(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function badgeLabel(order: ThermalReceiptOrder): string {
  if (order.kind === "appointment") return "AGENDAMENTO";
  if (order.fulfillment === "pickup" || order.kind === "pickup") {
    return "RETIRADA NO BALCÃO";
  }
  return "DELIVERY";
}

function paymentBlock(order: ThermalReceiptOrder): string {
  const paid =
    Boolean(order.paidAt) ||
    String(order.status || "").toLowerCase() === "paid" ||
    /pix|cart[aã]o|online/i.test(String(order.paymentLabel || ""));
  if (paid) {
    const how = String(order.paymentLabel || "PIX / CARTÃO").toUpperCase();
    return `[ PAGO ONLINE — ${escapeHtml(how)} ]`;
  }
  const troco =
    typeof order.changeFor === "number" && order.changeFor > 0
      ? ` (TROCO P/ ${formatBRL(order.changeFor)})`
      : "";
  return `[ COBRAR NA ENTREGA — PIX / CARTÃO / DINHEIRO${escapeHtml(troco)} ]`;
}

function itemsBlock(items: ThermalReceiptItem[] | undefined, notes?: string): string {
  const rows = (items || []).map((i) => {
    const qty = Math.max(1, Number(i.qty) || 1);
    const lineTotal =
      typeof i.subtotal === "number"
        ? i.subtotal
        : typeof i.unitPrice === "number"
          ? i.unitPrice * qty
          : undefined;
    const money = lineTotal != null ? `  ${formatBRL(lineTotal)}` : "";
    const extras = (i.complementos || [])
      .map((row) => {
        const q = row.qty > 1 ? `${row.qty}x ` : "";
        const price = row.preco > 0 ? ` +${formatBRL(row.preco * row.qty)}` : "";
        return `<div class="sub">${escapeHtml(row.grupo)}: ${escapeHtml(q + row.nome)}${escapeHtml(price)}</div>`;
      })
      .join("");
    const obs = i.obs?.trim()
      ? `<div class="sub">OBS: ${escapeHtml(i.obs.trim().toUpperCase())}</div>`
      : "";
    return `<div class="item"><strong>${qty}x ${escapeHtml(i.nome)}</strong>${money}${extras}${obs}</div>`;
  });
  if (!rows.length) {
    rows.push(`<div class="item"><strong>(itens não listados)</strong></div>`);
  }
  if (notes?.trim()) {
    rows.push(
      `<div class="obs-box">OBS: ${escapeHtml(notes.trim().toUpperCase())}</div>`,
    );
  }
  return rows.join('<div class="dash">--------------------------------</div>');
}

/** Build printable HTML for 80mm (and 58mm-friendly) thermal kitchen/courier slip. */
export function buildThermalReceiptHtml(
  store: ThermalReceiptStore,
  order: ThermalReceiptOrder,
): string {
  const phone = store.whatsapp || store.phone || "";
  const subtotal =
    typeof order.subtotal === "number"
      ? order.subtotal
      : Math.max(0, order.total - (order.deliveryFee || 0));
  const deliveryFee = order.deliveryFee || 0;
  const pedidoNum = String(order.id || "")
    .replace(/\W/g, "")
    .slice(0, 8)
    .toUpperCase();

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"/>
<title>Comanda #${escapeHtml(pedidoNum)}</title>
<style>
  @page { size: 80mm auto; margin: 2mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 80mm;
    max-width: 80mm;
    background: #fff;
    color: #000;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
    font-size: 12px;
    line-height: 1.35;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .wrap { padding: 2mm; width: 76mm; }
  h1 { font-size: 16px; margin: 0 0 2px; font-weight: 800; text-transform: uppercase; }
  .muted { font-size: 11px; }
  .badge {
    display: inline-block;
    margin-top: 6px;
    padding: 2px 6px;
    border: 2px solid #000;
    font-weight: 800;
    font-size: 11px;
    letter-spacing: 0.04em;
  }
  .pedido {
    margin: 8px 0 4px;
    font-size: 15px;
    font-weight: 800;
  }
  .dash {
    margin: 6px 0;
    letter-spacing: -0.5px;
    white-space: nowrap;
    overflow: hidden;
  }
  .item { margin: 4px 0; }
  .sub { margin-left: 8px; font-size: 11px; }
  .obs-box {
    margin-top: 4px;
    padding: 4px;
    border: 1.5px dashed #000;
    font-weight: 700;
    font-size: 11px;
  }
  .money { margin-top: 6px; }
  .total { font-size: 15px; font-weight: 800; margin-top: 4px; }
  .pay {
    margin-top: 8px;
    padding: 5px 4px;
    border: 2px solid #000;
    font-weight: 800;
    font-size: 11px;
    text-align: center;
  }
  .foot {
    margin-top: 10px;
    text-align: center;
    font-size: 10px;
  }
  .cut {
    margin-top: 8px;
    text-align: center;
    letter-spacing: 1px;
  }
  @media print {
    html, body { width: 80mm; }
    .no-print { display: none !important; }
  }
  @media (max-width: 58mm) {
    html, body, .wrap { width: 58mm; max-width: 58mm; }
  }
</style>
</head>
<body>
  <div class="wrap">
    <h1>${escapeHtml(store.name || "LOJA")}</h1>
    ${phone ? `<div class="muted">Tel/WhatsApp: ${escapeHtml(phone)}</div>` : ""}
    <div class="muted">${escapeHtml(formatDateTime(order.createdAt))}</div>
    <div class="pedido">PEDIDO #00${escapeHtml(pedidoNum)}</div>
    <span class="badge">${escapeHtml(badgeLabel(order))}</span>
    ${order.external_source ? `<div class="muted" style="margin-top:4px">Origem: ${escapeHtml(order.external_source)}</div>` : ""}

    <div class="dash">--------------------------------</div>
    <div><strong>Cliente:</strong> ${escapeHtml(order.customerName || "Cliente")}</div>
    ${order.whatsapp ? `<div><strong>WhatsApp:</strong> ${escapeHtml(order.whatsapp)}</div>` : ""}
    ${
      order.fulfillment !== "pickup" && order.kind !== "pickup" && order.address
        ? `<div style="margin-top:4px"><strong>ENTREGA:</strong><br/>${escapeHtml(order.address)}</div>`
        : ""
    }

    <div class="dash">--------------------------------</div>
    ${itemsBlock(order.items, order.notes)}

    <div class="dash">--------------------------------</div>
    <div class="money">
      <div>Subtotal: ${formatBRL(subtotal)}</div>
      ${deliveryFee > 0 ? `<div>Taxa de Entrega: ${formatBRL(deliveryFee)}</div>` : ""}
      <div class="total">TOTAL A COBRAR / PAGO: ${formatBRL(order.total)}</div>
    </div>
    <div class="pay">${paymentBlock(order)}</div>

    <div class="foot">Pedido via M Y N · Sem comissão</div>
    <div class="cut">- - - - corte - - - -</div>
  </div>
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 80);
    };
  </script>
</body>
</html>`;
}

/**
 * Opens a clean print window for thermal 80mm receipt and triggers window.print().
 * Returns false if the popup was blocked.
 */
export function printThermalReceipt(
  store: ThermalReceiptStore,
  order: ThermalReceiptOrder,
): boolean {
  const html = buildThermalReceiptHtml(store, order);
  const w = window.open(
    "",
    "_blank",
    "noopener,noreferrer,width=420,height=720",
  );
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

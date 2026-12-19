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
  displayNumber?: string;
  discount?: number;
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
  const label = String(order.paymentLabel || "").toUpperCase();
  if (label.includes("PIX")) return "PIX PAGO";
  if (label.includes("CART")) return "CARTÃO";
  if (typeof order.changeFor === "number" && order.changeFor > 0) {
    return `DINHEIRO - TROCO PARA ${formatBRL(order.changeFor)}`;
  }
  if (/dinheiro|entrega|on_delivery/i.test(label)) return "DINHEIRO";
  const paid =
    Boolean(order.paidAt) ||
    String(order.status || "").toLowerCase() === "paid";
  if (paid && /pix/i.test(label)) return "PIX PAGO";
  if (paid) return "PIX PAGO";
  return "DINHEIRO";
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

/** Build printable HTML for 58mm and 80mm thermal kitchen/courier slips. */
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
  const pedidoNum = String(order.displayNumber || order.id || "")
    .replace(/^#/, "")
    .replace(/\W/g, "")
    .slice(0, 8)
    .toUpperCase();
  const pedidoLabel = order.displayNumber
    ? order.displayNumber.startsWith("#")
      ? order.displayNumber
      : `#${order.displayNumber}`
    : `#${pedidoNum}`;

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
  .item { margin: 6px 0; font-size: 15px; font-weight: 800; }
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
  .paper {
    display: flex;
    gap: 6px;
    margin: 8px 2mm 0;
  }
  .paper button {
    flex: 1;
    min-height: 36px;
    font: inherit;
    font-weight: 800;
  }
  body.mm58, body.mm58 .wrap { width: 58mm; max-width: 58mm; }
  body.mm58 .wrap { width: 54mm; }
  @media print {
    .paper { display: none !important; }
    body.mm58 { width: 58mm; }
    @page { size: 80mm auto; margin: 2mm; }
  }
  body.mm58 {
    /* 58mm bobina */
  }
  @media print {
    body.mm58 { width: 58mm !important; }
  }
</style>
</head>
<body class="mm80">
  <div class="paper">
    <button type="button" onclick="setPaper('80')">80mm</button>
    <button type="button" onclick="setPaper('58')">58mm</button>
  </div>
  <div class="wrap">
    <h1>${escapeHtml(store.name || "LOJA")}</h1>
    ${phone ? `<div class="muted">Tel/WhatsApp: ${escapeHtml(phone)}</div>` : ""}
    <div class="muted">${escapeHtml(formatDateTime(order.createdAt))}</div>
    <div class="pedido">PEDIDO ${escapeHtml(pedidoLabel)}</div>
    <span class="badge">${escapeHtml(badgeLabel(order))}</span>
    ${order.external_source ? `<div class="muted" style="margin-top:4px">Origem: ${escapeHtml(order.external_source)}</div>` : ""}

    <div class="dash">--------------------------------</div>
    <div><strong>Cliente:</strong> ${escapeHtml(order.customerName || "Cliente")}</div>
    ${order.whatsapp ? `<div><strong>WhatsApp:</strong> ${escapeHtml(order.whatsapp)}</div>` : ""}
    ${
      order.fulfillment === "pickup" || order.kind === "pickup"
        ? `<div style="margin-top:4px"><strong>RETIRADA NO BALCÃO</strong></div>`
        : `<div style="margin-top:4px"><strong>ENTREGA:</strong><br/>${escapeHtml(order.address || "Endereço não informado")}</div>`
    }

    <div class="dash">--------------------------------</div>
    ${itemsBlock(order.items, order.notes)}

    <div class="dash">--------------------------------</div>
    <div class="money">
      <div>Subtotal: ${formatBRL(subtotal)}</div>
      ${order.discount && order.discount > 0 ? `<div>Cupom: -${formatBRL(order.discount)}</div>` : ""}
      <div>Taxa de Entrega: ${deliveryFee > 0 ? formatBRL(deliveryFee) : "R$ 0,00"}</div>
      <div class="total">TOTAL: ${formatBRL(order.total)}</div>
    </div>
    <div class="pay">${escapeHtml(paymentBlock(order))}</div>

    <div class="foot">Pedido via M Y N · Sem comissão</div>
    <div class="cut">- - - - corte - - - -</div>
  </div>
  <script>
    function setPaper(mm) {
      document.body.className = mm === "58" ? "mm58" : "mm80";
      window.print();
    }
    window.onload = function () {
      setTimeout(function () { setPaper("80"); }, 80);
    };
  </script>
</body>
</html>`;
}

export type ThermalPaperMm = 58 | 80;

export type ComandaParaImprimir = {
  store: ThermalReceiptStore;
  order: ThermalReceiptOrder;
};

function pedidoLabelOf(order: ThermalReceiptOrder): string {
  if (order.displayNumber) {
    return order.displayNumber.startsWith("#")
      ? order.displayNumber
      : `#${order.displayNumber}`;
  }
  const pedidoNum = String(order.id || "")
    .replace(/\W/g, "")
    .slice(0, 8)
    .toUpperCase();
  return `#${pedidoNum}`;
}

/** Comanda montada na própria página, para o print não depender de pop-up. */
export function ThermalReceiptSlip({
  comanda,
  paperMm,
}: {
  comanda: ComandaParaImprimir;
  paperMm: ThermalPaperMm;
}) {
  const { store, order } = comanda;
  const width = paperMm === 58 ? "58mm" : "80mm";
  const inner = paperMm === 58 ? "54mm" : "76mm";
  const subtotal =
    typeof order.subtotal === "number"
      ? order.subtotal
      : Math.max(0, order.total - (order.deliveryFee || 0));
  const deliveryFee = order.deliveryFee || 0;
  const phone = store.whatsapp || store.phone || "";
  const pickup = order.fulfillment === "pickup" || order.kind === "pickup";

  return (
    <>
      <style>{`
        @media screen {
          #myn-comanda-print {
            position: fixed;
            left: -10000px;
            top: 0;
            width: ${width};
          }
        }
        @media print {
          @page { size: ${width} auto; margin: 2mm; }
          html, body { background: #fff !important; }
          body * { visibility: hidden !important; }
          #myn-comanda-print, #myn-comanda-print * { visibility: visible !important; }
          #myn-comanda-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${width} !important;
            max-width: ${width} !important;
            background: #fff !important;
            color: #000 !important;
          }
        }
      `}</style>
      <div
        id="myn-comanda-print"
        style={{
          width,
          maxWidth: width,
          padding: "2mm",
          background: "#fff",
          color: "#000",
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
          fontSize: 12,
          lineHeight: 1.35,
        }}
      >
        <div style={{ width: inner }}>
          <h1 style={{ fontSize: 16, margin: "0 0 2px", fontWeight: 800, textTransform: "uppercase" }}>
            {store.name || "LOJA"}
          </h1>
          {phone ? <div>Tel/WhatsApp: {phone}</div> : null}
          <div>{formatDateTime(order.createdAt)}</div>
          <div style={{ margin: "8px 0 4px", fontSize: 15, fontWeight: 800 }}>
            PEDIDO {pedidoLabelOf(order)}
          </div>
          <div style={{ display: "inline-block", marginTop: 6, padding: "2px 6px", border: "2px solid #000", fontWeight: 800 }}>
            {badgeLabel(order)}
          </div>
          <div style={{ margin: "6px 0" }}>--------------------------------</div>
          <div>
            <strong>Cliente:</strong> {order.customerName || "Cliente"}
          </div>
          {order.whatsapp ? (
            <div>
              <strong>WhatsApp:</strong> {order.whatsapp}
            </div>
          ) : null}
          <div style={{ marginTop: 4 }}>
            {pickup ? (
              <strong>RETIRADA NO BALCÃO</strong>
            ) : (
              <>
                <strong>ENTREGA:</strong>
                <br />
                {order.address || "Endereço não informado"}
              </>
            )}
          </div>
          <div style={{ margin: "6px 0" }}>--------------------------------</div>
          {(order.items || []).length ? (
            (order.items || []).map((item, index) => (
              <div key={`${item.nome}-${index}`} style={{ margin: "6px 0", fontSize: 15, fontWeight: 800 }}>
                {Math.max(1, Number(item.qty) || 1)}x {item.nome}
                {(item.complementos || []).map((row, rowIndex) => (
                  <div key={rowIndex} style={{ marginLeft: 8, fontSize: 11, fontWeight: 500 }}>
                    {row.grupo}: {row.qty > 1 ? `${row.qty}x ` : ""}
                    {row.nome}
                  </div>
                ))}
                {item.obs ? (
                  <div style={{ marginLeft: 8, fontSize: 11 }}>OBS: {item.obs}</div>
                ) : null}
              </div>
            ))
          ) : (
            <div style={{ fontWeight: 800 }}>(itens não listados)</div>
          )}
          {order.notes ? (
            <div style={{ marginTop: 4, padding: 4, border: "1.5px dashed #000", fontWeight: 700 }}>
              OBS: {order.notes}
            </div>
          ) : null}
          <div style={{ margin: "6px 0" }}>--------------------------------</div>
          <div>Subtotal: {formatBRL(subtotal)}</div>
          {order.discount && order.discount > 0 ? (
            <div>Cupom: -{formatBRL(order.discount)}</div>
          ) : null}
          <div>Taxa de Entrega: {deliveryFee > 0 ? formatBRL(deliveryFee) : "R$ 0,00"}</div>
          <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>
            TOTAL: {formatBRL(order.total)}
          </div>
          <div
            style={{
              marginTop: 8,
              padding: "5px 4px",
              border: "2px solid #000",
              fontWeight: 800,
              textAlign: "center",
            }}
          >
            {paymentBlock(order)}
          </div>
          <div style={{ marginTop: 10, textAlign: "center", fontSize: 10 }}>
            Pedido via M Y N · Sem comissão
          </div>
          <div style={{ marginTop: 8, textAlign: "center" }}>- - - - corte - - - -</div>
        </div>
      </div>
    </>
  );
}

/**
 * Imprime a comanda já renderizada na página.
 * O chamador deve montar o cupom antes desta função e só então esperar a rede.
 */
export function imprimirComandaMontada(): void {
  window.requestAnimationFrame(() => {
    window.setTimeout(() => {
      window.print();
    }, 100);
  });
}

/**
 * Mantido para chamadas antigas. Prefira montar ThermalReceiptSlip e imprimirComandaMontada.
 */
export function printThermalReceipt(
  store: ThermalReceiptStore,
  order: ThermalReceiptOrder,
): boolean {
  const html = buildThermalReceiptHtml(store, order);
  const w = window.open("", "_blank", "width=420,height=720");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}

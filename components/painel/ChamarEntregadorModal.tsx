"use client";

import { useEffect, useMemo, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";

export type EntregaDespacho = {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  total: number;
  /** Quando o Pix já quitou o pedido, o motoboy não cobra na porta. */
  pagoNoPix: boolean;
};

function digits(value: string): string {
  return value.replace(/\D+/g, "");
}

function waDigits(phone: string): string {
  const raw = digits(phone);
  if (!raw) return "";
  if (raw.startsWith("55") && raw.length >= 12) return raw;
  return `55${raw}`;
}

function formatPhone(phone: string): string {
  const raw = digits(phone);
  const n = raw.startsWith("55") && raw.length > 11 ? raw.slice(2) : raw;
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return phone.trim() || "não informado";
}

function mapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.trim())}`;
}

function deliveryText(order: EntregaDespacho): string {
  const address = order.address.trim() || "Endereço não informado no pedido";
  const charge = order.pagoNoPix
    ? "Pagamento: já pago no Pix — não cobrar na entrega"
    : `Valor a cobrar: ${formatBRL(order.total)}`;
  return [
    `Cliente: ${order.customerName.trim() || "Cliente"}`,
    `WhatsApp: ${formatPhone(order.phone)}`,
    `Endereço: ${address}`,
    charge,
  ].join("\n");
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const input = document.createElement("textarea");
      input.value = value;
      document.body.appendChild(input);
      input.select();
      const ok = document.execCommand("copy");
      input.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

const SHORTCUTS: { label: string; href: string; hint?: string }[] = [
  {
    label: "🛵 iFood Entrega Fácil (Envios)",
    href: "https://portal.ifood.com.br/",
    hint: "Cole o endereço em 'Entrega Fácil' no seu Gestor iFood — você paga só a corrida, sem comissão no pedido.",
  },
  {
    label: "🚗 Uber Flash / Uber Direct",
    href: "https://m.uber.com/",
  },
  {
    label: "⚡ 99 Entrega",
    href: "https://99app.com/",
  },
];

export function ChamarEntregadorModal({
  order,
  siteId,
  onClose,
}: {
  order: EntregaDespacho | null;
  siteId: string;
  onClose: () => void;
}) {
  const storageKey = `myn-motoboy-whatsapp:${siteId}`;
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [rider, setRider] = useState("");

  const text = useMemo(() => (order ? deliveryText(order) : ""), [order]);
  const address = order?.address.trim() || "";

  useEffect(() => {
    if (!order) return;
    setCopied(false);
    setCopyError(null);
    try {
      setRider(window.localStorage.getItem(storageKey) || "");
    } catch {
      setRider("");
    }
  }, [order, storageKey]);

  useEffect(() => {
    if (!order) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [order, onClose]);

  if (!order) return null;

  function rememberRider(value: string) {
    setRider(value);
    try {
      window.localStorage.setItem(storageKey, value);
    } catch {
      /* o número continua só nesta tela */
    }
  }

  async function copyDelivery() {
    const ok = await copyText(text);
    setCopied(ok);
    setCopyError(ok ? null : "Não foi possível copiar. Selecione o texto e copie manualmente.");
    if (ok) window.setTimeout(() => setCopied(false), 2200);
  }

  async function openShortcut(href: string) {
    await copyDelivery();
    window.open(href, "_blank", "noopener,noreferrer");
  }

  function sendToRider() {
    const phone = waDigits(rider);
    if (!phone) return;
    const route = address ? mapsUrl(address) : "";
    const message = route
      ? `${text}\n\nRota no mapa: ${route}`
      : text;
    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-zinc-950/50 p-3 sm:items-center"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="chamar-entregador-titulo"
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-zinc-500 uppercase">
              Despacho
            </p>
            <h2 id="chamar-entregador-titulo" className="mt-1 text-[1.15rem] font-semibold text-zinc-950">
              🛵 Chamar entregador
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center rounded-full px-3 text-[13px] font-semibold text-zinc-700 hover:bg-zinc-100"
          >
            Fechar
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-[12px] font-semibold text-zinc-500">Cliente</p>
          <p className="text-[15px] font-semibold text-zinc-950">
            {order.customerName.trim() || "Cliente"}
          </p>
          <p className="mt-3 text-[12px] font-semibold text-zinc-500">Telefone / WhatsApp</p>
          <p className="text-[14px] font-semibold tabular-nums text-zinc-950">
            {formatPhone(order.phone)}
          </p>
          <p className="mt-3 text-[12px] font-semibold text-zinc-500">Endereço de entrega</p>
          <p className="text-[14px] font-semibold leading-relaxed text-zinc-950">
            {address || "Endereço não informado no pedido"}
          </p>
          <p className="mt-3 text-[12px] font-semibold text-zinc-500">
            {order.pagoNoPix ? "Pagamento" : "Valor a cobrar"}
          </p>
          <p className="text-[15px] font-semibold text-zinc-950">
            {order.pagoNoPix
              ? "Já pago no Pix — não cobrar na entrega"
              : formatBRL(order.total)}
          </p>
          <button
            type="button"
            onClick={() => void copyDelivery()}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white sm:w-auto"
          >
            {copied ? "✅ Endereço copiado!" : "📋 Copiar Dados da Entrega"}
          </button>
          {copyError ? (
            <p className="mt-2 text-[12px] font-semibold text-red-800">{copyError}</p>
          ) : null}
        </div>

        <div className="mt-4 space-y-2">
          {SHORTCUTS.map((item) => (
            <div key={item.href}>
              <button
                type="button"
                onClick={() => void openShortcut(item.href)}
                className="inline-flex h-11 w-full items-center justify-center rounded-2xl border border-zinc-300 bg-white px-3 text-[13px] font-semibold text-zinc-950 hover:border-zinc-950"
              >
                {item.label}
              </button>
              {item.hint ? (
                <p className="mt-1.5 text-[12px] font-semibold leading-relaxed text-zinc-600">
                  {item.hint}
                </p>
              ) : null}
            </div>
          ))}
        </div>

        <div className="mt-5 rounded-2xl border border-zinc-200 p-4">
          <p className="text-[13px] font-semibold text-zinc-950">Motoboy próprio</p>
          <label className="mt-2 block text-[12px] font-semibold text-zinc-600" htmlFor="motoboy-whatsapp">
            WhatsApp do motoboy fixo
          </label>
          <input
            id="motoboy-whatsapp"
            value={rider}
            onChange={(event) => rememberRider(event.target.value.slice(0, 20))}
            inputMode="tel"
            placeholder="(14) 99999-0000"
            className="mt-1 h-11 w-full rounded-2xl border border-zinc-300 px-3 text-base font-medium text-zinc-950 outline-none focus:border-zinc-950"
          />
          <button
            type="button"
            onClick={sendToRider}
            disabled={waDigits(rider).length < 12}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-emerald-600 px-4 text-[13px] font-semibold text-white disabled:opacity-40 sm:w-auto"
          >
            📲 Enviar Rota para Meu Motoboy
          </button>
        </div>
      </div>
    </div>
  );
}

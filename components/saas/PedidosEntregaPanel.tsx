"use client";

import {
  Bell,
  BellOff,
  Loader2,
  Package,
  Printer,
  MessageCircle,
  Plus,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";
import { waLink } from "@/components/saas/layouts/shared";

type BoardLane =
  | "novos"
  | "preparo"
  | "entrega"
  | "concluidos";

type OrderRow = {
  id: string;
  status: string;
  fulfillment: string;
  delivery_option?: string;
  fulfillment_status?: string;
  customerName: string;
  whatsapp?: string;
  address: string;
  notes?: string;
  total: number;
  createdAt: string;
  paidAt?: string;
  uberDirectId?: string;
  uberDirectStatus?: string;
  uberTrackingUrl?: string;
  items?: { nome: string; qty: number; subtotal: number }[];
  empresa?: string;
  external_source?: string;
};

type Props = {
  siteId: string;
  storeName?: string;
  onStatsChange?: (stats: {
    vendasHoje: number;
    faturamentoMes: number;
  }) => void;
};

const LANES: { id: BoardLane; label: string }[] = [
  { id: "novos", label: "Novos" },
  { id: "preparo", label: "Em Preparo" },
  { id: "entrega", label: "Em Entrega / Retirada" },
  { id: "concluidos", label: "Concluídos" },
];

function laneForOrder(o: OrderRow): BoardLane {
  const fs = String(o.fulfillment_status || "").toLowerCase();
  if (
    fs === "delivered" ||
    fs === "concluido" ||
    fs === "concluidos" ||
    fs === "done" ||
    o.status === "failed"
  ) {
    return "concluidos";
  }
  if (
    fs === "out_for_delivery" ||
    fs === "uber_dispatched" ||
    fs === "em_entrega" ||
    fs === "retirada"
  ) {
    return "entrega";
  }
  if (fs === "preparing" || fs === "em_preparo" || fs === "preparo") {
    return "preparo";
  }
  return "novos";
}

function nextLane(lane: BoardLane): BoardLane | null {
  if (lane === "novos") return "preparo";
  if (lane === "preparo") return "entrega";
  if (lane === "entrega") return "concluidos";
  return null;
}

function statusForLane(lane: BoardLane): string {
  if (lane === "preparo") return "preparing";
  if (lane === "entrega") return "out_for_delivery";
  if (lane === "concluidos") return "delivered";
  return "new";
}

function statusWaMessage(
  store: string,
  order: OrderRow,
  lane: BoardLane,
): string {
  const code = `#${order.id.slice(0, 8).toUpperCase()}`;
  const name = order.customerName || "cliente";
  if (lane === "preparo") {
    return `Oi ${name}! Seu pedido ${code} da *${store}* entrou em preparo 🔥 Já já fica pronto.`;
  }
  if (lane === "entrega") {
    return order.fulfillment === "pickup"
      ? `Oi ${name}! Seu pedido ${code} da *${store}* está pronto para retirada no balcão ✅`
      : `Oi ${name}! Seu pedido ${code} da *${store}* saiu para entrega 🛵`;
  }
  if (lane === "concluidos") {
    return `Oi ${name}! Pedido ${code} da *${store}* concluído. Obrigado! 😊 Se precisar de algo, é só chamar.`;
  }
  return `Oi ${name}! Recebemos seu pedido ${code} na *${store}*. Em breve atualizamos você.`;
}

function playNewOrderBeep() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    window.setTimeout(() => {
      osc.stop();
      void ctx.close();
    }, 220);
  } catch {
    /* ignore */
  }
}

export function PedidosEntregaPanel({
  siteId,
  storeName = "sua loja",
  onStatsChange,
}: Props) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lane, setLane] = useState<BoardLane>("novos");
  const [soundOn, setSoundOn] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [extOpen, setExtOpen] = useState(false);
  const [extSaving, setExtSaving] = useState(false);
  const [extNome, setExtNome] = useState("");
  const [extWhats, setExtWhats] = useState("");
  const [extTotal, setExtTotal] = useState("");
  const [extItens, setExtItens] = useState("");
  const [extSource, setExtSource] = useState<"ifood" | "99">("ifood");
  const knownIdsRef = useRef<Set<string> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/lojista/pedidos?siteId=${encodeURIComponent(siteId)}`,
      );
      const data = (await res.json()) as {
        ok?: boolean;
        orders?: OrderRow[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível carregar pedidos.");
      }
      const next = data.orders || [];
      const prev = knownIdsRef.current;
      if (prev) {
        const fresh = next.filter((o) => !prev.has(o.id));
        if (fresh.length > 0 && soundOn) playNewOrderBeep();
      }
      knownIdsRef.current = new Set(next.map((o) => o.id));
      setOrders(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar");
    } finally {
      setLoading(false);
    }
  }, [siteId, soundOn]);

  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(), 20000);
    return () => window.clearInterval(t);
  }, [load]);

  useEffect(() => {
    const now = new Date();
    const startDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime();
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    let vendasHoje = 0;
    let faturamentoMes = 0;
    for (const o of orders) {
      const t = new Date(o.createdAt).getTime();
      if (!Number.isFinite(t)) continue;
      const paid = o.status === "paid" || Boolean(o.paidAt) || Boolean(o.external_source);
      if (t >= startDay) vendasHoje += 1;
      if (t >= startMonth && paid) faturamentoMes += Number(o.total) || 0;
    }
    onStatsChange?.({ vendasHoje, faturamentoMes });
  }, [orders, onStatsChange]);

  const filtered = useMemo(
    () => orders.filter((o) => laneForOrder(o) === lane),
    [orders, lane],
  );

  const counts = useMemo(() => {
    const c: Record<BoardLane, number> = {
      novos: 0,
      preparo: 0,
      entrega: 0,
      concluidos: 0,
    };
    for (const o of orders) c[laneForOrder(o)] += 1;
    return c;
  }, [orders]);

  async function advanceOrder(order: OrderRow) {
    const current = laneForOrder(order);
    const next = nextLane(current);
    if (!next) return;
    setBusyId(order.id);
    setError(null);
    try {
      const res = await fetch("/api/lojista/pedidos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          orderId: order.id,
          fulfillment_status: statusForLane(next),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Falha ao atualizar status.");
      }
      await load();
      const href = waLink(
        order.whatsapp || "",
        statusWaMessage(storeName, order, next),
      );
      if (href && href !== "#") {
        window.open(href, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar");
    } finally {
      setBusyId(null);
    }
  }

  function printComanda(order: OrderRow) {
    const items = (order.items || [])
      .map((i) => `${i.qty}x ${i.nome}`)
      .join("\n");
    const html = `<!doctype html><html><head><title>Comanda ${order.id.slice(0, 8)}</title>
<style>
@page { size: 80mm auto; margin: 4mm; }
body { font-family: ui-monospace, monospace; font-size: 12px; width: 72mm; color: #111; }
h1 { font-size: 14px; margin: 0 0 6px; }
.line { border-top: 1px dashed #999; margin: 8px 0; }
pre { white-space: pre-wrap; margin: 0; }
</style></head><body>
<h1>${order.empresa || storeName}</h1>
<div>Pedido #${order.id.slice(0, 8).toUpperCase()}</div>
<div>${order.customerName || "Cliente"} · ${order.whatsapp || ""}</div>
<div>${order.fulfillment === "pickup" ? "RETIRADA" : "ENTREGA"}${order.external_source ? ` · ${order.external_source}` : ""}</div>
<div class="line"></div>
<pre>${items || "(itens não listados)"}</pre>
<div class="line"></div>
<div><strong>Total: ${formatBRL(order.total)}</strong></div>
${order.address ? `<div>${order.address}</div>` : ""}
${order.notes ? `<div>Obs: ${order.notes}</div>` : ""}
<script>window.onload=()=>{window.print();}</script>
</body></html>`;
    const w = window.open("", "_blank", "noopener,noreferrer,width=420,height=640");
    if (!w) return;
    w.document.write(html);
    w.document.close();
  }

  async function createExternalOrder() {
    const total = Number(String(extTotal).replace(",", "."));
    if (!extNome.trim() || !Number.isFinite(total) || total <= 0) {
      setError("Informe cliente e valor do pedido externo.");
      return;
    }
    setExtSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/lojista/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          customerName: extNome.trim(),
          whatsapp: extWhats.trim(),
          total,
          notes: extItens.trim(),
          external_source: extSource === "99" ? "99Food" : "iFood",
          fulfillment: "delivery",
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Falha ao lançar pedido externo.");
      }
      setExtNome("");
      setExtWhats("");
      setExtTotal("");
      setExtItens("");
      setExtOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao lançar");
    } finally {
      setExtSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_2px_20px_rgba(0,0,0,0.03)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-700">
            Central de Pedidos & Despacho
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-[1.15rem] font-semibold tracking-tight text-zinc-900">
            <Package className="size-5" strokeWidth={1.5} aria-hidden />
            Pedidos ao vivo
          </h2>
          <p className="mt-1 max-w-xl text-[13px] font-medium text-zinc-700">
            Novos → Preparo → Entrega/Retirada → Concluídos. Status abre WhatsApp
            do cliente com mensagem pronta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold ${
              soundOn
                ? "border-zinc-900 bg-zinc-950 text-white"
                : "border-zinc-200 bg-white text-zinc-800"
            }`}
          >
            {soundOn ? (
              <Bell className="size-3.5" strokeWidth={1.75} aria-hidden />
            ) : (
              <BellOff className="size-3.5" strokeWidth={1.75} aria-hidden />
            )}
            {soundOn ? "🔔 Alerta Sonoro" : "Alerta off"}
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-full border border-zinc-200 px-3 py-2 text-[12px] font-semibold text-zinc-800"
          >
            Atualizar
          </button>
          <button
            type="button"
            onClick={() => setExtOpen((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-zinc-950 px-3 text-[12px] font-semibold text-white"
          >
            <Plus className="size-3.5" strokeWidth={1.75} aria-hidden />
            Lançar Pedido Externo
          </button>
        </div>
      </div>

      {extOpen ? (
        <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4">
          <p className="text-[13px] font-semibold text-zinc-900">
            Lançar Pedido Externo (iFood / 99)
          </p>
          <p className="mt-1 text-[12px] text-zinc-700">
            Registre pedidos dos apps para acompanhar no mesmo quadro operacional.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="text-[12px] font-semibold text-zinc-800">
              Origem
              <select
                value={extSource}
                onChange={(e) =>
                  setExtSource(e.target.value === "99" ? "99" : "ifood")
                }
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px]"
              >
                <option value="ifood">iFood</option>
                <option value="99">99Food</option>
              </select>
            </label>
            <label className="text-[12px] font-semibold text-zinc-800">
              Cliente *
              <input
                value={extNome}
                onChange={(e) => setExtNome(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px]"
                placeholder="Nome"
              />
            </label>
            <label className="text-[12px] font-semibold text-zinc-800">
              WhatsApp
              <input
                value={extWhats}
                onChange={(e) => setExtWhats(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px]"
                placeholder="11999999999"
                inputMode="tel"
              />
            </label>
            <label className="text-[12px] font-semibold text-zinc-800">
              Total (R$) *
              <input
                value={extTotal}
                onChange={(e) => setExtTotal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px]"
                placeholder="49,90"
                inputMode="decimal"
              />
            </label>
            <label className="text-[12px] font-semibold text-zinc-800 sm:col-span-2">
              Itens / obs.
              <textarea
                value={extItens}
                onChange={(e) => setExtItens(e.target.value)}
                className="mt-1 min-h-[72px] w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px]"
                placeholder="2x Burger, 1x Coca…"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={extSaving}
            onClick={() => void createExternalOrder()}
            className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white disabled:opacity-60"
          >
            {extSaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : null}
            Salvar no quadro
          </button>
        </div>
      ) : null}

      <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
        {LANES.map((l) => {
          const active = lane === l.id;
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => setLane(l.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold transition ${
                active
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400"
              }`}
            >
              {l.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-700"
                }`}
              >
                {counts[l.id]}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <p className="mt-4 inline-flex items-center gap-2 text-[13px] text-zinc-700">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Carregando…
        </p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-[13px] font-medium text-zinc-700">
          Nenhum pedido nesta etapa. Novos checkouts e lançamentos externos
          aparecem em Novos.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-zinc-100">
          {filtered.map((o) => {
            const next = nextLane(laneForOrder(o));
            return (
              <li
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-zinc-900">
                    #{o.id.slice(0, 8).toUpperCase()} ·{" "}
                    {o.customerName || "Cliente"}
                    {o.external_source ? (
                      <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        {o.external_source}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[12px] font-medium text-zinc-700">
                    {o.fulfillment === "pickup" ? "Retirada" : "Entrega"}
                    {o.delivery_option === "own" ? " · Motoboy" : ""} ·{" "}
                    {formatBRL(o.total)} · {o.status}
                  </p>
                  {o.address ? (
                    <p className="mt-0.5 truncate text-[11px] text-zinc-600">
                      {o.address}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => printComanda(o)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-[11px] font-semibold text-zinc-900"
                  >
                    <Printer className="size-3.5" strokeWidth={1.75} aria-hidden />
                    🖨️ Imprimir Comanda (80mm)
                  </button>
                  {o.whatsapp ? (
                    <a
                      href={
                        waLink(
                          o.whatsapp,
                          statusWaMessage(storeName, o, laneForOrder(o)),
                        ) || "#"
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-[11px] font-semibold text-zinc-900"
                    >
                      <MessageCircle
                        className="size-3.5"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                      WhatsApp
                    </a>
                  ) : null}
                  {next ? (
                    <button
                      type="button"
                      disabled={busyId === o.id}
                      onClick={() => void advanceOrder(o)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-3 text-[11px] font-semibold text-white disabled:opacity-60"
                    >
                      {busyId === o.id ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden />
                      ) : null}
                      {next === "preparo"
                        ? "→ Em Preparo + WA"
                        : next === "entrega"
                          ? "→ Entrega/Retirada + WA"
                          : "→ Concluir + WA"}
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {error ? (
        <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-800">
          {error}
        </p>
      ) : null}
    </section>
  );
}

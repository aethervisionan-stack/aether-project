"use client";

import { Loader2, Package } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { formatBRL } from "@/lib/saas/commerce";

type OrderRow = {
  id: string;
  status: string;
  fulfillment: string;
  delivery_option?: string;
  fulfillment_status?: string;
  customerName: string;
  address: string;
  total: number;
  createdAt: string;
  paidAt?: string;
  uberDirectId?: string;
  uberDirectStatus?: string;
  uberTrackingUrl?: string;
};

type Props = {
  siteId: string;
};

export function PedidosEntregaPanel({ siteId }: Props) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      setOrders(data.orders || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar");
    } finally {
      setLoading(false);
    }
  }, [siteId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_20px_rgba(0,0,0,0.03)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400">
            Central de Pedidos · Despacho
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-[1.15rem] font-semibold tracking-tight text-zinc-900">
            <Package className="size-5" strokeWidth={1.5} aria-hidden />
            Central de Pedidos / Agendamentos
          </h2>
          <p className="mt-1 max-w-xl text-[13px] text-zinc-500">
            Acompanhe pedidos com entrega própria, retirada na loja e status de
            despacho.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl border border-zinc-200 px-3 py-2 text-[12px] font-medium text-zinc-700"
        >
          Atualizar
        </button>
      </div>

      {loading ? (
        <p className="mt-4 inline-flex items-center gap-2 text-[13px] text-zinc-500">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Carregando…
        </p>
      ) : orders.length === 0 ? (
        <p className="mt-4 text-[13px] text-zinc-500">
          Nenhum pedido nesta sessão ainda. Novos checkouts aparecem aqui.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-zinc-100">
          {orders.slice(0, 12).map((o) => (
            <li
              key={o.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-zinc-900">
                  #{o.id.slice(0, 8).toUpperCase()} ·{" "}
                  {o.customerName || "Cliente"}
                </p>
                <p className="mt-0.5 text-[12px] text-zinc-500">
                  {o.fulfillment === "pickup" ? "Retirada" : "Entrega"}
                  {o.delivery_option === "own" ? " · Motoboy" : ""} ·{" "}
                  {formatBRL(o.total)} · {o.status}
                  {o.fulfillment_status ? ` · ${o.fulfillment_status}` : ""}
                </p>
                {o.address ? (
                  <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                    {o.address}
                  </p>
                ) : null}
                {o.uberTrackingUrl ? (
                  <a
                    href={o.uberTrackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-[11px] font-medium text-emerald-700 underline"
                  >
                    Acompanhar entrega
                  </a>
                ) : null}
              </div>
            </li>
          ))}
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

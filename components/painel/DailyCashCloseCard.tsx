"use client";

import { ChartColumn } from "lucide-react";
import { useMemo, useState } from "react";
import { Icon3D } from "@/components/ui/Icon3D";
import { formatBRL } from "@/lib/saas/commerce";
import {
  operationalDayKey,
} from "@/lib/metrics-date-bounds";

export type CashCloseOrder = {
  total: number;
  createdAt: string;
  paidAt?: string;
  payMethod?: string;
  fulfillment?: string;
  valorFrete?: number;
  pagamento_confirmado?: boolean;
  status?: string;
  id?: string;
  isDemo?: boolean;
  external_source?: string;
};

function orderDay(order: CashCloseOrder, rolloverHour: number): string {
  const iso = order.paidAt || order.createdAt;
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return operationalDayKey(date, rolloverHour);
}

export function DailyCashCloseCard({
  orders,
  rolloverHour,
  storeName,
}: {
  orders: CashCloseOrder[];
  rolloverHour: number;
  storeName: string;
}) {
  const [copied, setCopied] = useState(false);
  const today = operationalDayKey(new Date(), rolloverHour);

  const summary = useMemo(() => {
    const todayOrders = orders.filter((order) => {
      if (
        order.isDemo === true ||
        order.id === "DEMO-01" ||
        order.external_source === "DEMO"
      ) {
        return false;
      }
      const paid =
        order.pagamento_confirmado === true ||
        order.status === "paid" ||
        Boolean(order.paidAt);
      if (!paid && order.status === "pending") return false;
      return orderDay(order, rolloverHour) === today;
    });
    const faturamento = todayOrders.reduce(
      (sum, order) => sum + (Number(order.total) || 0),
      0,
    );
    const pix = todayOrders
      .filter((order) => String(order.payMethod || "").toLowerCase() === "pix")
      .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
    const entregas = todayOrders
      .filter((order) => order.fulfillment !== "pickup")
      .reduce((sum, order) => sum + (Number(order.valorFrete) || 0), 0);
    const ticket = todayOrders.length ? faturamento / todayOrders.length : 0;
    const economia = Number((faturamento * 0.27).toFixed(2));
    return { count: todayOrders.length, faturamento, pix, entregas, ticket, economia };
  }, [orders, rolloverHour, today]);

  const text = [
    `Fechamento do dia — ${storeName}`,
    `Pedidos: ${summary.count}`,
    `Faturamento Hoje: ${formatBRL(summary.faturamento)}`,
    `Total no Pix (0% taxa): ${formatBRL(summary.pix)}`,
    `Total em Entregas: ${formatBRL(summary.entregas)}`,
    `Ticket Médio: ${formatBRL(summary.ticket)}`,
    `Você economizou ${formatBRL(summary.economia)} em taxas de aplicativo hoje!`,
  ].join("\n");

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="rounded-3xl border border-zinc-200 bg-white p-5 sm:p-6">
      <h2 className="inline-flex items-center gap-2 text-[1.05rem] font-semibold text-zinc-950">
        <Icon3D icon={ChartColumn} variant="emerald" />
        Fechamento do Dia & Economia Real
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-[12px] font-semibold text-zinc-600">Faturamento Hoje</p>
          <p className="mt-1 text-[1.35rem] font-semibold tabular-nums text-zinc-950">
            {formatBRL(summary.faturamento)}
          </p>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-[12px] font-semibold text-zinc-600">Total no Pix (0% taxa)</p>
          <p className="mt-1 text-[1.35rem] font-semibold tabular-nums text-zinc-950">
            {formatBRL(summary.pix)}
          </p>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-[12px] font-semibold text-zinc-600">Total em Entregas</p>
          <p className="mt-1 text-[1.35rem] font-semibold tabular-nums text-zinc-950">
            {formatBRL(summary.entregas)}
          </p>
        </article>
        <article className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-[12px] font-semibold text-zinc-600">Ticket Médio</p>
          <p className="mt-1 text-[1.35rem] font-semibold tabular-nums text-zinc-950">
            {formatBRL(summary.ticket)}
          </p>
        </article>
      </div>
      <p className="mt-4 rounded-2xl bg-emerald-600 px-4 py-3 text-[14px] font-semibold text-white">
        Você economizou R$ {summary.economia.toFixed(2).replace(".", ",")} em taxas de aplicativo hoje!
      </p>
      <button
        type="button"
        onClick={() => void copySummary()}
        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white"
      >
        {copied ? "Resumo copiado" : "Copiar Resumo do Caixa"}
      </button>
    </section>
  );
}

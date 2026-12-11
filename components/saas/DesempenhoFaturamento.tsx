"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildStorePerformance,
  moneyBR,
  type OpenSession,
  type PerformanceAppointment,
  type PerformanceOrder,
  type PeriodId,
} from "@/lib/saas/store-performance";
import { msUntilNextRollover } from "@/lib/metrics-date-bounds";
import { RolloverHourField } from "@/components/saas/RolloverHourField";

const CHOICES: { id: PeriodId; label: string; hoursSuffix: string }[] = [
  { id: "hoje", label: "Hoje", hoursSuffix: "hoje" },
  { id: "7d", label: "7 Dias", hoursSuffix: "na semana" },
  { id: "30d", label: "30 Dias (Mês)", hoursSuffix: "em 30 dias" },
  { id: "ano", label: "Este Ano", hoursSuffix: "no ano" },
];

type Props = {
  siteId: string;
  sessions: OpenSession[];
  appointments: PerformanceAppointment[];
  rolloverHour: number;
  rolloverSaving?: boolean;
  onRolloverHourChange: (hour: number) => void;
};

export function DesempenhoFaturamento({
  siteId,
  sessions,
  appointments,
  rolloverHour,
  rolloverSaving = false,
  onRolloverHourChange,
}: Props) {
  const [period, setPeriod] = useState<PeriodId>("hoje");
  const [orders, setOrders] = useState<PerformanceOrder[]>([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/lojista/pedidos?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as { orders?: PerformanceOrder[] };
        if (!cancelled && res.ok) setOrders(Array.isArray(data.orders) ? data.orders : []);
      } catch {
        if (!cancelled) setOrders([]);
      }
    })();
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    let rolloverTimer = 0;
    const armRollover = () => {
      rolloverTimer = window.setTimeout(() => {
        setNow(new Date());
        armRollover();
      }, msUntilNextRollover(new Date(), rolloverHour));
    };
    armRollover();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.clearTimeout(rolloverTimer);
    };
  }, [siteId, rolloverHour]);

  const report = useMemo(
    () =>
      buildStorePerformance({
        orders,
        appointments,
        sessions,
        now,
        rolloverHour,
      }),
    [orders, appointments, sessions, now, rolloverHour],
  );
  const current = report.periodos[period];
  const choice = CHOICES.find((item) => item.id === period) || CHOICES[0];
  const chartRows =
    period === "ano"
      ? weekdayBars(current.dias)
      : current.dias.map((day) => ({
          label: day.diaSemana.slice(0, 3),
          hint: day.data.slice(8),
          value: day.faturamentoBruto,
          campeao: day.campeao,
        }));
  const maxBar = Math.max(1, ...chartRows.map((row) => row.value));
  const tableDays =
    period === "ano"
      ? [...current.dias]
          .filter(
            (day) =>
              day.pedidos > 0 ||
              day.agendamentos > 0 ||
              day.faturamentoBruto > 0 ||
              day.estornosQtd > 0 ||
              day.horasAbertasMs > 0,
          )
          .reverse()
      : [...current.dias].reverse();

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-[1.15rem] font-semibold text-zinc-950">
            📊 Desempenho & Faturamento Completo
          </h3>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-zinc-600">
            Números confirmados do período. O líquido já desconta estornos e
            cancelamentos pagos.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CHOICES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPeriod(item.id)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${
                period === item.id
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-3">
        <RolloverHourField
          value={rolloverHour}
          saving={rolloverSaving}
          onChange={onRolloverHourChange}
        />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi
          label="Faturamento bruto confirmado"
          value={current.faturamentoBrutoFormatado}
        />
        <Kpi
          label="Lucro extra salvo (~27%)"
          value={current.lucroExtraSalvoFormatado}
          hint="Estimativa do que iria para os apps, sobre o líquido."
        />
        <Kpi
          label="Pedidos / agendamentos"
          value={`${current.pedidos + current.agendamentos}`}
          hint={`${current.pedidos} pedidos · ${current.agendamentos} agendamentos · ticket ${current.ticketMedioFormatado}`}
        />
        <Kpi
          label="Estornos / cancelamentos"
          value={`${current.estornosQtd} · ${current.estornosFormatado}`}
          hint={`Líquido ${current.liquidoFormatado}`}
        />
        <Kpi
          label="Tempo de loja aberta"
          value={`${current.horasAbertasTexto} ${choice.hoursSuffix}`}
        />
      </div>

      <div className="mt-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
          {period === "ano" ? "Faturamento por dia da semana" : "Faturamento por dia"}
        </p>
        <div className="mt-3 space-y-2">
          {chartRows.map((row) => (
            <div key={`${row.label}-${row.hint || ""}`} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-2">
              <span className="truncate text-[12px] capitalize text-zinc-600">
                {row.label}
                {row.hint ? ` ${row.hint}` : ""}
              </span>
              <span className="h-2 overflow-hidden rounded-full bg-zinc-100">
                <span
                  className={`block h-full rounded-full ${row.campeao ? "bg-orange-500" : "bg-zinc-900"}`}
                  style={{ width: `${Math.max(2, (row.value / maxBar) * 100)}%` }}
                />
              </span>
              <span className="text-[12px] font-medium tabular-nums text-zinc-800">
                {moneyBR(row.value)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 max-h-80 overflow-auto rounded-xl border border-zinc-200">
        <table className="min-w-[40rem] w-full text-left text-[12px]">
          <thead className="sticky top-0 bg-zinc-50 text-zinc-500">
            <tr>
              <th className="px-3 py-2 font-semibold">Data</th>
              <th className="px-3 py-2 font-semibold">Horas aberta</th>
              <th className="px-3 py-2 font-semibold">Pedidos</th>
              <th className="px-3 py-2 font-semibold">Faturamento bruto</th>
              <th className="px-3 py-2 font-semibold">Estornos</th>
              <th className="px-3 py-2 font-semibold">Lucro líquido</th>
            </tr>
          </thead>
          <tbody>
            {tableDays.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-zinc-500">
                  Ainda não há movimento neste período. Com a loja aberta, as horas começam a contar agora.
                </td>
              </tr>
            ) : (
              tableDays.map((day) => (
                <tr key={day.data} className="border-t border-zinc-100">
                  <td className="px-3 py-2 text-zinc-800">
                    <span className="capitalize">{day.diaSemana}</span>
                    <span className="mt-0.5 block text-zinc-500">{day.data.split("-").reverse().join("/")}</span>
                    {day.campeao && day.faturamentoBruto > 0 ? (
                      <span className="mt-1 inline-flex rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-800">
                        🔥 Dia Campeão de Vendas
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{day.horasAbertasTexto}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {day.pedidos}
                    {day.agendamentos > 0 ? ` + ${day.agendamentos} ag.` : ""}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{moneyBR(day.faturamentoBruto)}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {day.estornosQtd} · {moneyBR(day.estornosValor)}
                  </td>
                  <td className="px-3 py-2 font-medium tabular-nums">{moneyBR(day.liquido)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function weekdayBars(days: { diaSemana: string; faturamentoBruto: number; campeao: boolean }[]) {
  const order = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"];
  return order.map((label) => {
    const matches = days.filter((day) => day.diaSemana === label);
    return {
      label: label.replace("-feira", ""),
      hint: "",
      value: matches.reduce((sum, day) => sum + day.faturamentoBruto, 0),
      campeao: matches.some((day) => day.campeao),
    };
  });
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-zinc-500">{label}</p>
      <p className="mt-1 text-[1.05rem] font-semibold tabular-nums text-zinc-950">{value}</p>
      {hint ? <p className="mt-1 text-[11px] leading-snug text-zinc-500">{hint}</p> : null}
    </article>
  );
}

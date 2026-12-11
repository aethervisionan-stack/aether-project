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
  const dailyRows = current.dias.map((day) => ({
    label: day.diaSemana.slice(0, 3),
    hint: day.data.slice(8),
    value: day.faturamentoBruto,
    campeao: day.campeao,
  }));
  const maxBar = Math.max(1, ...dailyRows.map((row) => row.value));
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
          <h3 className="text-[1.45rem] font-semibold leading-tight text-zinc-950">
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
          label="Faturamento Bruto Confirmado"
          value={current.faturamentoBrutoFormatado}
        />
        <Kpi
          label="Lucro Líquido Salvo (~27% economizados dos apps)"
          value={current.lucroExtraSalvoFormatado}
          hint="Estimativa sobre o líquido, depois dos estornos."
        />
        <Kpi
          label="Pedidos / Agendamentos Concluídos"
          value={`${current.pedidos + current.agendamentos}`}
          hint={`Ticket médio ${current.ticketMedioFormatado}`}
        />
        <Kpi
          label="Estornos / Cancelamentos"
          value={current.estornosFormatado}
          hint={`${current.estornosQtd} no período, já descontados do líquido`}
        />
        <Kpi
          label="Tempo Total de Loja Aberta"
          value={current.horasAbertasTexto}
          hint={choice.hoursSuffix}
        />
      </div>

      <div className="mt-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-950">
          Dias da semana que mais faturam
        </p>
        <WeekdayRank rows={weekdayBars(current.dias)} />
      </div>

      {period === "ano" ? null : (
      <div className="mt-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
          Faturamento por dia
        </p>
        <div className="mt-3 space-y-2">
          {dailyRows.map((row) => (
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
      )}

      <div className="mt-5">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-zinc-950">
          Histórico dia a dia
        </p>
      </div>
      <div className="mt-2 max-h-[36rem] overflow-auto rounded-xl border-2 border-zinc-950">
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
                        🔥 Dia Mais Lucrativo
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

function weekdayBars(days: { diaSemana: string; faturamentoBruto: number }[]) {
  const order = ["segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"];
  const rows = order.map((label) => {
    const matches = days.filter((day) => day.diaSemana === label);
    return {
      label: label.replace("-feira", ""),
      value: matches.reduce((sum, day) => sum + day.faturamentoBruto, 0),
    };
  });
  const max = Math.max(0, ...rows.map((row) => row.value));
  return rows.map((row) => ({
    ...row,
    campeao: max > 0 && row.value === max,
  }));
}

function WeekdayRank({
  rows,
}: {
  rows: { label: string; value: number; campeao: boolean }[];
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-7">
      {rows.map((row) => (
        <div
          key={row.label}
          className={`rounded-2xl border-2 px-2 py-2 ${
            row.campeao ? "border-orange-500 bg-orange-50" : "border-zinc-950 bg-white"
          }`}
        >
          <p className="truncate text-[11px] font-semibold capitalize text-zinc-950">
            {row.campeao ? "🔥 " : ""}
            {row.label}
          </p>
          <p className="mt-1 text-[13px] font-semibold tabular-nums text-zinc-950">{moneyBR(row.value)}</p>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-zinc-200">
            <span
              className={`block h-full rounded-full ${row.campeao ? "bg-orange-500" : "bg-zinc-950"}`}
              style={{ width: `${Math.max(row.value > 0 ? 8 : 0, (row.value / max) * 100)}%` }}
            />
          </span>
        </div>
      ))}
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-2xl border-2 border-zinc-950 bg-zinc-950 px-3 py-3 text-white">
      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-white/75">{label}</p>
      <p className="mt-1 text-[1.35rem] font-semibold tabular-nums leading-tight">{value}</p>
      {hint ? <p className="mt-1 text-[11px] leading-snug text-white/70">{hint}</p> : null}
    </article>
  );
}

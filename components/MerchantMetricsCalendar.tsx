"use client";

import { useMemo, useState } from "react";
import { RolloverHourField } from "@/components/saas/RolloverHourField";
import { weekdayIndexFromKey } from "@/lib/metrics-date-bounds";
import {
  buildCalendarMonth,
  buildStorePerformance,
  dayKeyFromDate,
  moneyBR,
  type CalendarDay,
  type OpenSession,
  type PeriodId,
  type PerformanceAppointment,
  type PerformanceOrder,
} from "@/lib/saas/store-performance";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] as const;
const REPORT_PERIODS: PeriodId[] = ["hoje", "7d", "30d", "semana", "mes", "ano"];

type Props = {
  orders: PerformanceOrder[];
  appointments: PerformanceAppointment[];
  sessions: OpenSession[];
  now: Date;
  rolloverHour: number;
  rolloverSaving?: boolean;
  onRolloverHourChange: (hour: number) => void;
};

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const cursor = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: cursor.getUTCFullYear(), month: cursor.getUTCMonth() + 1 };
}

function monthTitle(year: number, month: number): string {
  const name = new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1, 12)));
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

function fullDateLabel(dayKey: string): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  const raw = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
  return raw.replace(/^(\p{L})/u, (letter) => letter.toUpperCase()).replace(
    / de (\p{L})/u,
    (_match, letter: string) => ` de ${letter.toUpperCase()}`,
  );
}

function compactMoney(value: number): string {
  if (!(value > 0)) return "";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function MerchantMetricsCalendar({
  orders,
  appointments,
  sessions,
  now,
  rolloverHour,
  rolloverSaving = false,
  onRolloverHourChange,
}: Props) {
  const todayKey = dayKeyFromDate(now, rolloverHour);
  const todayYear = Number(todayKey.slice(0, 4));
  const todayMonth = Number(todayKey.slice(5, 7));
  const [cursor, setCursor] = useState({ year: todayYear, month: todayMonth });
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const month = useMemo(
    () =>
      buildCalendarMonth({
        year: cursor.year,
        month: cursor.month,
        orders,
        appointments,
        sessions,
        now,
        rolloverHour,
      }),
    [cursor.year, cursor.month, orders, appointments, sessions, now, rolloverHour],
  );
  const selected =
    month.dias.find((day) => day.data === selectedKey) ||
    month.dias.find((day) => day.data === todayKey) ||
    month.dias[0];
  const atCurrentMonth = cursor.year === todayYear && cursor.month === todayMonth;
  const leading = month.dias[0] ? weekdayIndexFromKey(month.dias[0].data) : 0;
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

  function openDay(day: CalendarDay) {
    setSelectedKey(day.data);
  }

  function goToday() {
    setCursor({ year: todayYear, month: todayMonth });
    setSelectedKey(todayKey);
  }

  return (
    <section className="rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[1.45rem] font-semibold leading-tight text-zinc-950">
            📊 Desempenho & Faturamento Completo
          </h3>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-zinc-600">
            Toque num dia para ver o caixa. A virada segue o horário de Brasília.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCursor((current) => shiftMonth(current.year, current.month, -1))}
            className="h-10 rounded-full border border-zinc-200 px-3 text-[13px] font-semibold text-zinc-950"
          >
            ‹ Mês Anterior
          </button>
          <p className="min-w-36 text-center text-[15px] font-semibold text-zinc-950">
            {monthTitle(cursor.year, cursor.month)}
          </p>
          <button
            type="button"
            disabled={atCurrentMonth}
            onClick={() => setCursor((current) => shiftMonth(current.year, current.month, 1))}
            className="h-10 rounded-full border border-zinc-200 px-3 text-[13px] font-semibold text-zinc-950 disabled:opacity-40"
          >
            Próximo Mês ›
          </button>
          <button
            type="button"
            onClick={goToday}
            className="h-10 rounded-full bg-zinc-950 px-3 text-[13px] font-semibold text-white"
          >
            Hoje
          </button>
        </div>
      </div>

      <div className="mt-5">
        <h4 className="text-[15px] font-semibold text-zinc-950">Relatório completo</h4>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-600">
          Hoje, 7 dias, 30 dias, esta semana, este mês e este ano. Os mesmos números da loja, com a virada no horário de Brasília.
        </p>
        <div className="mt-3 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {REPORT_PERIODS.map((id) => {
            const period = report.periodos[id];
            return (
              <article key={id} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
                  {period.rotulo}
                </p>
                <p className="mt-1 text-[1.35rem] font-semibold tabular-nums text-zinc-950">
                  {period.faturamentoBrutoFormatado}
                </p>
                <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[12px]">
                  <ReportLine label="Líquido" value={period.liquidoFormatado} />
                  <ReportLine label="Lucro salvo ~27%" value={period.lucroExtraSalvoFormatado} />
                  <ReportLine label="Pedidos" value={String(period.pedidos + period.agendamentos)} />
                  <ReportLine label="Ticket médio" value={period.ticketMedioFormatado} />
                  <ReportLine label="Estornos" value={`${period.estornosQtd} · ${period.estornosFormatado}`} />
                  <ReportLine label="Loja aberta" value={period.horasAbertasTexto} />
                </dl>
              </article>
            );
          })}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <article className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">Dia campeão do ano</p>
            <p className="mt-1 text-[15px] font-semibold capitalize text-zinc-950">
              {report.diaCampeao.data
                ? `${report.diaCampeao.diaSemana} · ${report.diaCampeao.faturamentoFormatado}`
                : "Ainda sem vendas"}
            </p>
          </article>
          <article className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">Dia da semana que mais vende</p>
            <p className="mt-1 text-[15px] font-semibold capitalize text-zinc-950">
              {report.diaSemanaCampeao.dia}
              {report.diaSemanaCampeao.faturamentoBruto > 0
                ? ` · ${report.diaSemanaCampeao.faturamentoFormatado}`
                : ""}
            </p>
          </article>
          <article className="rounded-2xl border border-zinc-200 bg-white px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">Mais vendidos no ano</p>
            {report.produtosMaisVendidos.length === 0 ? (
              <p className="mt-1 text-[15px] font-semibold text-zinc-950">Nenhum item ainda</p>
            ) : (
              <ul className="mt-1 space-y-0.5">
                {report.produtosMaisVendidos.map((item) => (
                  <li key={item.nome} className="text-[14px] font-semibold text-zinc-950">
                    {item.nome} · {item.quantidade}
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <Summary label="Total do Mês" value={moneyBR(month.faturamentoBruto)} />
        <Summary label="Pedidos no Mês" value={String(month.pedidos + month.agendamentos)} />
        <Summary label="Estornos no Mês" value={`${month.estornosQtd} · ${moneyBR(month.estornosValor)}`} />
        <Summary label="Horas Aberta no Mês" value={month.horasAbertasTexto} />
        <Summary label="Lucro Salvo ~27%" value={moneyBR(month.lucroApps)} />
      </div>

      <div className="mt-4 max-w-md rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-3">
        <RolloverHourField
          compact
          value={rolloverHour}
          saving={rolloverSaving}
          onChange={onRolloverHourChange}
        />
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1 sm:gap-2">
        {WEEKDAYS.map((label) => (
          <p key={label} className="pb-1 text-center text-[11px] font-semibold text-zinc-500">
            {label}
          </p>
        ))}
        {Array.from({ length: leading }, (_, index) => (
          <div key={`pad-${index}`} className="min-h-16 rounded-2xl bg-zinc-50/70 sm:min-h-24" />
        ))}
        {month.dias.map((day) => {
          const marked = day.data === todayKey || day.data === selected?.data;
          const amount = compactMoney(day.faturamentoBruto);
          return (
            <button
              key={day.data}
              type="button"
              onClick={() => openDay(day)}
              aria-pressed={day.data === selected?.data}
              aria-label={fullDateLabel(day.data)}
              className={`flex min-h-16 flex-col items-start rounded-2xl border px-1.5 py-1.5 text-left transition-colors sm:min-h-24 sm:px-2 sm:py-2 ${
                marked
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 bg-white text-zinc-950 hover:border-zinc-400"
              }`}
            >
              <span className="flex w-full items-center justify-between gap-1">
                <span className="text-[13px] font-semibold tabular-nums sm:text-[15px]">{day.dia}</span>
                <span className="flex items-center gap-1">
                  {day.faturamentoBruto > 0 || day.pedidos > 0 ? (
                    <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
                  ) : null}
                  {day.campeao ? <span aria-hidden>🔥</span> : null}
                </span>
              </span>
              {amount ? (
                <span className={`mt-auto truncate text-[10px] font-medium tabular-nums sm:text-[12px] ${marked ? "text-white" : "text-zinc-700"}`}>
                  {amount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {selected ? <DayCard key={selected.data} day={selected} /> : null}
    </section>
  );
}

function ReportLine({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-zinc-500">{label}</dt>
      <dd className="font-semibold tabular-nums text-zinc-950">{value}</dd>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-zinc-500">{label}</p>
      <p className="mt-1 text-[1.05rem] font-semibold tabular-nums text-zinc-950">{value}</p>
    </article>
  );
}

function DayCard({ day }: { day: CalendarDay }) {
  return (
    <article className="metrics-day-card mt-4 rounded-3xl border border-zinc-200 bg-zinc-50 p-4 sm:p-5">
      <h4 className="text-[1.15rem] font-semibold capitalize text-zinc-950">{fullDateLabel(day.data)}</h4>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Metric label="Faturamento Bruto do Dia" value={moneyBR(day.faturamentoBruto)} />
        <Metric label="Lucro Líquido (Descontando Estornos)" value={moneyBR(day.liquido)} />
        <Metric label="Economia de Taxas vs. Apps (~27%)" value={moneyBR(day.lucroApps)} />
        <Metric
          label="Pedidos / Agendamentos Concluídos"
          value={String(day.pedidos + day.agendamentos)}
          hint={`Ticket médio ${moneyBR(day.ticketMedio)}`}
        />
        <Metric
          label="Estornos / Cancelamentos"
          value={`${day.estornosQtd} · ${moneyBR(day.estornosValor)}`}
        />
        <Metric label="Tempo de Loja Aberta naquele Dia" value={day.horasAbertasTexto} />
      </div>
      <div className="mt-4 rounded-2xl border border-zinc-200 bg-white px-3 py-3">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
          Item mais vendido
        </p>
        <p className="mt-1 text-[15px] font-semibold text-zinc-950">
          {day.itemLider
            ? `${day.itemLider.nome} · ${day.itemLider.quantidade}`
            : "Nenhum item vendido neste dia"}
        </p>
      </div>
      <div className="mt-3">
        <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-zinc-500">
          Pedidos confirmados
        </p>
        {day.vendas.length === 0 ? (
          <p className="mt-2 text-[13px] text-zinc-600">Nenhum pedido confirmado neste dia.</p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
            {day.vendas.map((sale) => (
              <li key={sale.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-zinc-950">
                    {sale.customerName}
                  </span>
                  {sale.itemsLabel ? (
                    <span className="mt-0.5 block text-[12px] text-zinc-600">{sale.itemsLabel}</span>
                  ) : null}
                </span>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums text-zinc-950">
                  {moneyBR(sale.total)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <style>{`
        .metrics-day-card {
          animation: metrics-day-in 280ms ease;
        }
        @keyframes metrics-day-in {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: none; }
        }
      `}</style>
    </article>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="rounded-2xl border-2 border-zinc-950 bg-zinc-950 px-3 py-3 text-white">
      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-white/70">{label}</p>
      <p className="mt-1 text-[1.2rem] font-semibold tabular-nums leading-tight">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-white/70">{hint}</p> : null}
    </article>
  );
}

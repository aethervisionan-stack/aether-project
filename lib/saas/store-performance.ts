export const PERFORMANCE_TZ = "America/Sao_Paulo";

export type OpenSession = {
  abriuEm: string;
  fechouEm: string | null;
};

export type PerformanceOrder = {
  status?: string;
  fila_status?: string;
  fulfillment_status?: string;
  pagamento_confirmado?: boolean;
  total: number;
  createdAt: string;
  paidAt?: string;
  items?: { nome?: string; qty?: number }[];
};

export type PerformanceAppointment = {
  status?: string;
  total?: number;
  dateIso?: string;
  createdAt: string;
};

export type PeriodId = "hoje" | "7d" | "30d" | "semana" | "mes" | "ano";

export type DayRow = {
  data: string;
  diaSemana: string;
  horasAbertasMs: number;
  horasAbertasTexto: string;
  pedidos: number;
  agendamentos: number;
  faturamentoBruto: number;
  estornosQtd: number;
  estornosValor: number;
  liquido: number;
  campeao: boolean;
};

export type PeriodSnapshot = {
  id: PeriodId;
  rotulo: string;
  faturamentoBruto: number;
  faturamentoBrutoFormatado: string;
  lucroExtraSalvo: number;
  lucroExtraSalvoFormatado: string;
  pedidos: number;
  agendamentos: number;
  ticketMedio: number;
  ticketMedioFormatado: string;
  estornosQtd: number;
  estornosValor: number;
  estornosFormatado: string;
  liquido: number;
  liquidoFormatado: string;
  horasAbertasMs: number;
  horasAbertasTexto: string;
  dias: DayRow[];
};

const PERIODS: { id: PeriodId; rotulo: string }[] = [
  { id: "hoje", rotulo: "Hoje" },
  { id: "7d", rotulo: "7 dias" },
  { id: "30d", rotulo: "30 dias" },
  { id: "semana", rotulo: "Esta semana" },
  { id: "mes", rotulo: "Mês atual" },
  { id: "ano", rotulo: "Este ano" },
];

export function moneyBR(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(roundMoney(value));
}

export function roundMoney(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function formatOpenDuration(ms: number): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const totalMin = Math.round(safe / 60_000);
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;
  if (hours <= 0) return `${minutes}min`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}min`;
}

export function dayKeyFromDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PERFORMANCE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function dayNumber(key: string): number {
  const [year, month, day] = key.split("-").map(Number);
  if (!year || !month || !day) return 0;
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

function keyFromNumber(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

function addDays(key: string, delta: number): string {
  return keyFromNumber(dayNumber(key) + delta);
}

function eachDay(startKey: string, endKey: string): string[] {
  const days: string[] = [];
  let cursor = dayNumber(startKey);
  const end = dayNumber(endKey);
  while (cursor <= end && days.length < 400) {
    days.push(keyFromNumber(cursor));
    cursor += 1;
  }
  return days;
}

function startMs(key: string): number {
  return Date.parse(`${key}T00:00:00-03:00`);
}

export function weekdayName(key: string): string {
  const atNoon = startMs(key) + 12 * 60 * 60 * 1000;
  if (!Number.isFinite(atNoon)) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: PERFORMANCE_TZ,
    weekday: "long",
  }).format(new Date(atNoon));
}

function weekdayIndex(now: Date): number {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: PERFORMANCE_TZ,
    weekday: "short",
  }).format(now);
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[name] ?? 0;
}

function periodBounds(id: PeriodId, today: string, now: Date): {
  startKey: string;
  endKey: string;
} {
  if (id === "hoje") return { startKey: today, endKey: today };
  if (id === "7d") return { startKey: addDays(today, -6), endKey: today };
  if (id === "30d") return { startKey: addDays(today, -29), endKey: today };
  if (id === "semana") {
    const mondayOffset = (weekdayIndex(now) + 6) % 7;
    return { startKey: addDays(today, -mondayOffset), endKey: today };
  }
  if (id === "mes") return { startKey: `${today.slice(0, 7)}-01`, endKey: today };
  return { startKey: `${today.slice(0, 4)}-01-01`, endKey: today };
}

export function isPaidOrder(order: PerformanceOrder): boolean {
  return (
    order.pagamento_confirmado === true ||
    String(order.status || "").toLowerCase() === "paid"
  );
}

export function isRefundOrder(order: PerformanceOrder): boolean {
  const blob = `${order.status || ""} ${order.fila_status || ""} ${order.fulfillment_status || ""}`.toLowerCase();
  if (!/estorn|refund|chargeback|cancel/.test(blob)) return false;
  return isPaidOrder(order) || /estorn|refund|chargeback/.test(blob);
}

function orderDay(order: PerformanceOrder): string {
  return dayKeyFromDate(new Date(order.paidAt || order.createdAt));
}

function appointmentDay(appt: PerformanceAppointment): string {
  const iso = String(appt.dateIso || "");
  if (/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso.slice(0, 10);
  return dayKeyFromDate(new Date(appt.createdAt));
}

function sessionMs(session: OpenSession, from: number, to: number, now: number): number {
  const opened = Date.parse(session.abriuEm);
  const closed = session.fechouEm ? Date.parse(session.fechouEm) : now;
  if (!Number.isFinite(opened) || !Number.isFinite(closed)) return 0;
  const start = Math.max(opened, from);
  const end = Math.min(closed, to, now);
  return Math.max(0, end - start);
}

export function reconcileOpenSessions(
  sessions: OpenSession[],
  storeOpen: boolean,
  nowIso = new Date().toISOString(),
): OpenSession[] {
  const clean = (sessions || [])
    .filter((session) => session?.abriuEm && !Number.isNaN(Date.parse(session.abriuEm)))
    .slice(-400);
  const hasOpen = clean.some((session) => !session.fechouEm);
  if (storeOpen && !hasOpen) {
    return [...clean, { abriuEm: nowIso, fechouEm: null }].slice(-400);
  }
  if (!storeOpen && hasOpen) {
    return clean.map((session) =>
      session.fechouEm ? session : { ...session, fechouEm: nowIso },
    );
  }
  return clean;
}

export function parseOpenSessions(raw: unknown): OpenSession[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as { abriuEm?: unknown; fechouEm?: unknown };
    const abriuEm = String(row.abriuEm || "");
    if (!abriuEm || Number.isNaN(Date.parse(abriuEm))) return [];
    const closed = row.fechouEm ? String(row.fechouEm) : "";
    return [
      {
        abriuEm,
        fechouEm: closed && !Number.isNaN(Date.parse(closed)) ? closed : null,
      },
    ];
  });
}

function emptyPeriod(id: PeriodId, rotulo: string): PeriodSnapshot {
  return {
    id,
    rotulo,
    faturamentoBruto: 0,
    faturamentoBrutoFormatado: moneyBR(0),
    lucroExtraSalvo: 0,
    lucroExtraSalvoFormatado: moneyBR(0),
    pedidos: 0,
    agendamentos: 0,
    ticketMedio: 0,
    ticketMedioFormatado: moneyBR(0),
    estornosQtd: 0,
    estornosValor: 0,
    estornosFormatado: moneyBR(0),
    liquido: 0,
    liquidoFormatado: moneyBR(0),
    horasAbertasMs: 0,
    horasAbertasTexto: formatOpenDuration(0),
    dias: [],
  };
}

export function buildStorePerformance(input: {
  orders: PerformanceOrder[];
  appointments?: PerformanceAppointment[];
  sessions?: OpenSession[];
  now?: Date;
}): {
  periodos: Record<PeriodId, PeriodSnapshot>;
  diaSemanaCampeao: { dia: string; faturamentoBruto: number; faturamentoFormatado: string };
  diaCampeao: { data: string; diaSemana: string; faturamentoBruto: number; faturamentoFormatado: string };
  produtosMaisVendidos: { nome: string; quantidade: number }[];
} {
  const now = input.now || new Date();
  const nowMs = now.getTime();
  const today = dayKeyFromDate(now);
  const sessions = input.sessions || [];
  const appointments = input.appointments || [];
  const periodos = {} as Record<PeriodId, PeriodSnapshot>;

  for (const period of PERIODS) {
    const bounds = periodBounds(period.id, today, now);
    const days = eachDay(bounds.startKey, bounds.endKey);
    const rows: DayRow[] = days.map((data) => ({
      data,
      diaSemana: weekdayName(data),
      horasAbertasMs: 0,
      horasAbertasTexto: formatOpenDuration(0),
      pedidos: 0,
      agendamentos: 0,
      faturamentoBruto: 0,
      estornosQtd: 0,
      estornosValor: 0,
      liquido: 0,
      campeao: false,
    }));
    const byDay = new Map(rows.map((row) => [row.data, row]));
    for (const row of rows) {
      const from = startMs(row.data);
      const to = startMs(addDays(row.data, 1));
      row.horasAbertasMs = sessions.reduce(
        (sum, session) => sum + sessionMs(session, from, to, nowMs),
        0,
      );
      row.horasAbertasTexto = formatOpenDuration(row.horasAbertasMs);
    }
    for (const order of input.orders) {
      if (!isPaidOrder(order)) continue;
      const key = orderDay(order);
      const row = byDay.get(key);
      if (!row) continue;
      const total = Number(order.total) || 0;
      if (isRefundOrder(order)) {
        row.estornosQtd += 1;
        row.estornosValor += total;
        row.faturamentoBruto += total;
      } else {
        row.pedidos += 1;
        row.faturamentoBruto += total;
      }
    }
    for (const appt of appointments) {
      const key = appointmentDay(appt);
      const row = byDay.get(key);
      if (!row) continue;
      const status = String(appt.status || "").toLowerCase();
      if (status === "cancelled" || status === "cancelado") {
        row.estornosQtd += 1;
        continue;
      }
      if (status === "confirmed" || status === "confirmado" || status === "concluido") {
        row.agendamentos += 1;
      }
    }
    let champion = "";
    let championValue = 0;
    for (const row of rows) {
      row.faturamentoBruto = roundMoney(row.faturamentoBruto);
      row.estornosValor = roundMoney(row.estornosValor);
      row.liquido = roundMoney(row.faturamentoBruto - row.estornosValor);
      if (row.faturamentoBruto > championValue) {
        championValue = row.faturamentoBruto;
        champion = row.data;
      }
    }
    if (champion) {
      const row = byDay.get(champion);
      if (row) row.campeao = true;
    }
    const faturamento = rows.reduce((sum, row) => sum + row.faturamentoBruto, 0);
    const estornosValor = rows.reduce((sum, row) => sum + row.estornosValor, 0);
    const liquido = roundMoney(faturamento - estornosValor);
    const pedidos = rows.reduce((sum, row) => sum + row.pedidos, 0);
    const ticket = pedidos > 0 ? liquido / pedidos : 0;
    const horas = rows.reduce((sum, row) => sum + row.horasAbertasMs, 0);
    periodos[period.id] = {
      ...emptyPeriod(period.id, period.rotulo),
      faturamentoBruto: roundMoney(faturamento),
      faturamentoBrutoFormatado: moneyBR(faturamento),
      lucroExtraSalvo: roundMoney(liquido * 0.27),
      lucroExtraSalvoFormatado: moneyBR(liquido * 0.27),
      pedidos,
      agendamentos: rows.reduce((sum, row) => sum + row.agendamentos, 0),
      ticketMedio: roundMoney(ticket),
      ticketMedioFormatado: moneyBR(ticket),
      estornosQtd: rows.reduce((sum, row) => sum + row.estornosQtd, 0),
      estornosValor: roundMoney(estornosValor),
      estornosFormatado: moneyBR(estornosValor),
      liquido,
      liquidoFormatado: moneyBR(liquido),
      horasAbertasMs: horas,
      horasAbertasTexto: formatOpenDuration(horas),
      dias: rows,
    };
  }

  const yearDays = periodos.ano.dias;
  const byWeekday = new Map<string, number>();
  for (const row of yearDays) {
    byWeekday.set(row.diaSemana, (byWeekday.get(row.diaSemana) || 0) + row.faturamentoBruto);
  }
  let bestWeekday = "ainda sem vendas";
  let bestWeekdayValue = 0;
  for (const [dia, valor] of byWeekday) {
    if (valor > bestWeekdayValue) {
      bestWeekday = dia;
      bestWeekdayValue = valor;
    }
  }
  const championDay = yearDays.find((row) => row.campeao);
  const products = new Map<string, number>();
  const yearStart = `${today.slice(0, 4)}-01-01`;
  for (const order of input.orders) {
    if (!isPaidOrder(order) || isRefundOrder(order)) continue;
    const key = orderDay(order);
    if (key < yearStart || key > today) continue;
    for (const item of order.items || []) {
      const nome = String(item.nome || "").trim();
      if (!nome) continue;
      products.set(nome, (products.get(nome) || 0) + (Number(item.qty) || 0));
    }
  }

  return {
    periodos,
    diaSemanaCampeao: {
      dia: bestWeekday,
      faturamentoBruto: roundMoney(bestWeekdayValue),
      faturamentoFormatado: moneyBR(bestWeekdayValue),
    },
    diaCampeao: {
      data: championDay?.data || "",
      diaSemana: championDay?.diaSemana || "ainda sem vendas",
      faturamentoBruto: championDay?.faturamentoBruto || 0,
      faturamentoFormatado: moneyBR(championDay?.faturamentoBruto || 0),
    },
    produtosMaisVendidos: [...products.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([nome, quantidade]) => ({ nome, quantidade })),
  };
}

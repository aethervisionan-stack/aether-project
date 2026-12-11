const TZ = "America/Sao_Paulo";

export function clampRolloverHour(value: unknown): number {
  const hour = Number(value);
  if (!Number.isInteger(hour) || hour < 0 || hour > 6) return 0;
  return hour;
}

export function formatRolloverHour(hour: number): string {
  return `${String(clampRolloverHour(hour)).padStart(2, "0")}:00`;
}

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function zonedParts(date: Date): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value || 0);
  let hour = read("hour");
  if (hour === 24) hour = 0;
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour,
    minute: read("minute"),
    second: read("second"),
  };
}

function offsetMs(date: Date): number {
  const parts = zonedParts(date);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - date.getTime();
}

/** UTC instant of a clock time in America/Sao_Paulo. */
export function saoPauloTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute = 0,
): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const first = offsetMs(new Date(guess));
  let utc = guess - first;
  const second = offsetMs(new Date(utc));
  if (second !== first) utc = guess - second;
  return utc;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function shiftCalendarDay(year: number, month: number, day: number, delta: number): {
  year: number;
  month: number;
  day: number;
} {
  const next = new Date(Date.UTC(year, month - 1, day) + delta * 86_400_000);
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

export function formatDayKey(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** Operational day key. Hours before the rollover still belong to the previous day. */
export function operationalDayKey(date: Date, rolloverHour: unknown): string {
  const hour = clampRolloverHour(rolloverHour);
  const parts = zonedParts(date);
  const calendar =
    parts.hour < hour
      ? shiftCalendarDay(parts.year, parts.month, parts.day, -1)
      : parts;
  return formatDayKey(calendar.year, calendar.month, calendar.day);
}

export function addCalendarDays(dayKey: string, delta: number): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  if (!year || !month || !day) return dayKey;
  const next = shiftCalendarDay(year, month, day, delta);
  return formatDayKey(next.year, next.month, next.day);
}

/** Start inclusive, end exclusive, both at the configured rollover in São Paulo. */
export function operationalDayRange(
  dayKey: string,
  rolloverHour: unknown,
): { startMs: number; endMs: number } {
  const hour = clampRolloverHour(rolloverHour);
  const [year, month, day] = dayKey.split("-").map(Number);
  const next = shiftCalendarDay(year, month, day, 1);
  return {
    startMs: saoPauloTimeToUtc(year, month, day, hour, 0),
    endMs: saoPauloTimeToUtc(next.year, next.month, next.day, hour, 0),
  };
}

export function eachOperationalDay(startKey: string, endKey: string): string[] {
  const days: string[] = [];
  let cursor = startKey;
  while (cursor <= endKey && days.length < 400) {
    days.push(cursor);
    cursor = addCalendarDays(cursor, 1);
  }
  return days;
}

export function weekdayIndexFromKey(dayKey: string): number {
  const [year, month, day] = dayKey.split("-").map(Number);
  if (!year || !month || !day) return 0;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function weekdayNameFromKey(dayKey: string): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC",
    weekday: "long",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function msUntilNextRollover(now: Date, rolloverHour: unknown): number {
  const key = operationalDayKey(now, rolloverHour);
  const { endMs } = operationalDayRange(key, rolloverHour);
  return Math.max(1_000, endMs - now.getTime() + 500);
}

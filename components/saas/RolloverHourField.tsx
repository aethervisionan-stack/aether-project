"use client";

const HOURS = [0, 1, 2, 3, 4, 5, 6] as const;

const NOTE =
  "Ideal para deliverys e bares que operam na madrugada: se você escolher 03:00, todas as vendas e horas abertas até 02:59 continuam somando no caixa da noite anterior e reiniciam zeradas às 03:00.";

function labelFor(hour: number): string {
  if (hour === 0) return "00:00 (Meia-noite — Padrão)";
  return `${String(hour).padStart(2, "0")}:00`;
}

export function RolloverHourField({
  value,
  saving = false,
  compact = false,
  onChange,
}: {
  value: number;
  saving?: boolean;
  compact?: boolean;
  onChange: (hour: number) => void;
}) {
  const selected = HOURS.includes(value as (typeof HOURS)[number]) ? value : 0;
  return (
    <div>
      <p className={compact ? "text-[12px] font-semibold text-zinc-800" : "text-[13px] font-semibold text-zinc-950"}>
        🕛 Horário de virada do novo dia (reinício das métricas diárias)
      </p>
      {compact ? (
        <select
          value={selected}
          disabled={saving}
          onChange={(event) => onChange(Number(event.target.value))}
          className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-900"
        >
          {HOURS.map((hour) => (
            <option key={hour} value={hour}>
              {labelFor(hour)}
            </option>
          ))}
        </select>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {HOURS.map((hour) => (
            <button
              key={hour}
              type="button"
              disabled={saving}
              onClick={() => onChange(hour)}
              className={`rounded-full px-3 py-1.5 text-[12px] font-semibold disabled:opacity-50 ${
                selected === hour
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-200 bg-zinc-50 text-zinc-700"
              }`}
            >
              {labelFor(hour)}
            </button>
          ))}
        </div>
      )}
      {compact ? null : (
        <p className="mt-2 text-[12px] leading-relaxed text-zinc-600">{NOTE}</p>
      )}
    </div>
  );
}

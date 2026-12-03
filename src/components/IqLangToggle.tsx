"use client";

import { useIqLocale, type IqLocale } from "@/src/lib/iqLocale";

const OPTIONS: { id: IqLocale; label: string }[] = [
  { id: "en", label: "EN" },
  { id: "pt", label: "PT" },
];

/** Minimal EN | PT switch. English is the default until the visitor chooses PT. */
export function IqLangToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useIqLocale();

  return (
    <div
      role="group"
      aria-label={locale === "pt" ? "Idioma" : "Language"}
      className={`inline-flex shrink-0 rounded-lg border border-white/[0.08] bg-[#06070A]/70 p-0.5 ${className}`}
    >
      {OPTIONS.map((option) => {
        const active = locale === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => setLocale(option.id)}
            className={`rounded-md px-2 py-1 text-[11px] font-semibold tracking-[0.14em] transition ${
              active
                ? "bg-cyan-400/15 text-cyan-200"
                : "text-zinc-500 hover:text-zinc-200"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

"use client";

import { useIqLocale, type IqLocale } from "@/src/lib/iqLocale";

const OPTIONS: { id: IqLocale; label: string; name: string }[] = [
  { id: "en", label: "EN", name: "English" },
  { id: "pt", label: "PT", name: "Português" },
];

function BrazilFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 14" aria-hidden="true" className={className}>
      <rect width="20" height="14" fill="#009B3A" />
      <polygon points="10,1.15 18.35,7 10,12.85 1.65,7" fill="#FEDD00" />
      <circle cx="10" cy="7" r="2.65" fill="#002776" />
    </svg>
  );
}

function UsFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 19 13" aria-hidden="true" className={className}>
      {Array.from({ length: 13 }, (_, index) => (
        <rect
          key={index}
          y={index}
          width="19"
          height="1"
          fill={index % 2 === 0 ? "#B22234" : "#FFFFFF"}
        />
      ))}
      <rect width="8" height="7" fill="#3C3B6E" />
    </svg>
  );
}

function Flag({ locale, className }: { locale: IqLocale; className?: string }) {
  return locale === "pt" ? (
    <BrazilFlag className={className} />
  ) : (
    <UsFlag className={className} />
  );
}

/** EN | PT switch. English is the default until the visitor chooses PT. */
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
            aria-label={option.name}
            onClick={() => setLocale(option.id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold tracking-[0.14em] transition ${
              active
                ? "bg-cyan-400/25 text-white ring-1 ring-cyan-200"
                : "text-zinc-500 hover:text-zinc-200"
            }`}
          >
            <span className="inline-flex h-3.5 w-5 overflow-hidden rounded-[2px] ring-1 ring-black/30">
              <Flag locale={option.id} className="h-3.5 w-5" />
            </span>
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

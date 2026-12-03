"use client";

import { HelpCircle } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

type Props = {
  texto: string;
  label?: string;
  className?: string;
  /** Light surface (wizard on white) */
  light?: boolean;
  children?: ReactNode;
};

/**
 * Hover (desktop) + tap/focus (touch) help bubble.
 * Closes on outside click / Escape.
 */
export function AjudaTooltip({
  texto,
  label = "Ajuda",
  className = "",
  light = false,
  children,
}: Props) {
  const id = useId();
  const rootRef = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent | TouchEvent) {
      const el = rootRef.current;
      if (!el) return;
      if (e.target instanceof Node && !el.contains(e.target)) close();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const btn = light
    ? "border-slate-300 bg-slate-50 text-slate-500 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-blue-500"
    : "border-white/20 bg-white/5 text-slate-300 hover:border-blue-400/50 hover:bg-blue-500/15 hover:text-blue-200 focus-visible:outline-blue-400";

  const tip = light
    ? "border-slate-200 bg-white text-slate-700 shadow-lg shadow-slate-900/10"
    : "border-white/15 bg-[#0c1220]/95 text-slate-100 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.65)] backdrop-blur-xl";

  const arrow = light
    ? "border-slate-200 bg-white"
    : "border-white/15 bg-[#0c1220]";

  return (
    <span
      ref={rootRef}
      className={`relative inline-flex align-middle ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${btn}`}
      >
        {children ?? (
          <HelpCircle className="size-3.5" strokeWidth={2.25} aria-hidden />
        )}
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className={`absolute left-1/2 top-[calc(100%+8px)] z-50 w-[min(18.5rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border px-3.5 py-3 text-left text-[12px] font-medium leading-relaxed ${tip}`}
        >
          <span
            aria-hidden
            className={`absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-l border-t ${arrow}`}
          />
          {texto}
        </span>
      )}
    </span>
  );
}

/** Label row with inline (?) */
export function AjudaLabel({
  children,
  texto,
  light,
}: {
  children: ReactNode;
  texto: string;
  light?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span>{children}</span>
      <AjudaTooltip texto={texto} light={light} />
    </span>
  );
}

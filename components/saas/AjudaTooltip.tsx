"use client";

import { HelpCircle } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Props = {
  texto: string;
  label?: string;
  className?: string;
  /** Kept for API compat — balloon is always high-contrast solid. */
  light?: boolean;
  children?: ReactNode;
};

type TipPos = {
  top: number;
  left: number;
  placement: "bottom" | "top";
};

const TIP_W_DESKTOP = 288; // ~w-72
const GAP = 10;
const PAD = 12;

function tipWidth(): number {
  if (typeof window === "undefined") return TIP_W_DESKTOP;
  return Math.min(TIP_W_DESKTOP, Math.max(200, window.innerWidth - PAD * 2));
}

function computePos(anchor: DOMRect): TipPos {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = tipWidth();
  const spaceBelow = vh - anchor.bottom;
  const spaceAbove = anchor.top;
  const placement: TipPos["placement"] =
    spaceBelow < 140 && spaceAbove > spaceBelow ? "top" : "bottom";

  let left = anchor.left + anchor.width / 2 - width / 2;
  left = Math.max(PAD, Math.min(left, vw - width - PAD));

  const top =
    placement === "bottom"
      ? anchor.bottom + GAP
      : Math.max(PAD, anchor.top - GAP - 120);

  return { top, left, placement };
}

/**
 * Portal popover: hover + click/touch, outside-click close,
 * edge-aware placement, never clipped by parent overflow.
 */
export function AjudaTooltip({
  texto,
  label = "Ajuda",
  className = "",
  light = false,
  children,
}: Props) {
  const id = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<TipPos | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const close = useCallback(() => setOpen(false), []);

  const updatePos = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;
    setPos(computePos(el.getBoundingClientRect()));
  }, []);

  const refinePos = useCallback(() => {
    const btn = btnRef.current;
    const tipEl = tipRef.current;
    if (!btn) return;
    const anchor = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = tipWidth();
    const tipH = tipEl?.offsetHeight || 140;
    const spaceBelow = vh - anchor.bottom;
    const spaceAbove = anchor.top;
    const placement: TipPos["placement"] =
      spaceBelow < tipH + GAP && spaceAbove > spaceBelow ? "top" : "bottom";

    let left = anchor.left + anchor.width / 2 - width / 2;
    left = Math.max(PAD, Math.min(left, vw - width - PAD));

    const top =
      placement === "bottom"
        ? Math.min(anchor.bottom + GAP, vh - tipH - PAD)
        : Math.max(PAD, anchor.top - GAP - tipH);

    setPos({ top, left, placement });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePos();
    // Second pass after tip mounts to use real height.
    const t = window.requestAnimationFrame(() => refinePos());
    return () => window.cancelAnimationFrame(t);
  }, [open, updatePos, refinePos, texto]);

  useEffect(() => {
    if (!open) return;
    function onScrollOrResize() {
      refinePos();
    }
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, refinePos]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent | TouchEvent) {
      const t = e.target;
      if (!(t instanceof Node)) return;
      if (btnRef.current?.contains(t)) return;
      if (tipRef.current?.contains(t)) return;
      close();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const tip =
    open &&
    mounted &&
    pos &&
    createPortal(
      <div
        ref={tipRef}
        id={id}
        role="tooltip"
        style={{
          position: "fixed",
          top: pos.top,
          left: pos.left,
          width: tipWidth(),
          maxWidth: `calc(100vw - ${PAD * 2}px)`,
          zIndex: 99999,
        }}
        className="rounded-2xl border border-slate-700 bg-slate-900 px-3.5 py-3 text-left text-[12px] font-medium leading-relaxed break-words whitespace-normal text-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <span
          aria-hidden
          className={`absolute size-2.5 -translate-x-1/2 rotate-45 border-slate-700 bg-slate-900 ${
            pos.placement === "bottom"
              ? "-top-1 border-l border-t"
              : "-bottom-1 border-r border-b"
          }`}
          style={{
            left: Math.min(
              tipWidth() / 2,
              Math.max(
                16,
                (btnRef.current?.getBoundingClientRect().left ?? 0) +
                  (btnRef.current?.getBoundingClientRect().width ?? 0) / 2 -
                  pos.left,
              ),
            ),
          }}
        />
        {texto}
      </div>,
      document.body,
    );

  return (
    <span className={`relative inline-flex align-middle ${className}`}>
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onMouseEnter={() => {
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onTouchEnd={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:size-5 ${
          light
            ? "border-slate-300 bg-white text-slate-600 hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700"
            : "border-slate-500/60 bg-slate-800/80 text-slate-200 hover:border-blue-400 hover:bg-blue-500/20 hover:text-blue-100"
        }`}
      >
        {children ?? (
          <HelpCircle className="size-3.5" strokeWidth={2.25} aria-hidden />
        )}
      </button>
      {tip}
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

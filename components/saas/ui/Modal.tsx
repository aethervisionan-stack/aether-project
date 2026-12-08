"use client";

import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  titleId?: string;
  children: ReactNode;
  /** Prevent close while busy */
  locked?: boolean;
  className?: string;
};

export function Modal({
  open,
  onClose,
  title,
  titleId,
  children,
  locked = false,
  className = "",
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !locked) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, locked]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/40 p-4 backdrop-blur-[2px] sm:items-center sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => {
        if (!locked) onClose();
      }}
    >
      <div
        className={`relative w-full max-w-md overflow-hidden rounded-3xl border border-black/5 bg-white text-[#1D1D1F] shadow-[0_24px_80px_rgba(0,0,0,0.18)] ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={locked}
          className="absolute right-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-[#F5F5F7] text-[#6E6E73] transition hover:bg-[#E8E8ED] hover:text-[#1D1D1F] disabled:opacity-50"
          aria-label="Fechar"
        >
          <X className="size-4" strokeWidth={1.75} />
        </button>
        <div className="space-y-5 p-6 pt-8 sm:p-8">
          {title ? (
            <h2
              id={titleId}
              className="pr-10 text-2xl font-semibold tracking-tight text-[#1D1D1F]"
            >
              {title}
            </h2>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
}

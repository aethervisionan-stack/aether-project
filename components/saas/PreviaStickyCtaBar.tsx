"use client";

import { Loader2, Minimize2, Pencil, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { TermsAcceptCheckbox } from "@/components/saas/TermsAcceptCheckbox";

type PreviaStickyCtaBarProps = {
  priceBarLabel: string;
  publishLabel: string;
  publishing?: boolean;
  showCustomize?: boolean;
  /** Beauty niches: "Editar Serviços"; food: "Editar Cardápio" */
  editLabel?: string;
  onCustomize?: () => void;
  onPublish: () => void;
  accent?: string;
  leading?: ReactNode;
  /** When set, publish stays disabled until terms are accepted. */
  requireTerms?: boolean;
  termsAccepted?: boolean;
  onTermsAcceptedChange?: (next: boolean) => void;
};

/**
 * Thin sticky top conversion bar — never a full-screen overlay.
 * Minimizable so the storefront stays fully visible/scrollable.
 */
export function PreviaStickyCtaBar({
  priceBarLabel,
  publishLabel,
  publishing = false,
  showCustomize = false,
  editLabel = "Editar Cardápio",
  onCustomize,
  onPublish,
  accent,
  leading,
  requireTerms = true,
  termsAccepted,
  onTermsAcceptedChange,
}: PreviaStickyCtaBarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [localTerms, setLocalTerms] = useState(false);
  const accepted = termsAccepted ?? localTerms;
  const setAccepted = onTermsAcceptedChange ?? setLocalTerms;
  const publishBlocked = requireTerms && !accepted;

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem("previa-cta-collapsed");
      if (stored === "1") setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  function collapse() {
    setCollapsed(true);
    try {
      sessionStorage.setItem("previa-cta-collapsed", "1");
    } catch {
      /* ignore */
    }
  }

  function expand() {
    setCollapsed(false);
    try {
      sessionStorage.setItem("previa-cta-collapsed", "0");
    } catch {
      /* ignore */
    }
  }

  if (collapsed) {
    return (
      <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3 sm:justify-end sm:px-5">
        <button
          type="button"
          onClick={expand}
          className="pointer-events-auto inline-flex max-w-[min(96vw,28rem)] items-center gap-2 rounded-full border border-zinc-200/80 bg-white/95 px-3.5 py-2 text-[12px] font-semibold text-[#18181B] shadow-[0_10px_30px_-12px_rgba(24,24,27,0.45)] ring-1 ring-zinc-900/5 backdrop-blur-md"
          aria-label="Mostrar opções de publicação"
        >
          <span className="min-w-0 break-words text-left leading-snug">
            Prévia (não oficial) · {priceBarLabel}
          </span>
          <span
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-white"
            style={{ background: accent || "#18181B" }}
            aria-hidden
          >
            <Minimize2 className="size-3 rotate-180" strokeWidth={2.25} />
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className="sticky top-0 z-50 border-b border-zinc-200/70 bg-white/92 text-[#18181B] shadow-[0_8px_24px_-18px_rgba(24,24,27,0.35)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:gap-3 sm:px-5 lg:px-8">
        <div className="flex min-w-0 flex-1 items-start gap-2 sm:items-center">
          {leading}
          <p className="min-w-0 flex-1 break-words text-[12px] font-semibold leading-snug text-[#18181B] sm:text-[13px]">
            Prévia (não oficial) · {priceBarLabel}
          </p>
          <button
            type="button"
            onClick={collapse}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800"
            aria-label="Minimizar barra"
            title="Minimizar"
          >
            <X className="size-3.5 sm:hidden" aria-hidden />
            <Minimize2 className="hidden size-3.5 sm:block" aria-hidden />
          </button>
        </div>

        <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
          {showCustomize && onCustomize ? (
            <button
              type="button"
              onClick={onCustomize}
              className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-[#FAFAFA] px-3 py-1.5 text-left text-[12px] font-semibold leading-snug text-[#18181B] transition hover:bg-white sm:w-auto sm:whitespace-normal"
            >
              <Pencil className="size-3.5 shrink-0" aria-hidden />
              <span className="break-words">{editLabel}</span>
            </button>
          ) : null}
          <button
            type="button"
            disabled={publishing || publishBlocked}
            onClick={onPublish}
            className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-left text-[12px] font-semibold leading-snug text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 sm:w-auto sm:whitespace-normal"
            style={{ background: accent || "#18181B" }}
          >
            {publishing ? (
              <Loader2
                className="size-3.5 shrink-0 animate-spin"
                strokeWidth={1.5}
                aria-hidden
              />
            ) : null}
            <span className="break-words">{publishLabel}</span>
          </button>
        </div>
      </div>
      {requireTerms ? (
        <div className="mx-auto w-full max-w-6xl border-t border-zinc-100 px-3 py-2 sm:px-5 lg:px-8">
          <TermsAcceptCheckbox
            checked={accepted}
            onChange={setAccepted}
            id="previa-sticky-aceitou-termos"
          />
        </div>
      ) : null}
    </div>
  );
}

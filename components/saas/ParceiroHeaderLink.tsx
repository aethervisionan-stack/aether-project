"use client";

import Link from "next/link";

export function ParceiroHeaderLink() {
  return (
    <Link
      href="/afiliados"
      className="inline-flex max-w-[min(100%,14.5rem)] items-center gap-1 rounded-full border border-emerald-200/90 bg-gradient-to-r from-emerald-50 to-teal-50 px-2.5 py-1.5 text-[11px] font-semibold leading-snug text-emerald-900 shadow-sm transition hover:border-emerald-300 hover:from-emerald-100 hover:to-teal-100 sm:max-w-none sm:gap-1.5 sm:px-3 sm:text-xs"
    >
      <span aria-hidden className="shrink-0">
        💼
      </span>
      <span className="text-left">
        Seja um Parceiro • Ganhe R$&nbsp;150/venda
      </span>
    </Link>
  );
}

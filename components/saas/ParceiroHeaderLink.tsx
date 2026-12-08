"use client";

import Link from "next/link";

export function ParceiroHeaderLink() {
  return (
    <Link
      href="/parceiros"
      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] shadow-sm transition hover:bg-[#F5F5F7]"
    >
      Área do Parceiro
    </Link>
  );
}

"use client";

import type { LucideIcon } from "lucide-react";

export function NavIcon3D({
  icon: Icon,
  active = false,
}: {
  icon: LucideIcon;
  active?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-transform group-hover:-translate-y-0.5 ${
        active
          ? "border border-b-white/10 border-x-white/10 border-t border-emerald-300/50 bg-gradient-to-br from-emerald-400/30 via-emerald-500/15 to-teal-900/40 shadow-[0_0_16px_rgba(16,185,129,0.35)]"
          : "border border-b border-white/10 border-x border-white/10 border-t border-white/25 bg-zinc-900 bg-gradient-to-br from-white/12 to-white/[0.02] shadow-[0_4px_10px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.2)]"
      }`}
    >
      <Icon
        className={`h-3.5 w-3.5 ${active ? "text-emerald-100" : "text-white"}`}
        strokeWidth={2.2}
      />
    </span>
  );
}

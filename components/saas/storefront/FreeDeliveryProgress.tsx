"use client";

import { formatBRL } from "@/lib/saas/commerce";

export function FreeDeliveryProgress({
  cartTotal,
  threshold,
  accent,
  className = "",
}: {
  cartTotal: number;
  threshold: number;
  accent?: string;
  className?: string;
}) {
  const safeThreshold = Math.max(1, threshold || 50);
  const progress = Math.min(1, Math.max(0, cartTotal / safeThreshold));
  const remaining = Math.max(0, safeThreshold - cartTotal);
  const unlocked = remaining <= 0.009;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2 text-[12px] font-medium">
        <span className="text-zinc-600">
          {unlocked
            ? "Frete grátis desbloqueado"
            : `Faltam ${formatBRL(remaining)} para Frete Grátis!`}
        </span>
        <span className="tabular-nums text-zinc-400">
          {Math.round(progress * 100)}%
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-100 ring-1 ring-zinc-200/80">
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{
            width: `${progress * 100}%`,
            background:
              accent ||
              "linear-gradient(90deg, var(--niche-primary, #DC2626), var(--niche-accent, #F59E0B))",
          }}
        />
      </div>
    </div>
  );
}

/** Tiny cart icon pulse when items are added. */
export function cartPulseClass(active: boolean): string {
  return active ? "storefront-cart-pulse" : "";
}

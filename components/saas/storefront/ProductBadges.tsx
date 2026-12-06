"use client";

import {
  PRODUCT_BADGE_LABEL,
  resolveProductBadge,
  type ProductBadgeKind,
} from "@/lib/saas/niche-themes";

const STYLES: Record<ProductBadgeKind, string> = {
  mais_pedido:
    "bg-[var(--niche-primary,#DC2626)] text-white shadow-sm ring-1 ring-black/10",
  favorito:
    "bg-amber-500 text-white shadow-sm ring-1 ring-amber-600/30",
  sai_rapido:
    "bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-700/30",
};

export function ProductBadgePill({
  destaque,
  badge,
  index,
  categoria,
  className = "",
}: {
  destaque?: boolean;
  badge?: string | null;
  index?: number;
  categoria?: string;
  className?: string;
}) {
  const kind = resolveProductBadge({ destaque, badge, index, categoria });
  if (!kind) return null;
  return (
    <span
      className={`absolute left-2.5 top-2.5 z-10 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${STYLES[kind]} ${className}`}
    >
      {PRODUCT_BADGE_LABEL[kind]}
    </span>
  );
}

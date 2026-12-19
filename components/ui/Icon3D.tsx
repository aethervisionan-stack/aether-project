"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type Icon3DVariant = "emerald" | "amber" | "neutral";
export type Icon3DSize = "sm" | "md" | "lg";

const SIZE_BOX: Record<Icon3DSize, string> = {
  sm: "h-6 w-6 rounded-md",
  md: "h-7 w-7 rounded-lg",
  lg: "h-9 w-9 rounded-xl",
};

const SIZE_ICON: Record<Icon3DSize, string> = {
  sm: "h-3 w-3",
  md: "h-3.5 w-3.5",
  lg: "h-4 w-4",
};

export function Icon3D({
  icon: Icon,
  active = false,
  variant = "neutral",
  size = "md",
}: {
  icon: LucideIcon;
  active?: boolean;
  variant?: Icon3DVariant;
  size?: Icon3DSize;
}) {
  const tone = active || variant === "emerald" ? "emerald" : variant;
  const skin =
    tone === "emerald"
      ? "border-t border-emerald-300/50 border-x border-b border-white/10 bg-gradient-to-b from-emerald-400/35 via-emerald-500/15 to-teal-950/50 shadow-[0_4px_18px_rgba(16,185,129,0.35),inset_0_1px_1px_rgba(255,255,255,0.35)]"
      : tone === "amber"
        ? "border-t border-amber-300/45 border-x border-b border-white/10 bg-gradient-to-b from-amber-400/30 via-amber-500/10 to-amber-950/40 shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.25)]"
        : "border-t border-white/30 border-x border-b border-white/10 bg-gradient-to-b from-white/[0.14] via-white/[0.04] to-black/40 shadow-[0_6px_14px_rgba(0,0,0,0.45),inset_0_1px_1px_rgba(255,255,255,0.25)]";

  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5 ${SIZE_BOX[size]} ${skin}`}
    >
      <Icon
        className={`${SIZE_ICON[size]} ${
          tone === "emerald"
            ? "text-emerald-50"
            : tone === "amber"
              ? "text-amber-50"
              : "text-white"
        }`}
        strokeWidth={2.2}
      />
    </span>
  );
}

export function Icon3DText({
  icon,
  children,
  active,
  variant,
  size = "sm",
}: {
  icon: LucideIcon;
  children: ReactNode;
  active?: boolean;
  variant?: Icon3DVariant;
  size?: Icon3DSize;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <Icon3D icon={icon} active={active} variant={variant} size={size} />
      <span>{children}</span>
    </span>
  );
}

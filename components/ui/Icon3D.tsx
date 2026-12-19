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
      ? "border border-emerald-500/25 border-t-emerald-400/35 bg-gradient-to-b from-emerald-950/60 to-[#090D0C] shadow-[0_4px_14px_rgba(16,185,129,0.12)]"
      : tone === "amber"
        ? "border border-amber-500/20 border-t-amber-400/30 bg-gradient-to-b from-amber-950/50 to-[#0B0A09] shadow-[0_4px_10px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)]"
        : "border border-white/[0.08] border-t-white/[0.15] bg-[#0B0F0E] bg-gradient-to-b from-zinc-800/40 to-zinc-950/90 shadow-[0_4px_10px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.08)]";

  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5 ${SIZE_BOX[size]} ${skin}`}
    >
      <Icon
        className={`${SIZE_ICON[size]} ${
          tone === "emerald"
            ? "text-emerald-400"
            : tone === "amber"
              ? "text-amber-400"
              : "text-zinc-300"
        }`}
        strokeWidth={1.5}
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

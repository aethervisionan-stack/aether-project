"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type Icon3DVariant = "emerald" | "amber" | "neutral";
export type Icon3DSize = "sm" | "md" | "lg";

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
  const color =
    tone === "emerald"
      ? "text-emerald-400"
      : tone === "amber"
        ? "text-amber-400"
        : "text-zinc-400";
  const glyph = (
    <Icon
      aria-hidden
      className={`h-4 w-4 shrink-0 stroke-[1.75] ${color}`}
      strokeWidth={1.75}
    />
  );

  if (size === "lg") {
    return (
      <span
        aria-hidden
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03]"
      >
        {glyph}
      </span>
    );
  }

  return glyph;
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

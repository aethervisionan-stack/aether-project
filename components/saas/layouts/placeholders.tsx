"use client";

import { ImageIcon, Package } from "lucide-react";

/** Elegant palette gradient when no photo was uploaded — never breaks layout. */
export function MediaPlaceholder({
  primary,
  secondary,
  label,
  initials,
  className = "",
  variant = "hero",
}: {
  primary: string;
  secondary: string;
  label?: string;
  initials?: string;
  className?: string;
  variant?: "hero" | "logo" | "product" | "gallery";
}) {
  const isLogo = variant === "logo";
  const isProduct = variant === "product";

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${
        isLogo ? "rounded-xl" : isProduct ? "rounded-none" : "rounded-2xl"
      } ${className}`}
      style={{
        background: `linear-gradient(135deg, ${primary} 0%, ${secondary} 55%, ${primary} 100%)`,
      }}
      aria-hidden={!label}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          background:
            "radial-gradient(circle at 30% 25%, rgba(255,255,255,0.45), transparent 55%)",
        }}
      />
      {isLogo && initials ? (
        <span className="relative text-sm font-bold tracking-wide text-white">
          {initials.slice(0, 2).toUpperCase()}
        </span>
      ) : isProduct ? (
        <Package className="relative size-8 text-white/85" strokeWidth={1.5} />
      ) : (
        <div className="relative flex flex-col items-center gap-2 px-4 text-center">
          <ImageIcon className="size-7 text-white/85" strokeWidth={1.5} />
          {label ? (
            <span className="max-w-[14rem] text-xs font-medium text-white/90">
              {label}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

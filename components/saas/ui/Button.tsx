"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

export type AppleButtonVariant =
  | "primary"
  | "blue"
  | "ghost"
  | "light"
  | "danger";

const VARIANTS: Record<AppleButtonVariant, string> = {
  primary:
    "bg-[#1D1D1F] text-white hover:bg-black focus-visible:ring-[#1D1D1F]/20",
  blue: "bg-[#0071E3] text-white hover:bg-[#0077ED] focus-visible:ring-[#0071E3]/25",
  ghost:
    "border border-black/10 bg-white text-[#1D1D1F] hover:bg-[#F5F5F7] focus-visible:ring-[#0071E3]/20",
  light:
    "bg-white text-[#1D1D1F] hover:bg-white/90 focus-visible:ring-white/40",
  danger:
    "bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600/25",
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: AppleButtonVariant;
  fullWidth?: boolean;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  fullWidth = false,
  className = "",
  children,
  type = "button",
  ...rest
}: Props) {
  return (
    <button
      type={type}
      className={`apple-btn inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 ${
        VARIANTS[variant]
      } ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

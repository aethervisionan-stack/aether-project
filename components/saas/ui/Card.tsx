import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  className?: string;
  padding?: boolean;
  elevated?: boolean;
  selected?: boolean;
};

export function Card({
  children,
  className = "",
  padding = true,
  elevated = false,
  selected = false,
}: Props) {
  return (
    <div
      className={`apple-card rounded-3xl border bg-white transition-all duration-200 ${
        selected
          ? "border-[#0071E3] shadow-[0_0_0_1px_#0071E3] ring-1 ring-[#0071E3]/30"
          : "border-black/5"
      } ${
        elevated
          ? "shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
          : "shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
      } ${padding ? "p-6 sm:p-8" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

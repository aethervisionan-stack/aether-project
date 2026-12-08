import type { HTMLAttributes, ReactNode } from "react";

export type AppleBadgeTone =
  | "neutral"
  | "blue"
  | "success"
  | "warning"
  | "dark";

const TONES: Record<AppleBadgeTone, string> = {
  neutral: "bg-[#F5F5F7] text-[#6E6E73]",
  blue: "bg-[#0071E3]/10 text-[#0071E3] ring-1 ring-[#0071E3]/20",
  success: "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20",
  warning: "bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/20",
  dark: "bg-[#1D1D1F] text-white",
};

type Props = HTMLAttributes<HTMLSpanElement> & {
  children: ReactNode;
  tone?: AppleBadgeTone;
  dot?: boolean;
};

export function Badge({
  children,
  tone = "neutral",
  dot = false,
  className = "",
  ...rest
}: Props) {
  return (
    <span
      className={`apple-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold tracking-tight ${TONES[tone]} ${className}`}
      {...rest}
    >
      {dot ? (
        <span
          className={`size-1.5 rounded-full ${
            tone === "success"
              ? "bg-emerald-500"
              : tone === "blue"
                ? "bg-[#0071E3]"
                : tone === "warning"
                  ? "bg-amber-500"
                  : "bg-[#6E6E73]"
          }`}
          aria-hidden
        />
      ) : null}
      {children}
    </span>
  );
}

import type { LucideIcon } from "lucide-react";

export type VibrantIconTheme =
  | "emerald"
  | "violet"
  | "sky"
  | "amber"
  | "rose"
  | "zinc";

const THEMES: Record<
  VibrantIconTheme,
  { capsule: string; shadow: string }
> = {
  emerald: {
    capsule:
      "bg-gradient-to-br from-emerald-300/95 via-emerald-500 to-teal-700 text-white",
    shadow: "shadow-[0_10px_24px_-8px_rgba(16,185,129,0.55)]",
  },
  violet: {
    capsule:
      "bg-gradient-to-br from-violet-300/95 via-violet-500 to-purple-700 text-white",
    shadow: "shadow-[0_10px_24px_-8px_rgba(139,92,246,0.55)]",
  },
  sky: {
    capsule:
      "bg-gradient-to-br from-sky-300/95 via-sky-500 to-blue-700 text-white",
    shadow: "shadow-[0_10px_24px_-8px_rgba(14,165,233,0.55)]",
  },
  amber: {
    capsule:
      "bg-gradient-to-br from-amber-200/95 via-amber-400 to-orange-600 text-white",
    shadow: "shadow-[0_10px_24px_-8px_rgba(245,158,11,0.55)]",
  },
  rose: {
    capsule:
      "bg-gradient-to-br from-rose-300/95 via-rose-500 to-pink-700 text-white",
    shadow: "shadow-[0_10px_24px_-8px_rgba(244,63,94,0.5)]",
  },
  zinc: {
    capsule:
      "bg-gradient-to-br from-zinc-200/95 via-zinc-500 to-zinc-800 text-white",
    shadow: "shadow-[0_10px_24px_-8px_rgba(63,63,70,0.45)]",
  },
};

const SIZES = {
  md: {
    box: "h-12 w-12 rounded-2xl",
    icon: "size-5",
  },
  sm: {
    box: "h-9 w-9 rounded-2xl",
    icon: "size-4",
  },
  xs: {
    box: "h-6 w-6 rounded-xl",
    icon: "size-3",
  },
} as const;

export type VibrantIconBadgeProps = {
  icon: LucideIcon;
  theme?: VibrantIconTheme;
  size?: keyof typeof SIZES;
  className?: string;
};

/**
 * Apple-style glassmorphic gradient icon capsule with hover micro-interaction.
 * Parent should include `group` for group-hover scale/rotate.
 */
export function VibrantIconBadge({
  icon: Icon,
  theme = "emerald",
  size = "md",
  className = "",
}: VibrantIconBadgeProps) {
  const t = THEMES[theme];
  const s = SIZES[size];

  return (
    <span
      className={[
        "inline-flex items-center justify-center",
        "ring-1 ring-inset ring-white/40",
        "backdrop-blur-sm",
        "transition duration-300 will-change-transform",
        "group-hover:scale-110 group-hover:-rotate-3",
        s.box,
        t.capsule,
        t.shadow,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <Icon className={s.icon} strokeWidth={2} aria-hidden />
    </span>
  );
}

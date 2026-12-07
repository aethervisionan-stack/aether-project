"use client";

import { Crown, Gem, Hexagon, Leaf, Medal, Shield, Star } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  vipBannerStyle,
  vipMeshTheme,
  type VipNivel,
  type VipNivelId,
} from "@/lib/saas/afiliados";

const ICON_BY_KEY: Record<
  ReturnType<typeof vipBannerStyle>["icon"],
  LucideIcon
> = {
  hexagon: Hexagon,
  shield: Shield,
  medal: Medal,
  star: Star,
  gem: Gem,
  leaf: Leaf,
  crown: Crown,
};

function resolveId(nivel: VipNivelId | number | Pick<VipNivel, "id">): VipNivelId {
  if (typeof nivel === "number") {
    return Math.min(7, Math.max(1, Math.round(nivel))) as VipNivelId;
  }
  if (typeof nivel === "object" && nivel && "id" in nivel) {
    return Math.min(7, Math.max(1, Math.round(Number(nivel.id) || 1))) as VipNivelId;
  }
  return 1;
}

type EvolutionProps = {
  nivel: VipNivelId | number | Pick<VipNivel, "id" | "nome" | "metal">;
  className?: string;
  compact?: boolean;
  /**
   * mesh = executive profile card only.
   * header / chat / badge = discreet pills (no full mesh panel).
   */
  variant?: "badge" | "header" | "chat" | "mesh";
  onClick?: () => void;
};

/**
 * VIP 1–7 badge.
 * Perfil / Ranking / header / chat use discreet pills (`badge` / `header` / `chat`).
 * `mesh` kept for rare executive surfaces — prefer pills on /parceiros.
 */
export function VipEvolutionBadge({
  nivel,
  className = "",
  compact = false,
  variant = "badge",
  onClick,
}: EvolutionProps) {
  const id = resolveId(nivel);
  const style = vipBannerStyle(id);
  const mesh = vipMeshTheme(id);
  const Icon = ICON_BY_KEY[style.icon];
  const metal =
    typeof nivel === "object" && nivel && "metal" in nivel
      ? String(nivel.metal || style.label)
      : style.label;

  if (variant === "mesh") {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl ${
          compact ? "px-4 py-3" : "px-5 py-5 sm:px-6 sm:py-6"
        } ${className}`}
        style={{ background: mesh.gradient }}
        role="img"
        aria-label={`VIP ${id} · ${metal}`}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.55]"
          style={{ backgroundImage: mesh.meshCss }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 80% at 100% 0%, rgba(255,255,255,0.2), transparent 55%)",
          }}
        />
        <div className="relative flex items-center gap-3 sm:gap-4">
          <div
            className={`flex shrink-0 items-center justify-center rounded-full ${
              compact ? "size-9" : "size-11 sm:size-12"
            }`}
            style={{
              background: "rgba(255,255,255,0.16)",
              color: style.textOnBanner,
              boxShadow: `inset 0 0 0 1px ${style.accentSoft}`,
            }}
          >
            <Icon
              className={compact ? "size-4" : "size-5 sm:size-[1.35rem]"}
              strokeWidth={1.6}
              aria-hidden
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <p
                className={`font-semibold tracking-tight ${
                  compact ? "text-[15px]" : "text-[17px] sm:text-[19px]"
                }`}
                style={{ color: style.textOnBanner }}
              >
                VIP {id}
              </p>
              <span
                className="text-[12px] font-medium tracking-wide"
                style={{ color: style.mutedOnBanner }}
              >
                {style.label}
              </span>
            </div>
            {!compact ? (
              <p
                className="mt-0.5 truncate text-[12px] sm:text-[13px]"
                style={{ color: style.mutedOnBanner }}
              >
                {metal} · perfil executivo
              </p>
            ) : null}
          </div>
          <div
            className={`flex shrink-0 items-center justify-center rounded-full font-semibold tabular-nums ${
              compact ? "size-8 text-[12px]" : "size-10 text-[14px] sm:size-11 sm:text-[15px]"
            }`}
            style={
              id === 3 || id === 4 || id === 5
                ? { background: "rgba(24,24,27,0.88)", color: "#FAFAFA" }
                : { background: "rgba(255,255,255,0.92)", color: style.accent }
            }
            aria-hidden
          >
            {id}
          </div>
        </div>
      </div>
    );
  }

  // Discreet pill — header / chat / badge (no mesh panel, no glow)
  const sm = variant === "chat" || compact || variant === "header";
  const pill = (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-zinc-200/90 bg-white font-semibold tracking-wide text-zinc-800 shadow-sm ${
        sm ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      } ${className}`}
      title={`VIP ${id} · ${style.label}`}
      aria-label={`VIP ${id} · ${style.label}`}
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full ${
          sm ? "size-3.5" : "size-4"
        }`}
        style={{ background: style.accent, color: "#FAFAFA" }}
        aria-hidden
      >
        <Icon className={sm ? "size-2" : "size-2.5"} strokeWidth={2.25} />
      </span>
      <span>VIP {id}</span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex rounded-full transition hover:opacity-90"
        aria-label={`VIP ${id} · ${style.label}`}
      >
        {pill}
      </button>
    );
  }

  return pill;
}

export default VipEvolutionBadge;

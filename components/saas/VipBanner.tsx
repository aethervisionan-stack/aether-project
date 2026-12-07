"use client";

import { Crown, Gem, Hexagon, Leaf, Medal, Shield, Star } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  vipBannerStyle,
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

function vipDisplayName(nivel: Pick<VipNivel, "id" | "nome"> | { id: VipNivelId }): string {
  const nome = "nome" in nivel ? nivel.nome : undefined;
  if (nome && /^VIP\s*\d$/i.test(nome)) return nome;
  return `VIP ${nivel.id}`;
}

type BannerProps = {
  nivel: Pick<VipNivel, "id" | "nome" | "metal"> | VipNivelId;
  className?: string;
  compact?: boolean;
};

/** Full-width distinctive VIP banner (perfil) or compact strip. */
export function VipBanner({ nivel, className = "", compact = false }: BannerProps) {
  const id =
    typeof nivel === "number" ? nivel : (nivel.id as VipNivelId);
  const meta =
    typeof nivel === "number"
      ? { id, nome: `VIP ${id}`, metal: vipBannerStyle(id).label }
      : nivel;
  const style = vipBannerStyle(id);
  const Icon = ICON_BY_KEY[style.icon];

  return (
    <div
      className={`relative overflow-hidden rounded-2xl ${
        compact ? "px-4 py-3" : "px-5 py-5 sm:px-6 sm:py-6"
      } ${className}`}
      style={{ background: style.gradient }}
      role="img"
      aria-label={`${vipDisplayName(meta)} · ${style.label}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(ellipse 70% 80% at 100% 0%, rgba(255,255,255,0.22), transparent 55%)",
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
              {vipDisplayName(meta)}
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
              {meta.metal}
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

type BadgeProps = {
  nivel: VipNivelId | number;
  className?: string;
  showLabel?: boolean;
  size?: "sm" | "md";
};

/** Compact crown/star chip with level number + accent — header & chat. */
export function VipLevelBadge({
  nivel,
  className = "",
  showLabel = true,
  size = "sm",
}: BadgeProps) {
  const id = Math.min(7, Math.max(1, Math.round(Number(nivel) || 1)) as VipNivelId);
  const style = vipBannerStyle(id);
  const Icon = ICON_BY_KEY[style.icon];
  const sm = size === "sm";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold tracking-wide text-white ${
        sm ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      } ${className}`}
      style={{ background: style.accent }}
      title={`VIP ${id} · ${style.label}`}
    >
      <Icon
        className={sm ? "size-2.5" : "size-3"}
        strokeWidth={2}
        aria-hidden
      />
      {showLabel ? <span>VIP {id}</span> : <span className="tabular-nums">{id}</span>}
    </span>
  );
}

type HeaderIconProps = {
  nivel: VipNivelId | number;
  className?: string;
  onClick?: () => void;
};

/** Header VIP icon: accent ring + icon + level number. */
export function VipHeaderIcon({
  nivel,
  className = "",
  onClick,
}: HeaderIconProps) {
  const id = Math.min(7, Math.max(1, Math.round(Number(nivel) || 1)) as VipNivelId);
  const style = vipBannerStyle(id);
  const Icon = ICON_BY_KEY[style.icon];
  const sharedClass = `relative inline-flex size-8 items-center justify-center rounded-full text-white transition hover:opacity-90 ${className}`;
  const sharedStyle = {
    background: style.gradient,
    boxShadow: `0 0 0 1.5px ${style.accentSoft}, 0 1px 2px rgba(0,0,0,0.08)`,
  } as const;
  const inner = (
    <>
      <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
      <span
        className="absolute -bottom-0.5 -right-0.5 flex size-3.5 items-center justify-center rounded-full text-[8px] font-bold tabular-nums leading-none text-white ring-1 ring-white"
        style={{ background: style.accent }}
      >
        {id}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={`VIP ${id} · ${style.label}`}
        title={`VIP ${id} · ${style.label}`}
        className={sharedClass}
        style={sharedStyle}
      >
        {inner}
      </button>
    );
  }

  return (
    <span
      aria-label={`VIP ${id} · ${style.label}`}
      title={`VIP ${id} · ${style.label}`}
      className={sharedClass}
      style={sharedStyle}
    >
      {inner}
    </span>
  );
}

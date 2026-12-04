"use client";

import { buildHeroBanner } from "@/lib/saas/hero-banner";

type HeroBannerProps = {
  primary: string;
  secondary: string;
  fundo?: string;
  nichoOrDescricao?: string;
  photoUrl?: string | null;
  title?: string;
  subtitle?: string;
  className?: string;
  aspectClassName?: string;
};

/** Full-bleed hero plane: photo with palette wash, or niche-tuned gradient. */
export function HeroBanner({
  primary,
  secondary,
  fundo,
  nichoOrDescricao = "",
  photoUrl,
  title,
  subtitle,
  className = "",
  aspectClassName = "aspect-[16/9]",
}: HeroBannerProps) {
  const banner = buildHeroBanner(
    primary,
    secondary,
    nichoOrDescricao,
    fundo,
  );

  return (
    <div
      className={`relative overflow-hidden ${aspectClassName} ${className}`}
      role={title ? "img" : undefined}
      aria-label={title || banner.label}
    >
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photoUrl}
          alt=""
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{ background: banner.gradient }}
        />
      )}
      <div
        className="absolute inset-0"
        style={{
          background: photoUrl
            ? `linear-gradient(135deg, ${primary}99 0%, ${secondary}66 45%, transparent 75%), ${banner.overlay}`
            : banner.overlay,
        }}
      />
      {(title || subtitle) && (
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
          {title ? (
            <p className="text-sm font-semibold text-white drop-shadow-sm sm:text-base">
              {title}
            </p>
          ) : null}
          {subtitle ? (
            <p className="mt-1 text-xs text-white/85 drop-shadow-sm sm:text-sm">
              {subtitle}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

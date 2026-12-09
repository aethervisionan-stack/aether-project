"use client";

import { useEffect, useState } from "react";

type ConnectionLike = {
  saveData?: boolean;
  effectiveType?: string;
};

function prefersStaticMedia(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    )?.matches;
    if (reduced) return true;
    const nav = navigator as Navigator & {
      connection?: ConnectionLike;
      mozConnection?: ConnectionLike;
      webkitConnection?: ConnectionLike;
    };
    const conn =
      nav.connection || nav.mozConnection || nav.webkitConnection;
    if (conn?.saveData) return true;
    const type = String(conn?.effectiveType || "").toLowerCase();
    if (type === "slow-2g" || type === "2g") return true;
  } catch {
    /* ignore */
  }
  return false;
}

type DemoMotionBackdropProps = {
  videoUrl: string;
  posterUrl: string;
  still4kUrl: string;
  alt: string;
  className?: string;
  /** Overlay darkness 0–1 (default 0.42) */
  overlay?: number;
  /** Eager load for above-the-fold phone hero */
  eager?: boolean;
};

/**
 * Niche HD motion plate: muted looping MP4 with dark overlay.
 * Falls back to 4K still on Save-Data / 2g / reduced-motion / video error.
 */
export function DemoMotionBackdrop({
  videoUrl,
  posterUrl,
  still4kUrl,
  alt,
  className = "h-full w-full object-cover",
  overlay = 0.42,
  eager = false,
}: DemoMotionBackdropProps) {
  const [useStatic, setUseStatic] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setUseStatic(prefersStaticMedia());
  }, []);

  const showVideo = Boolean(videoUrl) && !useStatic && !failed;
  const stillSrc = still4kUrl || posterUrl;

  return (
    <div className="absolute inset-0 overflow-hidden bg-zinc-900">
      {showVideo ? (
        <video
          className={className}
          src={videoUrl}
          poster={posterUrl || stillSrc}
          autoPlay
          muted
          loop
          playsInline
          preload={eager ? "auto" : "metadata"}
          aria-label={alt}
          onError={() => setFailed(true)}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={stillSrc}
          alt={alt}
          className={`${className} motion-safe:animate-[previa-kenburns_18s_ease-in-out_infinite_alternate]`}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
        />
      )}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `linear-gradient(180deg, rgba(9,9,11,${overlay * 0.45}) 0%, rgba(9,9,11,${overlay * 0.55}) 45%, rgba(9,9,11,${Math.min(0.82, overlay + 0.28)}) 100%)`,
        }}
      />
    </div>
  );
}

/** Circular logo badge with soft shadow — HQ mark for cards / phone chrome. */
export function DemoLogoBadge({
  src,
  alt,
  sizeClass = "size-11",
  className = "",
}: {
  src: string;
  alt: string;
  sizeClass?: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={`${sizeClass} shrink-0 rounded-full object-cover shadow-[0_10px_28px_-8px_rgba(0,0,0,0.55)] ring-2 ring-white/80 ${className}`}
      loading="lazy"
      decoding="async"
    />
  );
}

"use client";

import { Pause, Play, Star } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { VitrineLogo } from "@/components/VitrineLogo";
import {
  getNicheTheme,
  isAnimatedMediaUrl,
  isMediaVideoUrl,
  nicheThemeCssVars,
} from "@/lib/saas/niche-themes";
import { nichePhotoFallback } from "@/lib/saas/niche-photos";

type StorefrontHeroProps = {
  nomeEmpresa: string;
  cidade?: string | null;
  subheadline?: string | null;
  nicho?: string | null;
  heroPhotoUrl?: string | null;
  heroVideoUrl?: string | null;
  logoUrl?: string | null;
  nicheLabel?: string | null;
  openBadge?: boolean;
  /** Manual-service niches: atendimento / duração / pagamento local */
  serviceMode?: boolean;
  className?: string;
  minHeightClassName?: string;
  topRightSlot?: ReactNode;
  children?: ReactNode;
};

export function StorefrontHero({
  nomeEmpresa,
  cidade,
  subheadline,
  nicho,
  heroPhotoUrl,
  heroVideoUrl,
  logoUrl,
  nicheLabel,
  openBadge = true,
  serviceMode = false,
  className = "",
  minHeightClassName = "min-h-[72vh] sm:min-h-[78vh] md:min-h-[70vh]",
  topRightSlot,
  children,
}: StorefrontHeroProps) {
  const theme = getNicheTheme(nicho);
  const videoCandidate = String(heroVideoUrl || "").trim();
  const photoCandidate = String(heroPhotoUrl || "").trim();
  const useVideo = Boolean(videoCandidate) && isMediaVideoUrl(videoCandidate);
  const useGif =
    !useVideo &&
    Boolean(videoCandidate) &&
    isAnimatedMediaUrl(videoCandidate);
  const mediaUrl = useVideo || useGif ? videoCandidate : photoCandidate;
  const hasStillPhoto = Boolean(photoCandidate) && !useVideo && !useGif;
  const hasMedia = Boolean(mediaUrl);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [videoFailed, setVideoFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const nicheFallback = nichePhotoFallback(nicho, photoCandidate);
  const [photoUrl, setPhotoUrl] = useState(photoCandidate || nicheFallback);

  useEffect(() => {
    setPhotoUrl(photoCandidate || nichePhotoFallback(nicho, photoCandidate));
    setVideoFailed(false);
    setPhotoFailed(false);
    setPlaying(true);
  }, [photoCandidate, videoCandidate, nicho]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (playing) {
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [playing, useVideo, videoFailed]);

  const showCssFallback = !hasMedia || (useVideo && videoFailed);
  const cidadeLabel = String(cidade || "").trim();

  function togglePlay() {
    setPlaying((p) => !p);
  }

  return (
    <header
      className={`relative isolate overflow-hidden ${className}`}
      style={
        {
          ...nicheThemeCssVars(theme),
        } as CSSProperties
      }
    >
      <div className={`relative w-full ${minHeightClassName}`}>
        {useVideo && !videoFailed ? (
          <video
            ref={videoRef}
            key={videoCandidate}
            className="absolute inset-0 h-full w-full object-cover"
            src={videoCandidate}
            autoPlay
            muted
            loop
            playsInline
            poster={photoCandidate || undefined}
            onError={() => setVideoFailed(true)}
          />
        ) : useGif ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={videoCandidate}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : hasStillPhoto || (hasMedia && !showCssFallback) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoUrl}
            alt={`${nomeEmpresa} — capa`}
            className="absolute inset-0 h-full w-full scale-105 object-cover motion-safe:animate-[previa-kenburns_22s_ease-in-out_infinite_alternate]"
            onError={() => {
              if (photoFailed) return;
              setPhotoFailed(true);
              setPhotoUrl(nichePhotoFallback(nicho, photoUrl));
            }}
          />
        ) : (
          <div
            aria-hidden
            className={`absolute inset-0 ${theme.heroFallbackClass}`}
          />
        )}

        <div
          aria-hidden
          className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/20"
        />
        <div
          aria-hidden
          className="absolute inset-0 opacity-45"
          style={{
            background: `radial-gradient(ellipse at 70% 20%, color-mix(in srgb, ${theme.primary} 40%, transparent), transparent 55%)`,
          }}
        />

        {topRightSlot ? (
          <div className="absolute inset-x-0 top-0 z-20 px-4 pt-4 sm:px-8 lg:px-12">
            <div className="mx-auto flex w-full max-w-6xl justify-end">
              {topRightSlot}
            </div>
          </div>
        ) : null}

        {useVideo && !videoFailed ? (
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? "Pausar banner" : "Reproduzir banner"}
            className="absolute bottom-4 right-4 z-30 inline-flex size-11 items-center justify-center rounded-full border border-white/35 bg-black/45 text-white shadow-lg backdrop-blur-md transition hover:bg-black/60 sm:bottom-6 sm:right-6"
          >
            {playing ? (
              <Pause className="size-4" strokeWidth={2.25} aria-hidden />
            ) : (
              <Play className="size-4" strokeWidth={2.25} aria-hidden />
            )}
          </button>
        ) : null}

        <div className="absolute inset-0 flex flex-col justify-end px-6 pb-12 pt-20 sm:px-10 sm:pb-14 lg:px-16">
          <div className="mx-auto w-full max-w-3xl">
            {openBadge ? (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {serviceMode ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/95 px-2.5 py-1 text-[12px] font-semibold text-white shadow-sm ring-1 ring-emerald-400/40">
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                        <span className="relative inline-flex size-2 rounded-full bg-white" />
                      </span>
                      Atendimento · Com hora marcada
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-[#18181B] shadow-sm">
                      <Star
                        className="size-3.5 fill-amber-400 text-amber-400"
                        aria-hidden
                      />
                      Duração média · 30 min a 1h30
                    </span>
                    <span className="inline-flex items-center rounded-full bg-black/45 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-sm ring-1 ring-white/15">
                      Pagamento · No local via Pix, Cartão ou Dinheiro
                    </span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/95 px-2.5 py-1 text-[12px] font-semibold text-white shadow-sm ring-1 ring-emerald-400/40">
                      <span className="relative flex size-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                        <span className="relative inline-flex size-2 rounded-full bg-white" />
                      </span>
                      Aberto agora · Entrega Rápida
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-[#18181B] shadow-sm">
                      <Star
                        className="size-3.5 fill-amber-400 text-amber-400"
                        aria-hidden
                      />
                      4.9 · Pedido Direto Sem Taxas
                    </span>
                    <span className="inline-flex items-center rounded-full bg-black/45 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-sm ring-1 ring-white/15">
                      Pix · WhatsApp · 25–40 min
                    </span>
                  </>
                )}
              </div>
            ) : null}

            <div className="flex items-end gap-3">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logoUrl}
                  alt={`${nomeEmpresa} logo`}
                  className="size-16 shrink-0 rounded-2xl object-cover shadow-md ring-2 ring-white/70 sm:size-[4.5rem]"
                />
              ) : (
                <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-white/95 px-1.5 shadow-md ring-2 ring-white/70 sm:size-[4.5rem]">
                  <VitrineLogo size="sm" href={false} />
                  <span className="mt-0.5 text-center text-[8px] font-medium leading-tight text-zinc-400">
                    Logo padrão
                  </span>
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-white/70">
                  {nicheLabel || theme.label}
                  {cidadeLabel ? ` · ${cidadeLabel}` : ""}
                </p>
                <h1 className="mt-1 font-[family-name:var(--font-vt-display)] text-[2.35rem] font-semibold leading-[1.05] tracking-tight text-white sm:text-[3.25rem]">
                  {nomeEmpresa}
                </h1>
                {!logoUrl ? (
                  <p className="mt-1 text-[11px] text-white/55">
                    Sem logo da loja — exibindo M Y N E W S T O R E
                  </p>
                ) : null}
              </div>
            </div>
            {subheadline ? (
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/88 sm:text-[17px]">
                {subheadline}
              </p>
            ) : null}
            {children}
          </div>
        </div>
      </div>
    </header>
  );
}

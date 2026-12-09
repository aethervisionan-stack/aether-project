"use client";

import {
  Check,
  Clapperboard,
  Copy,
  Download,
  ImageIcon,
  Loader2,
  Play,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { vt } from "@/components/saas/VitrineShell";
import {
  drawKitReelFrame,
  drawKitStill,
  loadCorsImage,
  pickRecorderMime,
  type KitDrawAssets,
} from "@/lib/saas/kit-criativos-canvas";
import {
  KIT_CREATIVES,
  KIT_CTA_URL,
  KIT_FEED_H,
  KIT_FEED_W,
  KIT_FPS,
  KIT_REEL_H,
  KIT_REEL_W,
  KIT_TOTAL_FRAMES,
  kitCaptionFull,
  type KitCreative,
} from "@/lib/saas/kit-criativos-parceiros";

const card = vt.cardFlush;
const titleTight = "tracking-tight text-zinc-900";
const btnGhost = vt.btnGhost;
const btnDark = vt.btnDark;

type BusyKind = "video" | "still1350" | "still1920" | "batch" | null;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function assetsFor(item: KitCreative): Promise<KitDrawAssets> {
  const photoUrl = item.demo.still4kUrl || item.demo.bannerPhotoUrl;
  const photo = await loadCorsImage(photoUrl);
  let logo: HTMLImageElement | null = null;
  try {
    logo = await loadCorsImage(item.demo.logoUrl);
  } catch {
    logo = null;
  }
  return {
    photo,
    logo,
    photoW: photo.naturalWidth || photo.width,
    photoH: photo.naturalHeight || photo.height,
    logoW: logo ? logo.naturalWidth || logo.width : undefined,
    logoH: logo ? logo.naturalHeight || logo.height : undefined,
  };
}

async function recordReel(item: KitCreative): Promise<Blob> {
  const assets = await assetsFor(item);
  const canvas = document.createElement("canvas");
  canvas.width = KIT_REEL_W;
  canvas.height = KIT_REEL_H;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas 2D indisponível");

  const mime = pickRecorderMime();
  const stream = canvas.captureStream(KIT_FPS);
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 8_000_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error("MediaRecorder falhou"));
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mime.split(";")[0] || "video/webm" }));
    };
  });

  recorder.start(100);
  const frameMs = 1000 / KIT_FPS;
  for (let f = 0; f < KIT_TOTAL_FRAMES; f++) {
    drawKitReelFrame(ctx, item, assets, f);
    await new Promise<void>((r) => {
      requestAnimationFrame(() => {
        window.setTimeout(r, frameMs * 0.85);
      });
    });
  }
  // Hold last frame briefly
  await new Promise((r) => window.setTimeout(r, 200));
  recorder.stop();
  stream.getTracks().forEach((t) => t.stop());
  return done;
}

async function stillPng(
  item: KitCreative,
  width: number,
  height: number,
): Promise<Blob> {
  const assets = await assetsFor(item);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas 2D indisponível");
  drawKitStill(ctx, item, assets, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png"),
  );
  if (!blob) throw new Error("Falha ao exportar PNG");
  return blob;
}

export function KitCriativosParceiros() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyKind, setBusyKind] = useState<BusyKind>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string>(KIT_CREATIVES[0]?.id || "");
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewAssets = useRef<Map<string, KitDrawAssets>>(new Map());

  const copyCaption = useCallback(async (item: KitCreative) => {
    const text = kitCaptionFull(item);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(item.id);
      window.setTimeout(() => setCopiedKey((k) => (k === item.id ? null : k)), 1800);
    } catch {
      setError("Não foi possível copiar a legenda.");
    }
  }, []);

  const run = useCallback(
    async (item: KitCreative, kind: Exclude<BusyKind, "batch" | null>) => {
      setError(null);
      setBusyId(item.id);
      setBusyKind(kind);
      try {
        if (kind === "video") {
          const blob = await recordReel(item);
          const ext = blob.type.includes("mp4") ? "mp4" : "webm";
          downloadBlob(blob, `${item.fileStem}-reel-1080x1920.${ext}`);
        } else if (kind === "still1350") {
          const blob = await stillPng(item, KIT_FEED_W, KIT_FEED_H);
          downloadBlob(blob, `${item.fileStem}-foto-1080x1350.png`);
        } else {
          const blob = await stillPng(item, KIT_REEL_W, KIT_REEL_H);
          downloadBlob(blob, `${item.fileStem}-foto-1080x1920.png`);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Falha ao gerar criativo");
      } finally {
        setBusyId(null);
        setBusyKind(null);
      }
    },
    [],
  );

  const generateAll = useCallback(async () => {
    setError(null);
    setBusyKind("batch");
    try {
      for (const item of KIT_CREATIVES) {
        setBusyId(item.id);
        const video = await recordReel(item);
        const ext = video.type.includes("mp4") ? "mp4" : "webm";
        downloadBlob(video, `${item.fileStem}-reel-1080x1920.${ext}`);
        const s1350 = await stillPng(item, KIT_FEED_W, KIT_FEED_H);
        downloadBlob(s1350, `${item.fileStem}-foto-1080x1350.png`);
        const s1920 = await stillPng(item, KIT_REEL_W, KIT_REEL_H);
        downloadBlob(s1920, `${item.fileStem}-foto-1080x1920.png`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha no lote de criativos");
    } finally {
      setBusyId(null);
      setBusyKind(null);
    }
  }, []);

  // Live preview on selected card
  useEffect(() => {
    const item = KIT_CREATIVES.find((c) => c.id === previewId);
    const canvas = previewCanvasRef.current;
    if (!item || !canvas) return;
    let cancelled = false;
    let frame = 0;
    let raf = 0;

    void (async () => {
      try {
        let assets = previewAssets.current.get(item.id);
        if (!assets) {
          assets = await assetsFor(item);
          if (cancelled) return;
          previewAssets.current.set(item.id, assets);
        }
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) return;
        const tick = () => {
          if (cancelled) return;
          drawKitReelFrame(ctx, item, assets!, frame % KIT_TOTAL_FRAMES);
          frame += 1;
          raf = window.setTimeout(() => {
            requestAnimationFrame(tick);
          }, 1000 / 18) as unknown as number;
        };
        tick();
      } catch {
        /* preview optional */
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(raf);
    };
  }, [previewId]);

  const isBusy = busyKind != null;

  return (
    <section className="space-y-6">
      <div className={`${card} p-6 sm:p-8`}>
        <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
          <Clapperboard className="size-3.5" strokeWidth={1.5} aria-hidden />
          Kit pronto · Reels & fotos HD
        </p>
        <h2 className={`mt-1.5 text-[18px] font-semibold ${titleTight}`}>
          Kit de Vídeos & Criativos Prontos
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
          6 demos (Brava, Bella, Kuro, Roxo, Atelier, Vibe) · Reels verticais
          1080×1920 com 4 cenas cinematográficas + CTA{" "}
          <a
            href={KIT_CTA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-zinc-800 underline-offset-2 hover:underline"
          >
            mynewstore.com.br
          </a>{" "}
          (link da bio) · fotos PNG 1080×1350 e 1080×1920 · Canvas + MediaRecorder
          com <code className="text-[12px]">crossOrigin=&quot;anonymous&quot;</code>.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void generateAll()}
            className={btnDark}
          >
            {busyKind === "batch" ? (
              <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Download className="size-4" strokeWidth={1.5} />
            )}
            {busyKind === "batch" ? "Gerando lote…" : "Gerar os 6 kits"}
          </button>
        </div>
        {error ? (
          <p className="mt-3 text-[13px] text-red-600" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-3 sm:grid-cols-2">
          {KIT_CREATIVES.map((item) => {
            const active = previewId === item.id;
            const working = busyId === item.id;
            return (
              <article
                key={item.id}
                className={`${card} flex flex-col gap-4 p-5 sm:p-6 ${
                  active ? "ring-2 ring-[#18181B] ring-offset-2" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => setPreviewId(item.id)}
                  className="text-left"
                >
                  <div className="relative aspect-[9/14] overflow-hidden rounded-xl bg-zinc-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.demo.still4kUrl}
                      alt=""
                      crossOrigin="anonymous"
                      className="h-full w-full object-cover opacity-90"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/70">
                        {item.shortName} · {item.demo.nicheLabel}
                      </p>
                      <h3 className="mt-1 text-[16px] font-semibold text-white">
                        {item.demo.storeName}
                      </h3>
                      <p className="mt-1 text-[12px] text-white/80">{item.hook}</p>
                    </div>
                  </div>
                </button>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void run(item, "video")}
                    className={btnDark}
                  >
                    {working && busyKind === "video" ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <Play className="size-4" strokeWidth={1.5} />
                    )}
                    Reel 1080×1920
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void run(item, "still1350")}
                    className={btnGhost}
                  >
                    {working && busyKind === "still1350" ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <ImageIcon className="size-4" strokeWidth={1.5} />
                    )}
                    PNG 1080×1350
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void run(item, "still1920")}
                    className={btnGhost}
                  >
                    {working && busyKind === "still1920" ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <Download className="size-4" strokeWidth={1.5} />
                    )}
                    PNG 1080×1920
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void copyCaption(item)}
                    className={btnGhost}
                  >
                    {copiedKey === item.id ? (
                      <Check className="size-4" strokeWidth={1.5} />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} />
                    )}
                    {copiedKey === item.id
                      ? "Copiado"
                      : "Copiar Legenda+Hashtags"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <aside className={`${card} sticky top-24 h-fit overflow-hidden p-4`}>
          <p className="text-[12px] font-medium text-zinc-500">
            Pré-visualização Canvas
          </p>
          <canvas
            ref={previewCanvasRef}
            width={KIT_REEL_W}
            height={KIT_REEL_H}
            className="mt-3 w-full rounded-xl bg-zinc-900"
            style={{ aspectRatio: "9 / 16" }}
          />
          <p className="mt-3 text-[12px] leading-relaxed text-zinc-500">
            4 cenas + CTA link da bio. Export usa MediaRecorder (WebM/MP4) com
            imagens Unsplash/logo em CORS anonymous.
          </p>
        </aside>
      </div>
    </section>
  );
}

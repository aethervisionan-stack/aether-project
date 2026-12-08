"use client";

import Link from "next/link";
import { ArrowUpRight, Bike } from "lucide-react";
import { useState } from "react";
import { getNichePhotoPack, nichePhotoFallback } from "@/lib/saas/niche-photos";
import { Badge } from "@/components/saas/ui";

/** Mixkit artisan burger loop — verified 200 video/mp4 */
export const HOME_BURGER_VIDEO_URL =
  "https://assets.mixkit.co/videos/14010/14010-720.mp4";

const DEMO_HREF = "/demo/hamburgueria";

export function HomeBurgerMiniPreview() {
  const pack = getNichePhotoPack("hamburgueria");
  const items = pack.items.slice(0, 3);
  const [selected, setSelected] = useState(items[0]?.key || "");

  return (
    <div className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
      {/* MacBook frame */}
      <div className="relative mx-auto hidden w-full max-w-[30rem] sm:block">
        <div className="overflow-hidden rounded-t-2xl border border-black/10 bg-[#1D1D1F] p-2 shadow-[0_8px_30px_rgb(0,0,0,0.12)]">
          <div className="overflow-hidden rounded-xl bg-white">
            <div className="flex items-center justify-between border-b border-black/5 bg-[#F5F5F7] px-4 py-2.5">
              <div className="flex items-center gap-1.5" aria-hidden>
                <span className="size-2.5 rounded-full bg-[#FF5F57]" />
                <span className="size-2.5 rounded-full bg-[#FEBC2E]" />
                <span className="size-2.5 rounded-full bg-[#28C840]" />
              </div>
              <span className="text-[11px] font-semibold text-[#1D1D1F]">
                Gordo Burguer · loja ao vivo
              </span>
              <Badge tone="success" dot>
                Aberto
              </Badge>
            </div>
            <div className="relative aspect-[16/9] overflow-hidden bg-[#1D1D1F]">
              <video
                className="h-full w-full object-cover"
                src={HOME_BURGER_VIDEO_URL}
                autoPlay
                muted
                loop
                playsInline
                poster={pack.heroUrl}
                aria-label="Hambúrguer artesanal em movimento"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/10"
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80">
                    Cardápio ao vivo
                  </p>
                  <p className="mt-0.5 text-[13px] font-semibold text-white">
                    Pedidos no WhatsApp · Pix na conta
                  </p>
                </div>
                <Link
                  href={DEMO_HREF}
                  className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#1D1D1F] shadow-sm transition hover:bg-white"
                >
                  Abrir
                  <ArrowUpRight className="size-3" strokeWidth={2} aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
        <div className="mx-auto h-3 w-[102%] rounded-b-xl bg-gradient-to-b from-[#D2D2D7] to-[#A1A1A6]" />
        <div className="mx-auto h-1.5 w-[40%] rounded-b-md bg-[#86868B]/80" />
      </div>

      {/* iPhone overlay */}
      <div className="relative z-10 mx-auto mt-6 w-[min(100%,17.5rem)] sm:absolute sm:-bottom-6 sm:right-0 sm:mt-0 sm:w-[13.5rem] lg:-bottom-8 lg:right-[-0.5rem] lg:w-[14.5rem]">
        <div className="rounded-[2.25rem] border border-[#1D1D1F]/90 bg-[#1D1D1F] p-2 shadow-[0_28px_60px_-18px_rgba(29,29,31,0.45)]">
          <div className="overflow-hidden rounded-[1.75rem] bg-white">
            <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-[#1D1D1F]/15" aria-hidden />
            <div className="flex items-center justify-between px-4 py-2.5">
              <span className="text-[11px] font-semibold text-[#1D1D1F]">
                Gordo Burguer
              </span>
              <Badge tone="success" dot className="text-[10px]">
                Aberto
              </Badge>
            </div>

            <div className="relative aspect-[16/10] overflow-hidden bg-[#1D1D1F] sm:aspect-[4/3]">
              <video
                className="h-full w-full object-cover"
                src={HOME_BURGER_VIDEO_URL}
                autoPlay
                muted
                loop
                playsInline
                poster={pack.heroUrl}
                aria-hidden
              />
            </div>

            <div className="space-y-1.5 p-2.5">
              {items.map((item) => {
                const active = selected === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelected(item.key)}
                    className={`flex w-full items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition-all duration-200 ${
                      active
                        ? "border-[#0071E3] bg-[#0071E3]/5 shadow-[0_0_0_1px_#0071E3]"
                        : "border-black/5 bg-[#F5F5F7] hover:border-black/10"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.photoUrl}
                      alt=""
                      className="size-8 shrink-0 rounded-lg object-cover"
                      onError={(e) => {
                        const img = e.currentTarget;
                        const next = nichePhotoFallback(
                          "hamburgueria",
                          img.currentSrc || item.photoUrl,
                        );
                        if (img.src !== next) img.src = next;
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-[#1D1D1F]">
                        {item.label}
                      </p>
                      <p className="text-[10px] text-[#6E6E73]">Pedir no Pix</p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* iOS-style Uber auto-delivery notification */}
            <div className="apple-ios-toast mx-2 mb-2 flex items-start gap-2.5 p-2.5 animate-[storefront-toast-in_0.5s_ease-out]">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#1D1D1F] text-white">
                <Bike className="size-3.5" strokeWidth={1.75} aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E6E73]">
                  Entrega automática
                </p>
                <p className="text-[11px] font-semibold leading-snug text-[#1D1D1F]">
                  Entregador a caminho · 12 min
                </p>
                <p className="mt-0.5 text-[10px] text-[#6E6E73]">
                  Pedido #1842 · pago pelo cliente
                </p>
              </div>
            </div>

            <div className="border-t border-black/5 bg-[#F5F5F7] px-2.5 py-2">
              <Link
                href={DEMO_HREF}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#0071E3] px-3 py-2 text-[11px] font-semibold text-white transition-all duration-200 hover:bg-[#0077ED] active:scale-[0.98]"
              >
                Abrir prévia
                <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DEMO_NICHES } from "@/lib/saas/demo-niches";
import { vt } from "@/components/saas/VitrineShell";
import { DemoLogoBadge } from "@/components/saas/DemoMotionBackdrop";

export function HomeLiveDemos() {
  return (
    <section
      id="demos"
      aria-label="Prévia ao vivo por nicho"
      className="scroll-mt-24 border-b border-zinc-200/70 bg-white"
    >
      <div className={`${vt.container} py-20 sm:py-28`}>
        <div className="mx-auto max-w-3xl text-center">
          <span className={vt.glassBadge}>Experimente antes de decidir</span>
          <h2 className="mt-4 text-[1.45rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.75rem]">
            Abra uma loja real do seu nicho — e edite ao vivo
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[14px] leading-relaxed text-zinc-500">
            Sinta o cardápio, a agenda e o visual HD na pele. Troque fotos e
            textos agora — só depois escolha o plano.
          </p>
        </div>

        <ul className="mx-auto mt-12 grid max-w-6xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_NICHES.map((demo) => {
            const bannerSrc =
              demo.bannerPhotoUrl || demo.still4kUrl || demo.backgroundPosterUrl;
            return (
              <li key={demo.slug} className="h-full">
                <article className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-zinc-200/70 bg-white/90 shadow-[0_18px_50px_-28px_rgba(24,24,27,0.35)] backdrop-blur-sm transition duration-300 hover:-translate-y-1.5 hover:border-zinc-300/90 hover:shadow-[0_28px_60px_-24px_rgba(24,24,27,0.45)]">
                  <div className="relative aspect-[16/10] overflow-hidden bg-zinc-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bannerSrc}
                      alt={`${demo.storeName} — capa 4K`}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.05]"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                    <span className="absolute right-3 top-3 inline-flex items-center rounded-full border border-white/25 bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-md">
                      4K
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <div className="flex items-end gap-3">
                        <DemoLogoBadge
                          src={demo.logoUrl}
                          alt={`Logo ${demo.storeName}`}
                          sizeClass="size-12"
                          className="ring-white/90"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
                            {demo.nicheLabel}
                          </p>
                          <h3 className="mt-1 text-[1.15rem] font-semibold tracking-tight text-white">
                            {demo.storeName}
                          </h3>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-5">
                    <p className="text-[13px] leading-relaxed text-zinc-500">
                      {demo.blurb}
                    </p>
                    <Link
                      href={`/demo/${demo.slug}`}
                      className="mt-auto inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-semibold tracking-tight text-white transition hover:brightness-110"
                      style={{ background: demo.brandColor }}
                    >
                      Quero testar este nicho agora
                      <ArrowUpRight
                        className="size-4"
                        strokeWidth={1.75}
                        aria-hidden
                      />
                    </Link>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

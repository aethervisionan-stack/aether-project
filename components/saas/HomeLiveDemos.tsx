"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  getNichePhotoPack,
  nichePhotoFallback,
} from "@/lib/saas/niche-photos";
import { DEMO_NICHES } from "@/lib/saas/demo-niches";
import { vt } from "@/components/saas/VitrineShell";

export function HomeLiveDemos() {
  return (
    <section
      id="demos"
      aria-label="Prévia ao vivo por nicho"
      className="scroll-mt-24 border-b border-black/5 bg-white"
    >
      <div className={`${vt.container} py-12 sm:py-16`}>
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[12px] font-semibold tracking-tight text-[#6E6E73]">
            Vitrine MyStore
          </p>
          <h2 className="mt-2 text-[1.45rem] font-semibold tracking-tight text-[#1D1D1F] sm:text-[1.75rem]">
            Abra uma loja real do seu nicho — e edite ao vivo
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-[14px] leading-relaxed text-[#6E6E73]">
            Sinta o cardápio, a agenda e o visual HD na pele. Troque fotos e
            textos agora — só depois escolha o plano.
          </p>
        </div>

        <ul className="mx-auto mt-10 grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_NICHES.map((demo) => {
            const pack = getNichePhotoPack(demo.packId);
            return (
              <li key={demo.slug} className="h-full">
                <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-black/5 bg-[#F5F5F7] shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(0,0,0,0.08)]">
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#F5F5F7]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={pack.heroUrl}
                      alt={pack.heroAlt}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04] motion-safe:animate-[previa-kenburns_18s_ease-in-out_infinite_alternate]"
                      onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        const next = nichePhotoFallback(
                          demo.packId,
                          img.currentSrc || pack.heroUrl,
                        );
                        if (img.src !== next) img.src = next;
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
                        {demo.nicheLabel}
                      </p>
                      <h3 className="mt-1 text-[1.2rem] font-semibold tracking-tight text-white">
                        {demo.storeName}
                      </h3>
                      <p className="mt-0.5 text-[13px] text-white/80">
                        {demo.cidade} · cardápio HD
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 bg-white p-5">
                    <p className="text-[13px] leading-relaxed text-[#6E6E73]">
                      {demo.blurb}
                    </p>
                    <Link
                      href={`/demo/${demo.slug}`}
                      className="mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#0071E3] px-5 text-[14px] font-semibold text-white transition-all duration-200 hover:bg-[#0077ED] active:scale-[0.98]"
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

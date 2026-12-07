"use client";

import { Suspense } from "react";
import { SiteGeneratorForm } from "@/components/saas/SiteGeneratorForm";
import { vt } from "@/components/saas/VitrineShell";

/** Partner-facing store builder — moved from Home. */
export function ParceirosMonteEmMinutos() {
  return (
    <section
      id="criar"
      className="scroll-mt-24 border-t border-zinc-200/70 bg-[#FAFAFA]"
    >
      <div className={`${vt.container} space-y-5 py-10 sm:py-12`}>
        <div>
          <h2 className={vt.title}>Monte em minutos</h2>
          <p className={`mt-2 max-w-2xl ${vt.subtitle}`}>
            Digite o nome do negócio — a IA monta site ou loja delivery pronta
            para ativar.
          </p>
        </div>
        <div
          className={`${vt.card} transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(24,24,27,0.12)]`}
        >
          <Suspense
            fallback={
              <div
                className="space-y-4"
                aria-busy="true"
                aria-label="Carregando formulário"
              >
                <div className="h-4 w-40 animate-pulse rounded-full bg-zinc-100" />
                <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
                <div className="h-11 animate-pulse rounded-xl bg-zinc-100" />
                <div className="h-28 animate-pulse rounded-2xl bg-zinc-100" />
              </div>
            }
          >
            <SiteGeneratorForm />
          </Suspense>
        </div>
      </div>
    </section>
  );
}

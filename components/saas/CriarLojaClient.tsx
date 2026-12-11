"use client";

import { Suspense } from "react";
import { CleanCreateWizard } from "@/components/saas/CleanCreateWizard";
import { vt } from "@/components/saas/VitrineShell";

/** Unified Apple-style 3-step store creation for /criar, /criar-loja and /express. */
export function CriarLojaClient() {
  return (
    <Suspense
      fallback={
        <main className={`${vt.main} scroll-mt-24`}>
          <div className="mx-auto max-w-2xl animate-pulse space-y-4">
            <div className="h-8 w-48 rounded-lg bg-zinc-200" />
            <div className="h-4 w-72 rounded bg-zinc-100" />
            <div className="h-64 rounded-3xl border border-zinc-200 bg-white" />
          </div>
        </main>
      }
    >
      <CleanCreateWizard />
    </Suspense>
  );
}

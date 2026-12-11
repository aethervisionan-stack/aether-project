import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { CriarLojaClient } from "@/components/saas/CriarLojaClient";
import { VitrinePageShell } from "@/components/saas/VitrineShell";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: `Criar loja — ${SITE_NAME}`,
  description:
    "Crie sua loja em 3 passos rápidos: negócio, contato e identidade visual — vitrine 4K ao vivo no MYN.",
  alternates: { canonical: "/criar-loja" },
  openGraph: {
    title: `Criar loja — ${SITE_NAME}`,
    url: `${SITE_URL}/criar-loja`,
    siteName: SITE_NAME,
  },
};

export default function CriarLojaPage() {
  return (
    <VitrinePageShell
      fontClassName={`${sans.variable} font-[family-name:var(--font-vt-sans)]`}
      active="criar"
    >
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
      </Suspense>
      <Suspense
        fallback={
          <main className="mx-auto max-w-6xl space-y-8 px-5 py-8 sm:px-8 lg:px-12">
            <div className="h-8 w-56 animate-pulse rounded-full bg-zinc-100" />
            <div className="h-40 animate-pulse rounded-2xl bg-zinc-100" />
          </main>
        }
      >
        <CriarLojaClient />
      </Suspense>
    </VitrinePageShell>
  );
}

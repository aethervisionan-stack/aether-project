import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PreviaPublicClient } from "@/components/saas/PreviaPublicClient";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { loadPreviaBySlug } from "@/lib/saas/previas-server";
import { withContentDefaults } from "@/lib/saas/types";

const display = Newsreader({
  subsets: ["latin"],
  variable: "--font-vt-display",
  display: "swap",
});

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-vt-sans",
  display: "swap",
});

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const site = await loadPreviaBySlug(slug);
  if (!site) {
    return { title: "Prévia · Vitrine" };
  }
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  return {
    title: `Prévia · ${site.nome_empresa}`,
    description:
      content.subheadline ||
      `Prévia demonstrativa de ${site.nome_empresa} montada na Vitrine.`,
    robots: { index: false, follow: false },
  };
}

export default async function PreviaSlugPage({ params }: PageProps) {
  const { slug } = await params;
  const site = await loadPreviaBySlug(slug);
  if (!site) notFound();

  return (
    <div
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} min-h-dvh bg-[#FAFAFA] font-[family-name:var(--font-vt-sans)] text-[#18181B] antialiased`}
    >
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
        <PreviaPublicClient initialSite={site} />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PreviaPublicClient } from "@/components/saas/PreviaPublicClient";
import { AfiliadoRefCapture } from "@/components/saas/AfiliadoRefCapture";
import { loadPreviaBySlug } from "@/lib/saas/previas-server";
import {
  SITE_OG_IMAGE_SIZE,
  resolveSiteShareImage,
} from "@/lib/saas/site-og";
import {
  isActiveStoreStatus,
  localBusinessJsonLdScript,
  storeDescription,
} from "@/lib/saas/store-seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";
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
    return { title: "Prévia · MyNewStore" };
  }
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const active = isActiveStoreStatus(site.status_pagamento);
  const title = active
    ? `${site.nome_empresa} em ${site.cidade}`
    : `Prévia · ${site.nome_empresa} em ${site.cidade}`;
  const description = storeDescription(site);
  const image =
    resolveSiteShareImage({
      imagens_urls: site.imagens_urls,
      conteudo_json: content,
    }) || "/og.jpg";
  const ogImage = {
    url: image,
    width: SITE_OG_IMAGE_SIZE.width,
    height: SITE_OG_IMAGE_SIZE.height,
    alt: `${site.nome_empresa} — ${site.cidade}`,
  };

  return {
    title,
    description,
    robots: active
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      title,
      description,
      locale: "pt_BR",
      type: "website",
      siteName: SITE_NAME,
      images: [ogImage],
      url: `${SITE_URL}/previa/${slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function PreviaSlugPage({ params }: PageProps) {
  const { slug } = await params;
  const site = await loadPreviaBySlug(slug);
  if (!site) notFound();

  const jsonLd = localBusinessJsonLdScript(
    site,
    `${SITE_URL}/previa/${slug}`,
  );

  return (
    <div
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} min-h-dvh overflow-x-hidden bg-[#FAFAFA] font-[family-name:var(--font-vt-sans)] text-[#18181B] antialiased`}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <Suspense fallback={null}>
        <AfiliadoRefCapture />
        <PreviaPublicClient initialSite={site} />
      </Suspense>
    </div>
  );
}

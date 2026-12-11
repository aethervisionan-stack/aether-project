import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PreviewClient } from "@/components/saas/PreviewClient";
import { StorefrontTracking } from "@/components/saas/StorefrontTracking";
import {
  buildStoreMetadata,
  loadSiteByStorefrontSlug,
  localBusinessJsonLdScript,
} from "@/lib/saas/store-seo";
import { resolveStorefrontTrackingIds } from "@/lib/saas/storefront-tracking";
import { SITE_URL } from "@/lib/site";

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
  const site = await loadSiteByStorefrontSlug(slug);
  if (!site) return { title: "Loja" };
  return buildStoreMetadata(site, {
    path: `/loja/${slug}`,
    index: true,
  });
}

export default async function LojaBySlugPage({ params }: PageProps) {
  const { slug } = await params;
  const site = await loadSiteByStorefrontSlug(slug);
  if (!site) notFound();

  const jsonLd = localBusinessJsonLdScript(
    site,
    `${SITE_URL}/loja/${slug}`,
  );
  const tracking = resolveStorefrontTrackingIds({
    meta_pixel_id: site.meta_pixel_id,
    ga4_measurement_id: site.ga4_measurement_id,
    content: site.conteudo_json,
  });

  return (
    <div
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <StorefrontTracking
        metaPixelId={tracking.metaPixelId}
        ga4MeasurementId={tracking.ga4MeasurementId}
      />
      <Suspense fallback={null}>
        <PreviewClient initialSite={site} />
      </Suspense>
    </div>
  );
}

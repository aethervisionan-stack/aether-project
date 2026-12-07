import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PreviewClient } from "@/components/saas/PreviewClient";
import {
  buildStoreMetadata,
  isCustomComBrDomain,
  loadSiteByStorefrontSlug,
  localBusinessJsonLdScript,
} from "@/lib/saas/store-seo";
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

export default async function SiteBySlugPage({ params }: PageProps) {
  const { slug } = await params;
  const site = await loadSiteByStorefrontSlug(slug);
  if (!site) notFound();

  const pageUrl = isCustomComBrDomain(site.dominio)
    ? `https://${String(site.dominio).replace(/^https?:\/\//, "").split("/")[0]}`
    : `${SITE_URL}/loja/${slug}`;

  return (
    <div
      lang="pt-BR"
      className={`${display.variable} ${sans.variable} font-[family-name:var(--font-vt-sans)] antialiased`}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: localBusinessJsonLdScript(site, pageUrl),
        }}
      />
      <Suspense fallback={null}>
        <PreviewClient initialSite={site} />
      </Suspense>
    </div>
  );
}

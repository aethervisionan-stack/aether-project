import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Public crawlers may index the marketing site, demos and storefronts.
 * Private merchant/partner tools stay blocked.
 *
 * Sitemap is pinned to the live Vercel production alias used in Search Console.
 * Override with NEXT_PUBLIC_SITE_URL when the canonical host changes.
 */
export default function robots(): MetadataRoute.Robots {
  const sitemapOrigin =
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ||
    "https://saas-fawn-nine-85.vercel.app";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/loja/", "/demo/", "/parceiros", "/criar", "/criar-loja"],
        disallow: [
          "/painel",
          "/painel/",
          "/api/",
          "/previa/",
          "/preview/",
          "/admin/",
          "/afiliados/",
        ],
      },
    ],
    sitemap: `${sitemapOrigin}/sitemap.xml`,
    host: SITE_URL.replace(/^https?:\/\//, ""),
  };
}

import type { MetadataRoute } from "next";

/**
 * Public crawlers may index the marketing site, demos and storefronts.
 * Private merchant/partner tools stay blocked.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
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
    sitemap: "https://saas-fawn-nine-85.vercel.app/sitemap.xml",
    host: "saas-fawn-nine-85.vercel.app",
  };
}

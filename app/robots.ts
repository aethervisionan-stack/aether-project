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
    sitemap: "https://www.mynewstore.com.br/sitemap.xml",
    host: "www.mynewstore.com.br",
  };
}

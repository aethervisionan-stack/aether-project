import type { MetadataRoute } from "next";
import { demoNicheSlugs } from "@/lib/saas/demo-niches";
import {
  ACTIVE_STORE_STATUSES,
  isCustomComBrDomain,
  storefrontSlugFromDominio,
} from "@/lib/saas/store-seo";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const revalidate = 3600;

/** Canonical crawl host used by Google Search Console for M Y N. */
const SEO_ORIGIN = "https://www.mynewstore.com.br";

/** Public indexable platform routes (never /painel or /api). */
const PLATFORM_ROUTES: {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}[] = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/parceiros", changeFrequency: "weekly", priority: 0.9 },
  { path: "/criar", changeFrequency: "weekly", priority: 0.85 },
  { path: "/criar-loja", changeFrequency: "weekly", priority: 0.85 },
  // /express aliases the express/create flow when present; keep discoverable.
  { path: "/express", changeFrequency: "weekly", priority: 0.8 },
  { path: "/termos", changeFrequency: "yearly", priority: 0.3 },
  { path: "/privacidade", changeFrequency: "yearly", priority: 0.3 },
  { path: "/exclusao-de-dados", changeFrequency: "yearly", priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();

  function push(entry: MetadataRoute.Sitemap[number]) {
    if (seen.has(entry.url)) return;
    seen.add(entry.url);
    entries.push(entry);
  }

  for (const route of PLATFORM_ROUTES) {
    push({
      url: route.path ? `${SEO_ORIGIN}${route.path}` : SEO_ORIGIN,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    });
  }

  for (const nicho of demoNicheSlugs()) {
    push({
      url: `${SEO_ORIGIN}/demo/${nicho}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select("dominio, slug, status_pagamento, updated_at, created_at")
      .in("status_pagamento", [...ACTIVE_STORE_STATUSES])
      .limit(5000);

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        const dominio = String(row.dominio || "").trim();
        const slugCol = String(
          (row as { slug?: string | null }).slug || "",
        ).trim();
        const slug =
          slugCol || (dominio ? storefrontSlugFromDominio(dominio) : "");
        const updatedRaw =
          String((row as { updated_at?: string }).updated_at || "") ||
          String((row as { created_at?: string }).created_at || "");
        const lastModified = updatedRaw ? new Date(updatedRaw) : now;
        const safeLast = Number.isFinite(lastModified.getTime())
          ? lastModified
          : now;

        if (slug) {
          push({
            url: `${SEO_ORIGIN}/loja/${slug}`,
            lastModified: safeLast,
            changeFrequency: "daily",
            priority: 0.9,
          });
        }

        if (dominio) {
          const host = dominio
            .replace(/^https?:\/\//, "")
            .split("/")[0]
            .split(":")[0]
            .toLowerCase();
          if (
            host &&
            (isCustomComBrDomain(dominio) ||
              host.endsWith(".mynewstore.com.br") ||
              host.endsWith(".vitrineapp.com.br"))
          ) {
            push({
              url: `https://${host}`,
              lastModified: safeLast,
              changeFrequency: "daily",
              priority: 0.9,
            });
          }
        }
      }
    }
  } catch {
    // Sitemap must still ship static platform URLs when Supabase is offline.
  }

  return entries;
}

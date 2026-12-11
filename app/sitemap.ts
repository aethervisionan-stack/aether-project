import type { MetadataRoute } from "next";
import { demoNicheSlugs } from "@/lib/saas/demo-niches";
import {
  ACTIVE_STORE_STATUSES,
  isCustomComBrDomain,
  storefrontSlugFromDominio,
} from "@/lib/saas/store-seo";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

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
  { path: "/termos", changeFrequency: "yearly", priority: 0.3 },
  { path: "/privacidade", changeFrequency: "yearly", priority: 0.3 },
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
      url: route.path ? `${SITE_URL}${route.path}` : SITE_URL,
      lastModified: now,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    });
  }

  // Public demos
  for (const nicho of demoNicheSlugs()) {
    push({
      url: `${SITE_URL}/demo/${nicho}`,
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
        const safeLast =
          Number.isFinite(lastModified.getTime()) ? lastModified : now;

        if (slug) {
          push({
            url: `${SITE_URL}/loja/${slug}`,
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
          // Index platform subdomains (slug.mynewstore.com.br) and custom .com.br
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

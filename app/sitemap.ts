import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import {
  ACTIVE_STORE_STATUSES,
  isCustomComBrDomain,
  storefrontSlugFromDominio,
} from "@/lib/saas/store-seo";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/parceiros`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/painel`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sites")
      .select("dominio, status_pagamento")
      .in("status_pagamento", [...ACTIVE_STORE_STATUSES])
      .limit(5000);

    if (error || !Array.isArray(data)) return entries;

    const seen = new Set(entries.map((e) => e.url));

    for (const row of data) {
      const dominio = String(row.dominio || "").trim();
      if (!dominio) continue;

      const slug = storefrontSlugFromDominio(dominio);
      if (slug) {
        const lojaUrl = `${SITE_URL}/loja/${slug}`;
        if (!seen.has(lojaUrl)) {
          seen.add(lojaUrl);
          entries.push({
            url: lojaUrl,
            lastModified,
            changeFrequency: "daily",
            priority: 0.8,
          });
        }
      }

      if (isCustomComBrDomain(dominio)) {
        const host = dominio.replace(/^https?:\/\//, "").split("/")[0];
        const customUrl = `https://${host}`;
        if (!seen.has(customUrl)) {
          seen.add(customUrl);
          entries.push({
            url: customUrl,
            lastModified,
            changeFrequency: "daily",
            priority: 0.85,
          });
        }
      }
    }
  } catch {
    // Sitemap must still ship static platform URLs when Supabase is offline.
  }

  return entries;
}

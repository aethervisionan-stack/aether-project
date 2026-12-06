/** Resolve share/OG image for a store prévia or preview from Supabase content. */

import type { ConteudoSite } from "@/lib/saas/types";

function firstHttpUrl(...candidates: unknown[]): string | null {
  for (const raw of candidates) {
    const url = String(raw || "").trim();
    if (/^https?:\/\//i.test(url)) return url;
  }
  return null;
}

/**
 * Prefer store banner/hero, then imagens_urls, then first dish photo.
 * Declared OG size is always 1200×630 in metadata consumers.
 */
export function resolveSiteShareImage(site: {
  imagens_urls?: string[] | null;
  conteudo_json?: Partial<ConteudoSite> | null;
}): string | null {
  const content = site.conteudo_json || null;
  const hero = firstHttpUrl(content?.hero_photo_url);
  if (hero) return hero;

  if (Array.isArray(site.imagens_urls)) {
    for (const u of site.imagens_urls) {
      const hit = firstHttpUrl(u);
      if (hit) return hit;
    }
  }

  const catalogo = Array.isArray(content?.catalogo) ? content!.catalogo! : [];
  for (const item of catalogo) {
    const hit = firstHttpUrl(
      (item as { imagemUrl?: string; photoUrl?: string }).imagemUrl,
      (item as { imagemUrl?: string; photoUrl?: string }).photoUrl,
    );
    if (hit) return hit;
  }

  return null;
}

export const SITE_OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

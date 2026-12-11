import type { Metadata } from "next";
import {
  inferTipoDominioFromFqdn,
  isReservedPlatformSubdomain,
  LEGACY_PLATFORM_ROOT_DOMAINS,
  matchPlatformRootDomain,
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
  toVitrineappSubdomain,
  VITRINEAPP_ROOT_DOMAIN,
} from "@/lib/saas/domain";

export { storefrontSlugFromDominio };
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export const ACTIVE_STORE_STATUSES = ["ativo", "paid", "pago"] as const;

export function isActiveStoreStatus(status: unknown): boolean {
  const v = String(status || "")
    .trim()
    .toLowerCase();
  return (ACTIVE_STORE_STATUSES as readonly string[]).includes(v);
}

export function isCustomComBrDomain(dominio: string): boolean {
  const host = String(dominio || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
  if (!host || !host.endsWith(".com.br")) return false;
  if (matchPlatformRootDomain(host)) {
    return false;
  }
  return inferTipoDominioFromFqdn(host) === "dominio_proprio";
}

const SITE_STOREFRONT_SELECT =
  "id, nome_empresa, dominio, slug, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento, meta_pixel_id, ga4_measurement_id";

function normalizeSiteRecord(row: SiteRecord): SiteRecord {
  const content = withContentDefaults(row.conteudo_json, {
    cidade: row.cidade,
    estilo: row.estilo,
  });
  const metaFromCol = String(row.meta_pixel_id || "")
    .replace(/\D+/g, "")
    .slice(0, 20);
  const ga4FromCol = String(row.ga4_measurement_id || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .slice(0, 24);
  return {
    ...row,
    imagens_urls: Array.isArray(row.imagens_urls) ? row.imagens_urls : [],
    meta_pixel_id: metaFromCol || content.metaPixelId || "",
    ga4_measurement_id: ga4FromCol || content.ga4MeasurementId || "",
    conteudo_json: {
      ...content,
      metaPixelId: metaFromCol || content.metaPixelId || "",
      ga4MeasurementId: ga4FromCol || content.ga4MeasurementId || "",
    },
  };
}

/** True when no other site owns this free-subdomain slug. */
export async function isStorefrontSlugAvailable(
  slugRaw: string,
  opts?: { excludeSiteId?: string },
): Promise<{
  disponivel: boolean;
  slug: string;
  dominio: string;
  mensagem?: string;
}> {
  const slug = sanitizeDomainSlug(slugRaw);
  const dominio = toVitrineappSubdomain(slug);
  if (!slug || !dominio) {
    return {
      disponivel: false,
      slug: "",
      dominio: "",
      mensagem: "Informe um endereço válido (somente letras e números).",
    };
  }
  if (isReservedPlatformSubdomain(slug)) {
    return {
      disponivel: false,
      slug,
      dominio,
      mensagem: `“${slug}” é reservado pela plataforma. Escolha outro endereço.`,
    };
  }

  try {
    const supabase = getSupabaseAdmin();
    const bySlug = await supabase
      .from("sites")
      .select("id, slug, dominio")
      .eq("slug", slug)
      .limit(5);

    type SiteSlugRow = { id: string; slug?: string | null; dominio?: string | null };
    let rows: SiteSlugRow[] = bySlug.error
      ? []
      : ((bySlug.data || []) as SiteSlugRow[]);

    if (!bySlug.error && rows.length === 0) {
      const candidates = [
        dominio,
        ...LEGACY_PLATFORM_ROOT_DOMAINS.map((root) => `${slug}.${root}`),
      ];
      const byDominio = await supabase
        .from("sites")
        .select("id, slug, dominio")
        .in("dominio", candidates)
        .limit(5);
      if (!byDominio.error) rows = (byDominio.data || []) as SiteSlugRow[];
    }

    // Column may be missing pre-migration — fall back to dominio-only.
    if (bySlug.error) {
      const candidates = [
        dominio,
        ...LEGACY_PLATFORM_ROOT_DOMAINS.map((root) => `${slug}.${root}`),
      ];
      const byDominio = await supabase
        .from("sites")
        .select("id, dominio")
        .in("dominio", candidates)
        .limit(5);
      rows = byDominio.error
        ? []
        : ((byDominio.data || []) as SiteSlugRow[]);
    }

    const exclude = String(opts?.excludeSiteId || "").trim();
    const taken = rows.some((row) => String(row.id) !== exclude);
    if (taken) {
      return {
        disponivel: false,
        slug,
        dominio,
        mensagem: `${dominio} já está em uso. Escolha outro endereço.`,
      };
    }
    return {
      disponivel: true,
      slug,
      dominio,
      mensagem: `${dominio} está disponível.`,
    };
  } catch {
    return {
      disponivel: false,
      slug,
      dominio,
      mensagem:
        "Não foi possível verificar a disponibilidade agora. Tente de novo.",
    };
  }
}

export async function loadSiteByStorefrontSlug(
  slugRaw: string,
): Promise<SiteRecord | null> {
  const slug = sanitizeDomainSlug(slugRaw);
  if (!slug) return null;

  const candidates = [
    `${slug}.${VITRINEAPP_ROOT_DOMAIN}`,
    ...LEGACY_PLATFORM_ROOT_DOMAINS.map((root) => `${slug}.${root}`),
    `${slug}.com.br`,
  ];

  try {
    const supabase = getSupabaseAdmin();

    const bySlug = await supabase
      .from("sites")
      .select(SITE_STOREFRONT_SELECT)
      .eq("slug", slug)
      .limit(1);

    if (!bySlug.error && bySlug.data?.[0]) {
      return normalizeSiteRecord(bySlug.data[0] as SiteRecord);
    }

    // Pre-migration: marketing columns may be missing from the select list.
    if (bySlug.error && /meta_pixel|ga4_measurement|column/i.test(String(bySlug.error.message || ""))) {
      const bySlugFallback = await supabase
        .from("sites")
        .select(
          "id, nome_empresa, dominio, slug, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
        )
        .eq("slug", slug)
        .limit(1);
      if (!bySlugFallback.error && bySlugFallback.data?.[0]) {
        return normalizeSiteRecord(bySlugFallback.data[0] as SiteRecord);
      }
    }

    const { data, error } = await supabase
      .from("sites")
      .select(SITE_STOREFRONT_SELECT)
      .in("dominio", candidates)
      .limit(5);

    // Pre-migration schemas may lack `slug` / marketing cols in the select list.
    if (error) {
      const fallback = await supabase
        .from("sites")
        .select(
          "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
        )
        .in("dominio", candidates)
        .limit(5);
      if (fallback.error || !fallback.data?.length) return null;
      const preferred =
        fallback.data.find((row) => String(row.dominio) === candidates[0]) ||
        fallback.data[0];
      return normalizeSiteRecord(preferred as SiteRecord);
    }

    if (!data?.length) return null;

    const preferred =
      data.find((row) => String(row.dominio) === candidates[0]) || data[0];
    return normalizeSiteRecord(preferred as SiteRecord);
  } catch {
    return null;
  }
}

export function storeDescription(
  site: Pick<SiteRecord, "nome_empresa" | "cidade" | "conteudo_json">,
): string {
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
  });
  return (
    content.subheadline ||
    content.sobreNos ||
    `${site.nome_empresa} em ${site.cidade}. Cardápio digital, pedidos e atendimento local.`
  );
}

export function buildStoreMetadata(
  site: SiteRecord,
  opts?: { path?: string; index?: boolean },
): Metadata {
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const title = `${site.nome_empresa} em ${site.cidade}`;
  const description = storeDescription(site);
  const index = opts?.index ?? isActiveStoreStatus(site.status_pagamento);
  const canonicalPath =
    opts?.path ||
    `/loja/${storefrontSlugFromDominio(site.dominio) || sanitizeDomainSlug(site.nome_empresa)}`;

  return {
    title,
    description,
    robots: index
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      title,
      description,
      locale: "pt_BR",
      type: "website",
      siteName: SITE_NAME,
      url: `${SITE_URL}${canonicalPath}`,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    alternates: {
      canonical: `${SITE_URL}${canonicalPath}`,
    },
    other: {
      "geo.placename": site.cidade,
    },
  };
}

type MenuSchemaItem = {
  "@type": "MenuItem";
  name: string;
  description?: string;
  offers?: {
    "@type": "Offer";
    price: string;
    priceCurrency: "BRL";
  };
};

/** Restaurant / LocalBusiness JSON-LD for public storefronts. */
export function buildLocalBusinessJsonLd(
  site: SiteRecord,
  opts?: { url?: string },
): Record<string, unknown> {
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  }) as ConteudoSite;

  const slug = storefrontSlugFromDominio(site.dominio);
  const pageUrl =
    opts?.url ||
    (isCustomComBrDomain(site.dominio)
      ? `https://${String(site.dominio).replace(/^https?:\/\//, "")}`
      : `${SITE_URL}/loja/${slug}`);

  const phoneDigits = String(site.whatsapp || "").replace(/\D+/g, "");
  const telephone = phoneDigits
    ? phoneDigits.startsWith("55")
      ? `+${phoneDigits}`
      : `+55${phoneDigits}`
    : undefined;

  const addressLocality = String(site.cidade || "")
    .split(",")[0]
    ?.trim();
  const street =
    String(content.enderecoSugestao || "").trim() || undefined;

  const menuItems: MenuSchemaItem[] = (content.catalogo || [])
    .filter((item) => String(item?.nome || "").trim())
    .slice(0, 40)
    .map((item) => {
      const entry: MenuSchemaItem = {
        "@type": "MenuItem",
        name: String(item.nome).trim(),
      };
      const desc = String(item.descricao || "").trim();
      if (desc) entry.description = desc;
      if (typeof item.preco === "number" && Number.isFinite(item.preco)) {
        entry.offers = {
          "@type": "Offer",
          price: item.preco.toFixed(2),
          priceCurrency: "BRL",
        };
      }
      return entry;
    });

  const isFood =
    content.modoPrincipal === "loja" ||
    content.layout_tipo === "ifood-express" ||
    menuItems.length > 0;

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": isFood ? ["Restaurant", "LocalBusiness"] : "LocalBusiness",
    name: site.nome_empresa,
    url: pageUrl,
    description: storeDescription(site),
    ...(telephone ? { telephone } : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: addressLocality || site.cidade,
      addressCountry: "BR",
      ...(street ? { streetAddress: street } : {}),
    },
    areaServed: {
      "@type": "City",
      name: addressLocality || site.cidade,
    },
  };

  if (menuItems.length > 0) {
    jsonLd.hasMenu = {
      "@type": "Menu",
      hasMenuSection: [
        {
          "@type": "MenuSection",
          name: "Cardápio",
          hasMenuItem: menuItems,
        },
      ],
    };
  }

  if (content.horarioFuncionamento) {
    jsonLd.openingHours = content.horarioFuncionamento;
  }

  return jsonLd;
}

export function localBusinessJsonLdScript(site: SiteRecord, url?: string): string {
  return JSON.stringify(buildLocalBusinessJsonLd(site, url ? { url } : undefined));
}

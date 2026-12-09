import type { Metadata } from "next";
import {
  inferTipoDominioFromFqdn,
  LEGACY_PLATFORM_ROOT_DOMAINS,
  matchPlatformRootDomain,
  sanitizeDomainSlug,
  VITRINEAPP_ROOT_DOMAIN,
} from "@/lib/saas/domain";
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

/** Slug used in /loja/[slug] from a persisted FQDN. */
export function storefrontSlugFromDominio(dominio: string): string {
  const host = String(dominio || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
  if (!host) return "";
  const platformRoot = matchPlatformRootDomain(host);
  if (platformRoot && host.endsWith(`.${platformRoot}`)) {
    return sanitizeDomainSlug(host.slice(0, -(platformRoot.length + 1)));
  }
  if (host.endsWith(".com.br")) {
    return sanitizeDomainSlug(host.slice(0, -".com.br".length));
  }
  return sanitizeDomainSlug(host.split(".")[0] || host);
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
    const { data, error } = await supabase
      .from("sites")
      .select(
        "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento",
      )
      .in("dominio", candidates)
      .limit(5);

    if (error || !data?.length) return null;

    const preferred =
      data.find((row) => String(row.dominio) === candidates[0]) || data[0];
    const record = preferred as SiteRecord;
    return {
      ...record,
      imagens_urls: Array.isArray(record.imagens_urls)
        ? record.imagens_urls
        : [],
      conteudo_json: withContentDefaults(record.conteudo_json, {
        cidade: record.cidade,
        estilo: record.estilo,
      }),
    };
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

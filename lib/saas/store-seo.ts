import type { Metadata } from "next";
import {
  inferTipoDominioFromFqdn,
  isReservedPlatformSubdomain,
  matchPlatformRootDomain,
  normalizeRequestHost,
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
  toVitrineappSubdomain,
  VITRINEAPP_ROOT_DOMAIN,
} from "@/lib/saas/domain";

export { storefrontSlugFromDominio };
import {
  quotePostgrestValue,
  storefrontLookupKeys,
} from "@/lib/saas/storefront-routing";
import {
  isBeautyServiceNiche,
  isFoodNiche,
} from "@/lib/saas/niche-photos";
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
      .ilike("slug", slug)
      .limit(5);

    type SiteSlugRow = { id: string; slug?: string | null; dominio?: string | null };
    let rows: SiteSlugRow[] = bySlug.error
      ? []
      : ((bySlug.data || []) as SiteSlugRow[]);

    const dominioFilter = storefrontLookupKeys(slug).dominios
      .map((host) => `dominio.eq.${quotePostgrestValue(host)}`)
      .join(",");

    if (!bySlug.error && rows.length === 0 && dominioFilter) {
      const byDominio = await supabase
        .from("sites")
        .select("id, slug, dominio")
        .or(dominioFilter)
        .limit(5);
      if (!byDominio.error) rows = (byDominio.data || []) as SiteSlugRow[];
    }

    // Column may be missing pre-migration — fall back to dominio-only.
    if (bySlug.error && dominioFilter) {
      const byDominio = await supabase
        .from("sites")
        .select("id, dominio")
        .or(dominioFilter)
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
  const host = normalizeRequestHost(slugRaw);
  const keys = storefrontLookupKeys(slugRaw);
  const slug = keys.slug;
  if (!slug && keys.dominios.length === 0) return null;

  const dominioFilter = keys.dominios
    .map((item) => `dominio.eq.${quotePostgrestValue(item)}`)
    .join(",");

  try {
    const supabase = getSupabaseAdmin();
    const found = await readStorefrontRow(
      supabase,
      slug,
      dominioFilter,
      host.includes("."),
    );
    return found;
  } catch {
    return null;
  }
}

const STOREFRONT_FALLBACK_SELECT =
  "id, nome_empresa, dominio, whatsapp, cidade, estilo, conteudo_json, imagens_urls, status_pagamento";

async function readStorefrontRow(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  slug: string,
  dominioFilter: string,
  preferDominio: boolean,
): Promise<SiteRecord | null> {
  if (preferDominio) {
    const byHost = await findByDominio(supabase, slug, dominioFilter);
    if (byHost) return byHost;
  }

  if (slug) {
    const bySlug = await supabase
      .from("sites")
      .select(SITE_STOREFRONT_SELECT)
      .ilike("slug", slug)
      .limit(1);
    if (!bySlug.error && bySlug.data?.[0]) {
      return normalizeSiteRecord(bySlug.data[0] as SiteRecord);
    }
    if (
      bySlug.error &&
      /meta_pixel|ga4_measurement|column/i.test(String(bySlug.error.message || ""))
    ) {
      const bySlugFallback = await supabase
        .from("sites")
        .select(STOREFRONT_FALLBACK_SELECT)
        .ilike("slug", slug)
        .limit(1);
      if (!bySlugFallback.error && bySlugFallback.data?.[0]) {
        return normalizeSiteRecord(bySlugFallback.data[0] as SiteRecord);
      }
    }
  }

  if (!preferDominio) {
    const byHost = await findByDominio(supabase, slug, dominioFilter);
    if (byHost) return byHost;
  }

  if (!slug) return null;
  const byPrevia = await supabase
    .from("sites")
    .select(STOREFRONT_FALLBACK_SELECT)
    .filter("conteudo_json->>previa_slug", "ilike", slug)
    .limit(1);
  if (!byPrevia.error && byPrevia.data?.[0]) {
    return normalizeSiteRecord(byPrevia.data[0] as SiteRecord);
  }
  return null;
}

async function findByDominio(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  slug: string,
  dominioFilter: string,
): Promise<SiteRecord | null> {
  if (!dominioFilter) return null;
  const byDominio = await supabase
    .from("sites")
    .select(SITE_STOREFRONT_SELECT)
    .or(dominioFilter)
    .limit(5);
  if (!byDominio.error && byDominio.data?.length) {
    return normalizeSiteRecord(
      preferStorefrontRow(byDominio.data as SiteRecord[], slug),
    );
  }
  if (byDominio.error) {
    const fallback = await supabase
      .from("sites")
      .select(STOREFRONT_FALLBACK_SELECT)
      .or(dominioFilter)
      .limit(5);
    if (!fallback.error && fallback.data?.length) {
      return normalizeSiteRecord(
        preferStorefrontRow(fallback.data as SiteRecord[], slug),
      );
    }
  }
  return null;
}

function preferStorefrontRow(rows: SiteRecord[], slug: string): SiteRecord {
  const wanted = `${slug}.${VITRINEAPP_ROOT_DOMAIN}`;
  return (
    rows.find((row) => String(row.dominio || "").toLowerCase() === wanted) ||
    rows.find((row) => String(row.slug || "").toLowerCase() === slug) ||
    rows[0]
  );
}

function cityLabel(cidade: string): string {
  return String(cidade || "")
    .split(",")[0]
    ?.trim() || "sua cidade";
}

function cityStateParts(cidade: string): {
  locality: string;
  region?: string;
} {
  const raw = String(cidade || "").trim();
  if (!raw) return { locality: "Brasil" };
  const parts = raw.split(/[,\-/]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { locality: parts[0], region: parts[parts.length - 1] };
  }
  return { locality: parts[0] || raw };
}

function isManualServiceStore(content: ConteudoSite, nicho: string): boolean {
  if (isBeautyServiceNiche(nicho)) return true;
  if (content.objetivo === "agendamento") return true;
  if (content.modoPrincipal === "site" && !isFoodNiche(nicho)) return true;
  return false;
}

function isFoodStore(content: ConteudoSite, nicho: string): boolean {
  if (isFoodNiche(nicho)) return true;
  if (content.layout_tipo === "ifood-express") return true;
  if (content.modoPrincipal === "loja" && !isBeautyServiceNiche(nicho)) {
    return true;
  }
  return false;
}

/** Absolute logo + 4K/hero banner for OG / Twitter share cards. */
export function storeShareImages(site: SiteRecord): {
  logo?: string;
  banner?: string;
  images: string[];
} {
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const urls = Array.isArray(site.imagens_urls)
    ? site.imagens_urls.map((u) => String(u || "").trim()).filter(Boolean)
    : [];
  const logo = urls[0] || undefined;
  const banner =
    String(content.hero_photo_url || "").trim() ||
    urls[1] ||
    urls.find((u) => u !== logo) ||
    logo ||
    undefined;
  const images = Array.from(
    new Set([banner, logo].filter((u): u is string => Boolean(u))),
  );
  return { logo, banner, images };
}

export function storeDescription(site: SiteRecord): string {
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const cidade = cityLabel(site.cidade);
  const nicho = String(content.nicho || site.conteudo_json?.nicho || "");
  const manual = isManualServiceStore(content, nicho);
  const topItems = (content.catalogo || [])
    .filter((item) => String(item?.nome || "").trim())
    .slice(0, 4)
    .map((item) => String(item.nome).trim());
  const topServices = (content.servicos || [])
    .filter((s) => String(s?.titulo || "").trim())
    .slice(0, 3)
    .map((s) => String(s.titulo).trim());
  const highlights =
    topItems.length > 0
      ? topItems.join(", ")
      : topServices.length > 0
        ? topServices.join(", ")
        : "";
  const address = String(content.enderecoSugestao || "").trim();
  const placeBit = address
    ? `${address}${cidade ? ` · ${cidade}` : ""}`
    : cidade;

  const base =
    content.subheadline?.trim() ||
    content.sobreNos?.trim() ||
    (manual
      ? `${site.nome_empresa} — agendamento online em ${cidade}.`
      : `${site.nome_empresa} — cardápio digital e pedidos online em ${cidade}.`);

  const bits = [base];
  if (highlights) {
    bits.push(
      manual
        ? `Serviços: ${highlights}.`
        : `Destaques: ${highlights}.`,
    );
  }
  if (placeBit) bits.push(placeBit + ".");
  bits.push("Peça rápido pelo WhatsApp com pagamento via Pix.");
  return bits.join(" ").replace(/\s+/g, " ").trim().slice(0, 320);
}

export function buildStoreMetadata(
  site: SiteRecord,
  opts?: { path?: string; index?: boolean },
): Metadata {
  const content = withContentDefaults(site.conteudo_json, {
    cidade: site.cidade,
    estilo: site.estilo,
  });
  const cidade = cityLabel(site.cidade);
  const nicho = String(content.nicho || "");
  const manual = isManualServiceStore(content, nicho);
  const title = manual
    ? `${site.nome_empresa} — Agendamento Online em ${cidade}`
    : `${site.nome_empresa} — Cardápio Digital & Pedidos em ${cidade}`;
  const description = storeDescription(site);
  const index = opts?.index ?? isActiveStoreStatus(site.status_pagamento);
  const slug =
    storefrontSlugFromDominio(site.dominio) ||
    sanitizeDomainSlug(site.nome_empresa);
  const canonicalPath = opts?.path || `/loja/${slug}`;
  const canonicalUrl = isCustomComBrDomain(site.dominio)
    ? `https://${String(site.dominio)
        .replace(/^https?:\/\//, "")
        .split("/")[0]
        .split(":")[0]}`
    : `${SITE_URL}${canonicalPath}`;
  const { images: shareImages, banner } = storeShareImages(site);
  const ogImages =
    shareImages.length > 0
      ? shareImages.map((url) => ({
          url,
          width: 1200,
          height: 630,
          alt: `${site.nome_empresa} — ${cidade}`,
        }))
      : undefined;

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
      siteName: site.nome_empresa || SITE_NAME,
      url: canonicalUrl,
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(banner ? { images: [banner] } : ogImages ? { images: shareImages } : {}),
    },
    alternates: {
      canonical: canonicalUrl,
    },
    other: {
      "geo.placename": cidade,
    },
  };
}

type OfferSchema = {
  "@type": "Offer";
  name: string;
  description?: string;
  price?: string;
  priceCurrency?: "BRL";
  url?: string;
};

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

/** Restaurant / FoodEstablishment / BeautySalon / LocalBusiness JSON-LD. */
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

  const { locality, region } = cityStateParts(site.cidade);
  const street =
    String(content.enderecoSugestao || "").trim() || undefined;
  const nicho = String(content.nicho || "");
  const food = isFoodStore(content, nicho);
  const beauty = isBeautyServiceNiche(nicho) || content.objetivo === "agendamento";
  const { logo, banner, images } = storeShareImages(site);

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

  const offers: OfferSchema[] = [];
  for (const item of content.catalogo || []) {
    const name = String(item?.nome || "").trim();
    if (!name) continue;
    const offer: OfferSchema = {
      "@type": "Offer",
      name,
      url: pageUrl,
    };
    const desc = String(item.descricao || "").trim();
    if (desc) offer.description = desc;
    if (typeof item.preco === "number" && Number.isFinite(item.preco)) {
      offer.price = item.preco.toFixed(2);
      offer.priceCurrency = "BRL";
    }
    offers.push(offer);
    if (offers.length >= 40) break;
  }
  if (offers.length < 40) {
    for (const s of content.servicos || []) {
      const name = String(s?.titulo || "").trim();
      if (!name) continue;
      offers.push({
        "@type": "Offer",
        name,
        description: String(s.descricao || "").trim() || undefined,
        url: pageUrl,
      });
      if (offers.length >= 40) break;
    }
  }

  const schemaType = food
    ? (["Restaurant", "FoodEstablishment", "LocalBusiness"] as const)
    : beauty
      ? (["BeautySalon", "LocalBusiness"] as const)
      : ("LocalBusiness" as const);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": schemaType,
    name: site.nome_empresa,
    url: pageUrl,
    description: storeDescription(site),
    ...(telephone ? { telephone } : {}),
    ...(logo ? { logo, image: images.length > 0 ? images : logo } : banner ? { image: banner } : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: locality,
      addressCountry: "BR",
      ...(region ? { addressRegion: region } : {}),
      ...(street ? { streetAddress: street } : {}),
    },
    areaServed: {
      "@type": "City",
      name: locality,
    },
  };

  if (food && menuItems.length > 0) {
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

  if (offers.length > 0) {
    jsonLd.makesOffer = offers;
  }

  if (content.horarioFuncionamento) {
    jsonLd.openingHours = content.horarioFuncionamento;
  }

  return jsonLd;
}

export function localBusinessJsonLdScript(site: SiteRecord, url?: string): string {
  return JSON.stringify(buildLocalBusinessJsonLd(site, url ? { url } : undefined)).replace(
    /</g,
    "\\u003c",
  );
}

import {
  isReservedSensitiveSlug,
  RESERVED_SENSITIVE_SLUGS,
} from "@/lib/slug-guard";
import { isReservedStoreSlug } from "@/lib/security/slugGuard";

/** Platform free-subdomain apex (stores: slug.mynewstore.com.br). */
export const VITRINEAPP_ROOT_DOMAIN = "mynewstore.com.br";

/** Alias for the official free-subdomain root. */
export const PLATFORM_ROOT_DOMAIN = VITRINEAPP_ROOT_DOMAIN;

/** Legacy free-subdomain hosts still rewritten by middleware / slug helpers. */
export const LEGACY_PLATFORM_ROOT_DOMAINS = ["vitrineapp.com.br"] as const;

const ALL_PLATFORM_ROOT_DOMAINS: readonly string[] = [
  VITRINEAPP_ROOT_DOMAIN,
  ...LEGACY_PLATFORM_ROOT_DOMAINS,
];

/**
 * Platform / product hosts that must never be claimed as a store slug.
 * admin.mynewstore.com.br etc. stay on the SaaS app (no /loja rewrite).
 * Includes anti-phishing sensitive tokens (pix, stripe, gov, …).
 */
export const RESERVED_PLATFORM_SUBDOMAINS = [
  ...new Set([
    "www",
    "app",
    "admin",
    "parceiros",
    "painel",
    "api",
    "suporte",
    "loja",
    ...RESERVED_SENSITIVE_SLUGS,
  ]),
] as const;

export function isReservedPlatformSubdomain(slugRaw: string): boolean {
  return isReservedSensitiveSlug(slugRaw) || isReservedStoreSlug(slugRaw);
}

export type TipoDominio = "subdominio_gratis" | "dominio_proprio";

export function parseTipoDominio(raw: unknown): TipoDominio {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "subdominio_gratis" || v === "subdominio" || v === "gratis") {
    return "subdominio_gratis";
  }
  return "dominio_proprio";
}

/**
 * First host only. Vercel sometimes sends
 * "store.mynewstore.com.br, store.mynewstore.com.br".
 */
export function normalizeRequestHost(hostRaw: string): string {
  const first = String(hostRaw || "").split(",")[0] || "";
  return first
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .replace(/\.$/, "")
    .replace(/:\d+$/, "");
}

export function isPlatformRootDomain(hostRaw: string): boolean {
  const host = normalizeRequestHost(hostRaw);
  return ALL_PLATFORM_ROOT_DOMAINS.some(
    (root) => host === root || host === `www.${root}`,
  );
}

export function matchPlatformRootDomain(hostRaw: string): string | null {
  const host = normalizeRequestHost(hostRaw);
  if (!host) return null;
  for (const root of ALL_PLATFORM_ROOT_DOMAINS) {
    if (host === root || host === `www.${root}`) return root;
    if (host.endsWith(`.${root}`)) return root;
  }
  return null;
}

/** Infer tipo from a stored FQDN when conteudo_json.tipo_dominio is missing. */
export function inferTipoDominioFromFqdn(fqdn: string): TipoDominio {
  const host = String(fqdn || "")
    .trim()
    .toLowerCase();
  if (matchPlatformRootDomain(host) && !isPlatformRootDomain(host)) {
    return "subdominio_gratis";
  }
  return "dominio_proprio";
}

export function isTipoDominio(value: unknown): value is TipoDominio {
  return (
    value === "subdominio_gratis" || value === "dominio_proprio"
  );
}

/** Sanitize domain slug: strip accents/spaces/invalid chars. */
export function sanitizeDomainSlug(value: string): string {
  let cleaned = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  for (const root of ALL_PLATFORM_ROOT_DOMAINS) {
    cleaned = cleaned.replace(
      new RegExp(`\\.${root.replace(/\./g, "\\.")}$`, "i"),
      "",
    );
  }
  return cleaned
    .replace(/\.com\.br$/i, "")
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

/** Full .com.br FQDN from a raw name or slug. */
export function toComBrDomain(value: string): string {
  const slug = sanitizeDomainSlug(value);
  if (!slug) return "";
  return `${slug}.com.br`;
}

/** Free platform subdomain FQDN: slug.mynewstore.com.br */
export function toVitrineappSubdomain(value: string): string {
  const slug = sanitizeDomainSlug(value);
  if (!slug) return "";
  return `${slug}.${VITRINEAPP_ROOT_DOMAIN}`;
}

/** Resolve persisted FQDN from slug + tipo. */
export function resolveDominioFqdn(
  value: string,
  tipo: TipoDominio = "dominio_proprio",
): string {
  if (tipo === "subdominio_gratis") return toVitrineappSubdomain(value);
  return toComBrDomain(value);
}

/**
 * Extract store slug from a Host header when it is *.mynewstore.com.br
 * (or legacy *.vitrineapp.com.br). Never www / apex / bare vercel.app —
 * apex and www stay the platform home.
 */
export function extractVitrineappSubdomainSlug(hostRaw: string): string | null {
  const host = normalizeRequestHost(hostRaw);
  if (!host) return null;
  if (isPlatformRootDomain(host)) return null;
  if (host.endsWith(".vercel.app") && !matchPlatformRootDomain(host)) {
    return null;
  }
  const root = matchPlatformRootDomain(host);
  if (!root) return null;
  const suffix = `.${root}`;
  if (!host.endsWith(suffix)) return null;
  const slug = host.slice(0, -suffix.length);
  if (!slug || slug.includes(".")) return null;
  const clean = sanitizeDomainSlug(slug);
  if (!clean || isReservedPlatformSubdomain(clean)) return null;
  return clean;
}

/** Absolute storefront URL on the free platform subdomain. */
export function platformStorefrontUrl(slugRaw: string): string {
  const fqdn = toVitrineappSubdomain(slugRaw);
  return fqdn ? `https://${fqdn}` : "";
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

const GENERIC_TOKENS = new Set([
  "empresa",
  "negocio",
  "loja",
  "site",
  "minhaloja",
  "meunegocio",
  "minhaempresa",
  "comercio",
  "servicos",
  "oficial",
  "brasil",
  "store",
  "shop",
]);

export function looksGenericDomain(slug: string, nomeEmpresa?: string): boolean {
  const s = sanitizeDomainSlug(slug);
  if (!s) return true;
  if (s.length < 4) return true;
  if (GENERIC_TOKENS.has(s)) return true;
  if (/^(empresa|loja|site|negocio)\d*$/i.test(s)) return true;

  if (nomeEmpresa) {
    const brand = sanitizeDomainSlug(nomeEmpresa);
    if (brand && (s === "empresa" || s === brand.slice(0, 3))) return true;
  }
  return false;
}

/** Suggest stronger .com.br variations when the slug looks weak/generic. */
export function suggestDomainVariations(
  slug: string,
  nomeEmpresa: string,
  cidade: string,
): string[] {
  const brand = sanitizeDomainSlug(nomeEmpresa) || sanitizeDomainSlug(slug);
  const city = sanitizeDomainSlug(cidade.split(",")[0] || "");
  const base = brand || sanitizeDomainSlug(slug) || "suaempresa";

  const ideas = [
    base,
    `${base}oficial`,
    city ? `${base}${city}` : "",
    `${base}br`,
    city ? `${base}em${city}` : "",
    `studio${base}`,
  ]
    .map(sanitizeDomainSlug)
    .filter(Boolean);

  return Array.from(new Set(ideas))
    .filter((d) => d !== sanitizeDomainSlug(slug))
    .slice(0, 4);
}

/** Alternative FQDNs to probe when the desired .com.br is taken. */
export function buildDomainAlternatives(slugOrName: string): string[] {
  const nome = sanitizeDomainSlug(slugOrName);
  if (!nome) return [];
  const candidates = [
    `${nome}oficial.com.br`,
    `${nome}delivery.com.br`,
    `${nome}online.com.br`,
    `meu${nome}.com.br`,
  ];
  // Prefer the first three unique slots, keeping both delivery/online available.
  return Array.from(new Set(candidates)).slice(0, 4);
}

export type DomainCheckResult = {
  disponivel: boolean;
  dominio: string;
  /** Only free alternatives (404 on RDAP), when the desired domain is taken. */
  alternativas?: string[];
  /** Human-readable note for UI / logs. */
  mensagem?: string;
};

export type DominioStatus = "pendente" | "registrando" | "ativo" | "erro";

const RDAP_BASE = "https://rdap.registro.br/domain";

/**
 * Server-side RDAP lookup against Registro.br.
 * 404 → available, 200 → registered, other → treat as unavailable (safe).
 */
export async function checkRdapAvailability(
  dominio: string,
): Promise<"livre" | "registrado" | "erro"> {
  const fqdn = toComBrDomain(dominio);
  if (!fqdn) return "erro";

  try {
    const res = await fetch(`${RDAP_BASE}/${encodeURIComponent(fqdn)}`, {
      method: "GET",
      headers: { Accept: "application/rdap+json, application/json" },
      cache: "no-store",
      // Registro.br occasionally slow; keep wizard responsive.
      signal: AbortSignal.timeout(12_000),
    });
    if (res.status === 404) return "livre";
    if (res.status === 200) return "registrado";
    return "erro";
  } catch {
    return "erro";
  }
}

/** Full domain check: desired name + free alternatives when taken. */
export async function checkComBrDomain(
  desired: string,
): Promise<DomainCheckResult> {
  const dominio = toComBrDomain(desired);
  if (!dominio) {
    return {
      disponivel: false,
      dominio: "",
      mensagem: "Informe um nome válido para o domínio.",
    };
  }

  const status = await checkRdapAvailability(dominio);
  if (status === "livre") {
    return {
      disponivel: true,
      dominio,
      mensagem: `${dominio} está disponível.`,
    };
  }

  if (status === "erro") {
    return {
      disponivel: false,
      dominio,
      alternativas: [],
      mensagem:
        "Não foi possível consultar o Registro.br agora. Tente de novo em instantes.",
    };
  }

  const slug = sanitizeDomainSlug(dominio);
  const candidates = buildDomainAlternatives(slug);
  const free: string[] = [];
  // Check alternatives in parallel; return only free ones.
  const results = await Promise.all(
    candidates.map(async (alt) => ({
      alt,
      status: await checkRdapAvailability(alt),
    })),
  );
  for (const r of results) {
    if (r.status === "livre") free.push(r.alt);
  }

  return {
    disponivel: false,
    dominio,
    alternativas: free.slice(0, 3),
    mensagem: `${dominio} já está registrado.`,
  };
}

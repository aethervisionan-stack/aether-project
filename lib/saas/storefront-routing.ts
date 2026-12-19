import {
  LEGACY_PLATFORM_ROOT_DOMAINS,
  VITRINEAPP_ROOT_DOMAIN,
  extractVitrineappSubdomainSlug,
  isPlatformRootDomain,
  matchPlatformRootDomain,
  normalizeRequestHost,
  sanitizeDomainSlug,
} from "@/lib/saas/domain";

/** PostgREST splits unquoted dots. FQDNs must be quoted inside filters. */
export function quotePostgrestValue(value: string): string {
  if (/[,.()"\\\s]/.test(value)) {
    return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  }
  return value;
}

export function isPassthroughStorePath(pathname: string): boolean {
  return (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/site/") ||
    pathname.startsWith("/loja/") ||
    pathname.startsWith("/entregador") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/robots") ||
    pathname.startsWith("/sitemap") ||
    pathname.startsWith("/og") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/img") ||
    pathname.startsWith("/assets") ||
    pathname.startsWith("/public")
  );
}

function isInfrastructureHost(host: string): boolean {
  if (!host) return true;
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
    return true;
  }
  if (host.endsWith(".vercel.app") && !matchPlatformRootDomain(host)) {
    return true;
  }
  return false;
}

/**
 * Internal path for a published store request.
 * Platform subdomains and linked custom domains both land on /loja/{key}.
 * Returns null when the host should keep the normal MYN app routes.
 */
export function storefrontRewritePath(
  hostRaw: string,
  pathname: string,
): string | null {
  const host = normalizeRequestHost(hostRaw);
  const path = pathname || "/";
  if (!host || isInfrastructureHost(host) || isPlatformRootDomain(host)) {
    return null;
  }
  if (isPassthroughStorePath(path)) return null;

  const slug = extractVitrineappSubdomainSlug(host);
  if (slug) return `/loja/${slug}`;

  // admin.mynewstore.com.br and other reserved labels stay on the app.
  if (matchPlatformRootDomain(host)) return null;
  if (!host.includes(".")) return null;
  return `/loja/${host}`;
}

/** Keys used to find a published store without a logged-in session. */
export function storefrontLookupKeys(slugOrHost: string): {
  slug: string;
  dominios: string[];
} {
  const host = normalizeRequestHost(slugOrHost);
  const slug = sanitizeDomainSlug(host);
  const dominios = new Set<string>();
  if (host.includes(".")) dominios.add(host);
  if (slug) {
    dominios.add(`${slug}.${VITRINEAPP_ROOT_DOMAIN}`);
    for (const root of LEGACY_PLATFORM_ROOT_DOMAINS) {
      dominios.add(`${slug}.${root}`);
    }
    dominios.add(`${slug}.com.br`);
  }
  return { slug, dominios: [...dominios] };
}

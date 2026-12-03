/**
 * Canonical public origin for redirects, webhooks, OG, sitemap.
 * Prefer explicit Vercel Production env; never hardcode an old *.vercel.app domain.
 */

function normalizeOrigin(raw: string): string {
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * Resolve the site base URL for the current deployment.
 * Priority:
 * 1. NEXT_PUBLIC_SITE_URL / NEXT_PUBLIC_APP_URL (custom domain)
 * 2. VERCEL_PROJECT_PRODUCTION_URL when VERCEL_ENV=production
 * 3. Request Host / x-forwarded-* (when provided)
 * 4. VERCEL_URL (preview / deployment URL)
 * 5. Local default (port 3010)
 */
export function resolvePublicBaseUrl(request?: Request): string {
  const explicit =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) return normalizeOrigin(explicit);

  if (process.env.VERCEL_ENV === "production") {
    const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
    if (prod) return normalizeOrigin(prod);
  }

  if (request) {
    const host =
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      request.headers.get("host")?.trim();
    if (host && !host.startsWith("localhost") && !host.startsWith("127.0.0.1")) {
      const proto =
        request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
        "https";
      return normalizeOrigin(`${proto}://${host}`);
    }
  }

  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return normalizeOrigin(vercel);

  return "http://localhost:3010";
}

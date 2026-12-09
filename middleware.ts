import { NextResponse, type NextRequest } from "next/server";
import { extractVitrineappSubdomainSlug } from "@/lib/saas/domain";

/**
 * Host-based storefront routing:
 *   {slug}.mynewstore.com.br/*  →  internal rewrite /loja/{slug}/*
 *   {slug}.vitrineapp.com.br/*  →  legacy free subdomain (same rewrite)
 * Browser URL stays on the subdomain. Apex + www.mynewstore.com.br stay
 * the platform home (no rewrite). Skips pure *.vercel.app.
 */
export function middleware(request: NextRequest) {
  const hostHeader =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";
  const slug = extractVitrineappSubdomainSlug(hostHeader);
  if (!slug) return NextResponse.next();

  const { pathname, search } = request.nextUrl;

  // Keep platform internals on the same host without nesting under /site.
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/site/") ||
    pathname.startsWith("/loja/") ||
    pathname.startsWith("/favicon") ||
    pathname.startsWith("/robots") ||
    pathname.startsWith("/sitemap") ||
    pathname.startsWith("/og")
  ) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  const suffix = pathname === "/" ? "" : pathname;
  url.pathname = `/loja/${encodeURIComponent(slug)}${suffix}`;
  // Preserve query string explicitly (clone keeps search, but be explicit).
  url.search = search;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    /*
     * Match all paths except static assets with extensions we never rewrite.
     */
    "/((?!_next/static|_next/image|.*\\.(?:ico|png|jpg|jpeg|gif|webp|svg|txt|xml|js|css|map|woff2?)$).*)",
  ],
};

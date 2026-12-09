import { NextResponse, type NextRequest } from "next/server";
import { extractVitrineappSubdomainSlug } from "@/lib/saas/domain";

/**
 * Host-based storefront routing:
 *   {slug}.mynewstore.com.br/*  →  internal rewrite /loja/{slug}/*
 *   {slug}.vitrineapp.com.br/*  →  legacy free subdomain (same rewrite)
 *
 * Root hosts pass through unchanged:
 *   mynewstore.com.br, www.mynewstore.com.br, *.vercel.app, localhost
 * Reserved platform labels (www, app, admin, parceiros, painel, api,
 * suporte, loja) never rewrite to a storefront.
 *
 * Browser URL stays on the subdomain. Skips /api, /_next, favicon, images.
 */
function isPassthroughPath(pathname: string): boolean {
  return (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/site/") ||
    pathname.startsWith("/loja/") ||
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

function isRootOrLocalHost(hostRaw: string): boolean {
  const host = String(hostRaw || "")
    .split(":")[0]
    .trim()
    .toLowerCase();
  if (!host) return true;
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") {
    return true;
  }
  if (host.endsWith(".vercel.app")) return true;
  return false;
}

export function middleware(request: NextRequest) {
  const hostHeader =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";

  if (isRootOrLocalHost(hostHeader)) {
    return NextResponse.next();
  }

  const slug = extractVitrineappSubdomainSlug(hostHeader);
  if (!slug) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  if (isPassthroughPath(pathname)) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  const suffix = pathname === "/" ? "" : pathname;
  url.pathname = `/loja/${encodeURIComponent(slug)}${suffix}`;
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

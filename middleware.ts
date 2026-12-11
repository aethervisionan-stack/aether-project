import { NextResponse, type NextRequest } from "next/server";
import { storefrontRewritePath } from "@/lib/saas/storefront-routing";

/**
 * Host-based storefront routing:
 *   {slug}.mynewstore.com.br/*  →  /loja/{slug}
 *   {slug}.vitrineapp.com.br/*  →  legacy free subdomain (same rewrite)
 *   custom-domain.com.br/*      →  /loja/{host}
 *
 * Apex and www stay the platform app. The browser URL does not change.
 */
export function middleware(request: NextRequest) {
  const hostHeader =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "";
  const target = storefrontRewritePath(hostHeader, request.nextUrl.pathname);
  if (!target) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = target;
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

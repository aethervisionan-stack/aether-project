import { NextResponse, type NextRequest } from "next/server";
import { isTestLineQiHost } from "./lib/testlineqi-host";

/**
 * Next.js 16 request proxy (replaces deprecated `middleware.ts`).
 *
 * On linetestqi.company and www.linetestqi.company, `/` is rewritten to
 * `/teste-qi`. The browser URL stays `/`. This is not a redirect, so it
 * cannot loop with `/teste-qi`.
 *
 * Matcher is only `/`, so `/teste-qi`, `/api`, `/_next`, favicon, and the
 * other products are never touched. `next.config.ts` `beforeFiles` repeats
 * the same host rewrite; the header below makes a second pass a no-op.
 */

const REWRITE_MARK = "x-testlineqi-root-rewrite";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname !== "/") return NextResponse.next();
  if (request.headers.get(REWRITE_MARK) === "1") return NextResponse.next();
  if (!isTestLineQiHost(request.headers.get("host"))) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/teste-qi";

  const headers = new Headers(request.headers);
  headers.set(REWRITE_MARK, "1");

  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: "/",
};

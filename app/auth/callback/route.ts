import { NextResponse } from "next/server";
import {
  OFFICIAL_APP_URL,
  isDeadVercelAppUrl,
} from "@/lib/site";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

/**
 * OAuth / magic-link / OTP callback.
 * Query: ?code=…&next=/painel/gerenciar  (or next=/parceiros, /preview/…)
 *
 * Always redirect using the request origin (or official prod host if the
 * request somehow hit a dead Vercel alias). Never SITE_URL / dead hosts.
 */
function resolveSafeOrigin(request: Request): string {
  try {
    const origin = new URL(request.url).origin.replace(/\/$/, "");
    if (origin && !isDeadVercelAppUrl(origin)) return origin;
  } catch {
    /* ignore */
  }
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    const host = forwardedHost.split(",")[0]?.trim();
    if (host) {
      const origin = `${forwardedProto}://${host}`.replace(/\/$/, "");
      if (!isDeadVercelAppUrl(origin)) return origin;
    }
  }
  return OFFICIAL_APP_URL;
}

/** Allow only relative landings under /parceiros, /painel, /preview (or legacy /afiliados). */
function sanitizeNext(nextRaw: string | null): string {
  const fallback = "/painel";
  if (!nextRaw) return fallback;
  let raw = nextRaw.trim();
  if (!raw.startsWith("/")) return fallback;
  // Block protocol-relative / absolute sneaks
  if (raw.startsWith("//") || raw.includes("://")) return fallback;

  // Legacy partner path → canonical /parceiros
  if (raw === "/afiliados" || raw.startsWith("/afiliados?")) {
    raw = raw.replace(/^\/afiliados/, "/parceiros");
  } else if (raw.startsWith("/afiliados/")) {
    // Keep deep /afiliados/previa/* routes; map bare portal only
    /* leave as-is for completar wizard */
  }

  const pathOnly = raw.split("?")[0] || "";
  const allowed =
    pathOnly === "/parceiros" ||
    pathOnly.startsWith("/parceiros/") ||
    pathOnly === "/painel" ||
    pathOnly.startsWith("/painel/") ||
    pathOnly === "/afiliados" ||
    pathOnly.startsWith("/afiliados/") ||
    pathOnly === "/preview" ||
    pathOnly.startsWith("/preview/") ||
    pathOnly === "/previa" ||
    pathOnly.startsWith("/previa/") ||
    pathOnly === "/demo" ||
    pathOnly.startsWith("/demo/") ||
    pathOnly === "/criar-loja" ||
    pathOnly.startsWith("/criar-loja") ||
    pathOnly === "/exclusao-de-dados" ||
    pathOnly.startsWith("/exclusao-de-dados") ||
    pathOnly === "/";

  return allowed ? raw : fallback;
}

function errorFallbackPath(next: string): string {
  const pathOnly = next.split("?")[0] || "/painel";
  if (pathOnly.startsWith("/parceiros") || pathOnly.startsWith("/afiliados")) {
    return "/parceiros";
  }
  if (pathOnly.startsWith("/preview")) return pathOnly;
  if (pathOnly.startsWith("/previa/")) return pathOnly;
  if (pathOnly.startsWith("/demo/")) return pathOnly;
  if (pathOnly.startsWith("/painel")) return "/painel";
  if (pathOnly === "/") return "/";
  if (pathOnly.startsWith("/exclusao-de-dados")) return "/exclusao-de-dados";
  return "/painel";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = sanitizeNext(url.searchParams.get("next"));
  const origin = resolveSafeOrigin(request);

  function errorRedirect(message: string) {
    const fallback = errorFallbackPath(next);
    return NextResponse.redirect(
      `${origin}${fallback}?error=${encodeURIComponent(message)}`,
    );
  }

  if (code) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return errorRedirect(error.message);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Falha ao autenticar.";
      return errorRedirect(message);
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}

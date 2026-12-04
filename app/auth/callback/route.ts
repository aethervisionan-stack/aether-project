import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

/**
 * OAuth / magic-link / OTP callback.
 * Query: ?code=…&next=/painel/gerenciar  (or next=/afiliados, /preview/[id]?claim=1)
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextRaw = url.searchParams.get("next") || "/painel/gerenciar";
  const next = nextRaw.startsWith("/") ? nextRaw : "/painel/gerenciar";
  const origin = url.origin;

  /** Prefer sending auth errors back to the surface that started OAuth. */
  function errorRedirect(message: string) {
    const pathOnly = next.split("?")[0] || "/painel";
    let fallback = "/painel";
    if (pathOnly.startsWith("/afiliados")) fallback = "/afiliados";
    else if (pathOnly.startsWith("/preview")) fallback = pathOnly;
    else if (pathOnly.startsWith("/painel")) fallback = "/painel";
    else if (pathOnly === "/") fallback = "/";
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

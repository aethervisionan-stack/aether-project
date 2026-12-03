import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

/**
 * OAuth / magic-link / OTP callback.
 * Query: ?code=…&next=/painel/gerenciar  (or next=/preview/[id]?claim=1)
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextRaw = url.searchParams.get("next") || "/painel/gerenciar";
  const next = nextRaw.startsWith("/") ? nextRaw : "/painel/gerenciar";
  const origin = url.origin;

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        `${origin}/painel?error=${encodeURIComponent(error.message)}`,
      );
    }
  }

  return NextResponse.redirect(`${origin}${next}`);
}

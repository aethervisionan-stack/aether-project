import { NextResponse } from "next/server";
import { extractMenuFromUrl } from "@/lib/hunter/autoMenuExtractor";
import { loadAffiliateGeminiKey } from "@/lib/saas/gemini-affiliate-key";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import { enforceIpRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const limited = enforceIpRateLimit(request, "hunter-extrair-cardapio", {
      limit: 12,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      url?: string;
      nicho?: string;
    };
    const url = String(body.url || "").trim();
    const nicho = String(body.nicho || "").trim();

    let geminiApiKey = "";
    const affiliateKey = await loadAffiliateGeminiKey(user.id);
    if (affiliateKey.ok) geminiApiKey = affiliateKey.key;

    const result = await extractMenuFromUrl({
      url,
      nicho,
      geminiApiKey,
    });

    return NextResponse.json({
      ok: true,
      extraidoAutomaticamente: result.extraidoAutomaticamente,
      fonte: result.fonte,
      itens: result.itens,
      totalItens: result.totalItens,
      aviso: result.aviso || null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao extrair cardápio.";
    return NextResponse.json(
      {
        ok: false,
        extraidoAutomaticamente: false,
        fonte: "nicho",
        itens: [],
        totalItens: 0,
        error: message,
      },
      { status: 500 },
    );
  }
}

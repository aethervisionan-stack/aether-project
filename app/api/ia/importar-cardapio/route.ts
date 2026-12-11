import { NextResponse } from "next/server";
import {
  extrairCardapio,
  readMenuFiles,
} from "@/lib/saas/importar-cardapio-ia";
import { checkRateLimit, enforceIpRateLimit } from "@/lib/rate-limit";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limited = enforceIpRateLimit(request, "ia-importar-cardapio", {
    limit: 8,
    windowMs: 10 * 60_000,
  });
  if (limited) return limited;

  try {
    const user = await getSupabaseAuthUser().catch(() => null);
    const userId = String(user?.id || "").trim();
    if (userId) {
      const byUser = checkRateLimit(`ia-importar-cardapio:user:${userId}`, {
        limit: 12,
        windowMs: 10 * 60_000,
      });
      if (!byUser.ok) {
        return NextResponse.json(
          {
            error: "rate_limited",
            message: "Muitas importações seguidas. Aguarde alguns minutos.",
            retryAfterSec: byUser.retryAfterSec,
          },
          {
            status: 429,
            headers: { "Retry-After": String(byUser.retryAfterSec) },
          },
        );
      }
    }
  } catch {
    /* anonymous import still follows the IP limit */
  }

  let body: { nicho?: string; arquivos?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const files = readMenuFiles(body.arquivos);
  if ("error" in files) {
    return NextResponse.json({ ok: false, error: files.error }, { status: 400 });
  }

  const result = await extrairCardapio({
    nicho: body.nicho,
    arquivos: files,
  });
  if (!result.ok) {
    const status = result.code === "MISSING_API_KEY" ? 503 : 422;
    return NextResponse.json(
      { ok: false, error: result.error, code: result.code },
      { status },
    );
  }

  return NextResponse.json({
    ok: true,
    nomeLoja: result.menu.nomeLoja,
    categorias: result.menu.categorias,
    totalItens: result.totalItens,
    model: result.model,
  });
}

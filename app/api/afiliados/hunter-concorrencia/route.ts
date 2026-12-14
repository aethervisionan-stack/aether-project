import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import {
  GEMINI_BYOK_MODEL,
  HUNTER_QUOTA_MESSAGE,
  readAffiliateGeminiKey,
} from "@/lib/saas/gemini-affiliate-key";
import {
  HunterQuotaError,
  resolveHunterPais,
  searchHunterConcorrencia,
} from "@/lib/saas/hunter-concorrencia";
import { salvarLojasGlobais } from "@/lib/saas/lojas-globais";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

function adminEmails(): string[] {
  return String(process.env.HUNTER_ADMIN_EMAILS || "")
    .split(/[,;\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

async function isHunterAdmin(
  request: Request,
  email: string | undefined,
): Promise<boolean> {
  const listed = adminEmails();
  if (email && listed.includes(email.trim().toLowerCase())) return true;
  const admin = await assertAdminRequest(request);
  return admin.ok;
}

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      pais?: string;
      country?: string;
      cidade?: string;
      nicho?: string;
      concorrente?: string;
      offset?: number;
      page?: number;
    };

    const paisMeta = resolveHunterPais(body.pais || body.country);
    const nicho = String(body.nicho || "").trim();
    if (!nicho) {
      return NextResponse.json(
        { error: "Nicho é obrigatório para o scan nacional." },
        { status: 400 },
      );
    }

    const offset =
      Math.max(0, Number(body.offset) || 0) ||
      Math.max(0, (Number(body.page) || 0) * 50);

    const admin = await isHunterAdmin(request, user.email);
    const personalKey = await readAffiliateGeminiKey(user.id);
    if (!admin && !personalKey) {
      return NextResponse.json(
        {
          code: "gemini_key_required",
          error:
            "Ative sua chave gratuita do Google AI Studio para usar o Modo Hunter.",
        },
        { status: 403 },
      );
    }

    const usePersonal = Boolean(personalKey);
    const result = await searchHunterConcorrencia({
      pais: paisMeta.code,
      cidade: String(body.cidade || "").trim() || undefined,
      nicho,
      concorrente: String(body.concorrente || "").trim() || undefined,
      offset,
      byok: usePersonal,
      apiKey: usePersonal ? personalKey! : undefined,
      model: usePersonal ? GEMINI_BYOK_MODEL : undefined,
    });

    let radarSalvo = 0;
    if (
      admin &&
      (result.source === "gemini" || result.source === "gemini_search")
    ) {
      const saved = await salvarLojasGlobais(result.oportunidades, nicho);
      radarSalvo = saved.saved;
    }

    const lista = result.oportunidades || [];
    return NextResponse.json({
      ok: true,
      source: result.source,
      pais: paisMeta.code,
      offset,
      admin,
      radarSalvo,
      oportunidades: lista,
      results: lista,
      leads: lista,
      kpis: result.kpis,
      diagnostico: result.diagnostico || null,
    });
  } catch (err) {
    if (err instanceof HunterQuotaError) {
      return NextResponse.json({ error: HUNTER_QUOTA_MESSAGE }, { status: 429 });
    }
    const message = err instanceof Error ? err.message : "";
    if (message === "GEMINI_KEY_REQUIRED") {
      return NextResponse.json(
        {
          code: "gemini_key_required",
          error:
            "Ative sua chave gratuita do Google AI Studio para usar o Modo Hunter.",
        },
        { status: 403 },
      );
    }
    if (/quota|resource_exhausted|429/i.test(message)) {
      return NextResponse.json({ error: HUNTER_QUOTA_MESSAGE }, { status: 429 });
    }
    return NextResponse.json(
      {
        error:
          message && !/api[_ ]?key|AIza/i.test(message)
            ? message
            : "Falha no Modo Hunter.",
      },
      { status: 500 },
    );
  }
}

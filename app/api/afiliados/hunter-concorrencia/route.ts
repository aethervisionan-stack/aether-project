import { NextResponse } from "next/server";
import { assertAdminRequest } from "@/lib/saas/admin-auth";
import { loadAffiliateGeminiKey } from "@/lib/saas/gemini-affiliate-key";
import {
  HUNTER_KEY_MISSING,
  HunterGeminiError,
  buscarLojasComGemini,
  resolveHunterPais,
} from "@/lib/saas/hunter-concorrencia";
import { publicarLojasHunter } from "@/lib/saas/lojas-globais";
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
    const loaded = await loadAffiliateGeminiKey(user.id);
    if (!loaded.ok) {
      console.error("[Modo Hunter Error]", 400, loaded.reason);
      return NextResponse.json({ error: HUNTER_KEY_MISSING }, { status: 400 });
    }

    const result = await buscarLojasComGemini({
      pais: paisMeta.code,
      cidade: String(body.cidade || "").trim() || undefined,
      nicho,
      concorrente: String(body.concorrente || "").trim() || undefined,
      apiKey: loaded.key,
    });

    const cidadeBusca = String(body.cidade || "").trim();
    const published = await publicarLojasHunter({
      userId: user.id,
      nicho,
      cidade: cidadeBusca,
      pais: paisMeta.code,
      items: result.oportunidades,
    });
    if (published.warning) {
      console.error("[Modo Hunter Error]", "radar", published.warning);
    }
    if (published.lojas.length === 0) {
      return NextResponse.json(
        {
          error:
            "Você já recebeu as lojas disponíveis desta cidade. Tente outro nicho ou outra cidade.",
        },
        { status: 409 },
      );
    }
    const radarSalvo = published.saved;
    const lista = published.lojas;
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
    if (err instanceof HunterGeminiError) {
      const status = err.status === 429 ? 429 : err.status === 403 ? 403 : err.status === 400 ? 400 : 502;
      return NextResponse.json({ error: err.message }, { status });
    }
    const message = err instanceof Error ? err.message : "";
    console.error("[Modo Hunter Error]", 500, message.slice(0, 300));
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

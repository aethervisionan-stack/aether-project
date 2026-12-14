import { NextResponse } from "next/server";
import {
  normalizeHunterPresenca,
  resolveHunterPais,
  searchHunterConcorrencia,
} from "@/lib/saas/hunter-concorrencia";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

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
      presenca?: string;
      filtro?: string;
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

    const presenca = normalizeHunterPresenca(body.presenca || body.filtro);
    const result = await searchHunterConcorrencia({
      pais: paisMeta.code,
      cidade: String(body.cidade || "").trim() || undefined,
      nicho,
      concorrente: String(body.concorrente || "").trim() || undefined,
      offset,
      presenca,
    });
    const lista = result.oportunidades || [];

    return NextResponse.json({
      ok: true,
      source: result.source,
      pais: paisMeta.code,
      offset,
      presenca: result.presenca || presenca,
      oportunidades: lista,
      results: lista,
      leads: lista,
      kpis: result.kpis,
      diagnostico: result.diagnostico || null,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Falha no Hunter na Concorrência.";
    const cota =
      /quota|resource_exhausted|429|rate limit|api[_ ]?key|chave/i.test(message);
    return NextResponse.json(
      {
        error: message,
        diagnostico: cota
          ? "A API externa recusou a chave ou a cota. A consulta rápida deveria ter respondido no lugar do scan profundo."
          : null,
      },
      { status: 500 },
    );
  }
}

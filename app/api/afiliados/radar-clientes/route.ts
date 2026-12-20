import { NextResponse } from "next/server";
import {
  resolveRadarPais,
  searchRadarClientes,
} from "@/lib/saas/radar-clientes";
import { enriquecerRadarClientes } from "@/lib/hunter/validarLeads";
import { prioridadeLeadHunter } from "@/lib/saas/hunter-concorrencia";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const { enforceHunterDailyQuota, hunterBuscaIlimitada } = await import(
      "@/lib/security/partnerQuota"
    );
    const unlimited = await hunterBuscaIlimitada(request, user.email);
    const quotaBlocked = await enforceHunterDailyQuota(user.id, { unlimited });
    if (quotaBlocked) return quotaBlocked;

    const body = (await request.json().catch(() => ({}))) as {
      cidade?: string;
      localidade?: string;
      bairro?: string;
      pais?: string;
      country?: string;
      nicho?: string;
      nacional?: boolean;
    };

    const paisMeta = resolveRadarPais(body.pais || body.country);
    const cidade = String(body.cidade || body.localidade || "").trim();
    const bairro = String(body.bairro || "").trim();
    const localidade = [bairro, cidade].filter(Boolean).join(", ");
    const nicho = String(body.nicho || "").trim();
    const nacional = body.nacional === true || !localidade;

    if (!nicho) {
      return NextResponse.json(
        { error: "Nicho é obrigatório." },
        { status: 400 },
      );
    }

    const result = await searchRadarClientes(localidade, nicho, {
      pais: paisMeta.code,
      nacional,
    });
    const clientes = (await enriquecerRadarClientes(result.clientes)).sort(
      (a, b) => prioridadeLeadHunter(b) - prioridadeLeadHunter(a),
    );

    return NextResponse.json({
      ok: true,
      source: result.source,
      pais: paisMeta.code,
      nacional,
      clientes,
      progress: result.progress || undefined,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha no Hunter Global.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import {
  enriquecerOportunidadesHunter,
  enriquecerRadarClientes,
} from "@/lib/hunter/validarLeads";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import { enforceIpRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const limited = enforceIpRateLimit(request, "hunter-validar-leads", {
      limit: 10,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      oportunidades?: Array<Record<string, unknown>>;
      clientes?: Array<Record<string, unknown>>;
    };

    if (Array.isArray(body.clientes)) {
      const clientes = await enriquecerRadarClientes(
        body.clientes.slice(0, 120).map((item) => ({
          ...item,
          telefone: String(item.telefone || ""),
          websiteAtual: item.websiteAtual ? String(item.websiteAtual) : null,
          semSiteProprio: Boolean(item.semSiteProprio),
        })),
      );
      return NextResponse.json({ ok: true, clientes });
    }

    const oportunidades = await enriquecerOportunidadesHunter(
      (Array.isArray(body.oportunidades) ? body.oportunidades : [])
        .slice(0, 120)
        .map((item) => ({
          ...item,
          concorrenteUrl: String(item.concorrenteUrl || ""),
          telefoneWhatsapp: String(item.telefoneWhatsapp || ""),
          semSite: Boolean(item.semSite),
        })),
    );
    return NextResponse.json({ ok: true, oportunidades });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao validar leads.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

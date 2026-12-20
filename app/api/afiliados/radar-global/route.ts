import { NextResponse } from "next/server";
import { ehConsultaBrasil } from "@/lib/saas/estado-loja";
import { paginarLojasBrasil } from "@/lib/saas/lojas-globais";
import { completarNichoSePouco } from "@/lib/saas/scan-nacional";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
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
    nicho?: string;
    cidade?: string;
    estado?: string;
    pagina?: number;
    plataforma?: string;
  };
  const cidade = String(body.cidade || "");
  const pagina = Math.max(1, Number(body.pagina) || 1);
  const nicho = String(body.nicho || "");
  const cidadeFiltro = ehConsultaBrasil(cidade, "BR") ? "" : cidade;
  const consultar = () =>
    paginarLojasBrasil({
      pagina,
      nicho,
      plataforma: String(body.plataforma || ""),
      estado: String(body.estado || ""),
      cidade: cidadeFiltro,
    });
  let catalogo = await consultar();
  let avisoVarredura: string | null = null;
  const nichoAberto = !nicho.trim() || /^(todos|todas)$/i.test(nicho.trim());
  if (pagina === 1 && catalogo.paginacao.total < 20 && !nichoAberto && !cidadeFiltro) {
    avisoVarredura = await completarNichoSePouco(nicho);
    catalogo = await consultar();
  }
  return NextResponse.json({
    ok: true,
    nacional: true,
    lojas: catalogo.lojas,
    paginacao: catalogo.paginacao,
    esgotado: false,
    vazio: catalogo.paginacao.total === 0,
    warning: [avisoVarredura, catalogo.warning].filter(Boolean).join(" ") || null,
  });
}

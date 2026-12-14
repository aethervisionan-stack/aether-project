import type { OportunidadeConcorrencia } from "@/lib/saas/hunter-concorrencia";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

export type LojaGlobal = {
  id: string;
  nome: string;
  url: string;
  plataforma: string;
  nicho: string;
  cidade: string;
  analise_ia: string;
  status: string;
  created_at: string;
};

const LOTE = 12;

function missingTable(error: { message?: string; code?: string } | null): boolean {
  const message = String(error?.message || "");
  return (
    error?.code === "42P01" ||
    error?.code === "PGRST205" ||
    /lojas_globais|historico_afiliados|schema cache/i.test(message)
  );
}

export async function salvarLojasGlobais(
  items: OportunidadeConcorrencia[],
  nicho: string,
): Promise<{ saved: number; warning?: string }> {
  const rows = items
    .filter((item) => item.nome && item.concorrenteUrl)
    .map((item) => ({
      nome: item.nome.slice(0, 180),
      url: item.concorrenteUrl.slice(0, 500),
      plataforma: item.concorrenteNome.slice(0, 80),
      nicho: nicho.slice(0, 80),
      cidade: (item.cidadeUF || item.cidade || "").slice(0, 120),
      analise_ia: item.motivoOportunidade.slice(0, 500),
      status: "validada",
    }));
  if (rows.length === 0) return { saved: 0 };
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("lojas_globais")
    .upsert(rows, { onConflict: "url" });
  if (error) {
    if (missingTable(error)) {
      return {
        saved: 0,
        warning:
          "Aplique supabase/migrations/20261214_lojas_globais_byok.sql para gravar o Radar Global.",
      };
    }
    return { saved: 0, warning: "Não foi possível gravar o Radar Global agora." };
  }
  return { saved: rows.length };
}

export async function scanRadarGlobal(opts: {
  userId: string;
  nicho?: string;
}): Promise<{
  lojas: LojaGlobal[];
  esgotado: boolean;
  vazio: boolean;
  warning?: string;
}> {
  const supabase = getSupabaseAdmin();
  const nicho = String(opts.nicho || "").trim();
  let query = supabase
    .from("lojas_globais")
    .select("id, nome, url, plataforma, nicho, cidade, analise_ia, status, created_at")
    .eq("status", "validada")
    .order("created_at", { ascending: false })
    .limit(300);
  if (nicho) query = query.ilike("nicho", `%${nicho}%`);
  const { data, error } = await query;
  if (error) {
    if (missingTable(error)) {
      return {
        lojas: [],
        esgotado: false,
        vazio: true,
        warning:
          "Aplique supabase/migrations/20261214_lojas_globais_byok.sql no Supabase para abrir o Radar Global.",
      };
    }
    return {
      lojas: [],
      esgotado: false,
      vazio: true,
      warning: "Não foi possível ler o Radar Global agora.",
    };
  }

  const todas = (data || []) as LojaGlobal[];
  if (todas.length === 0) {
    return { lojas: [], esgotado: false, vazio: true };
  }

  const { data: visto, error: vistoErr } = await supabase
    .from("historico_afiliados")
    .select("loja_id")
    .eq("user_id", opts.userId);
  if (vistoErr && missingTable(vistoErr)) {
    return {
      lojas: [],
      esgotado: false,
      vazio: true,
      warning:
        "Aplique supabase/migrations/20261214_lojas_globais_byok.sql no Supabase para abrir o Radar Global.",
    };
  }
  const seen = new Set(
    (visto || []).map((row) => String((row as { loja_id?: string }).loja_id || "")),
  );
  const novas = todas.filter((loja) => !seen.has(loja.id)).slice(0, LOTE);
  if (novas.length === 0) {
    return { lojas: [], esgotado: true, vazio: false };
  }

  const { error: insErr } = await supabase.from("historico_afiliados").upsert(
    novas.map((loja) => ({ user_id: opts.userId, loja_id: loja.id })),
    { onConflict: "user_id,loja_id" },
  );
  if (insErr && !missingTable(insErr)) {
    return {
      lojas: novas,
      esgotado: false,
      vazio: false,
      warning: "As lojas foram listadas, mas o histórico não foi gravado.",
    };
  }
  return { lojas: novas, esgotado: false, vazio: false };
}

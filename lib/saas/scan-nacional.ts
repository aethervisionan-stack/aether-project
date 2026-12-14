import { CAPITAIS_RAPIDAS, CIDADES_BRASIL } from "@/lib/saas/cidades-brasil";
import { buscarLojasAppsDelivery } from "@/lib/saas/delivery-hunter";
import { AVISO_COLUNA_ESTADO, foldLocal } from "@/lib/saas/estado-loja";
import { buscarConcorrentesOverpass } from "@/lib/saas/overpass-concorrencia";
import { inserirLojasGlobais, type LojaRadarInput } from "@/lib/saas/radar-abastecer";
import { getSupabaseAdmin } from "@/lib/saas/supabase";

const TAMANHO_LOTE = 3;
const PONTEIRO = "brasil";

export type VarreduraNacional = {
  cidades: string[];
  publicadas: number;
  duplicadas: number;
  proximoIndice: number;
  aviso?: string;
};

async function lojasDaCidade(nome: string, nicho: string): Promise<LojaRadarInput[]> {
  const [apps, mapa] = await Promise.allSettled([
    buscarLojasAppsDelivery(nome, nicho),
    buscarConcorrentesOverpass({
      cidade: nome,
      pais: "Brasil",
      nicho,
      limite: 40,
    }),
  ]);
  const saida: LojaRadarInput[] = [];
  const urls = new Set<string>();
  const delivery = apps.status === "fulfilled" ? apps.value : [];
  const overpass = mapa.status === "fulfilled" ? mapa.value.lojas : [];
  for (const loja of [...delivery, ...overpass]) {
    if (!loja.nome || !loja.url || urls.has(loja.url)) continue;
    urls.add(loja.url);
    saida.push({
      nome: loja.nome,
      url: loja.url,
      plataforma: loja.plataforma,
      nicho,
      cidade: nome,
      analise_ia: "",
    });
  }
  return saida;
}

export async function varrerCidades(
  nicho: string,
  cidades: readonly { nome: string; uf: string }[],
): Promise<{ publicadas: number; duplicadas: number; aviso?: string }> {
  const tema = nicho.trim().slice(0, 80);
  if (tema.length < 2 || cidades.length === 0) {
    return { publicadas: 0, duplicadas: 0, aviso: undefined };
  }
  const lotes = await Promise.all(
    cidades.map(async (cidade) => {
      try {
        const itens = await lojasDaCidade(cidade.nome, tema);
        if (itens.length === 0) return { publicadas: 0, duplicadas: 0, aviso: undefined };
        return await inserirLojasGlobais(itens);
      } catch (err) {
        console.error(
          "[Radar Nacional]",
          cidade.nome,
          err instanceof Error ? err.message.slice(0, 160) : "falha",
        );
        return {
          publicadas: 0,
          duplicadas: 0,
          aviso: err instanceof Error ? err.message : "Não foi possível gravar o lote.",
        };
      }
    }),
  );
  return {
    publicadas: lotes.reduce((total, lote) => total + lote.publicadas, 0),
    duplicadas: lotes.reduce((total, lote) => total + lote.duplicadas, 0),
    aviso: lotes.find((lote) => lote.aviso)?.aviso,
  };
}

async function indiceSalvo(): Promise<{ indice: number; aviso?: string }> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("radar_varredura_ponteiro")
    .select("indice")
    .eq("id", PONTEIRO)
    .maybeSingle();
  if (error) {
    const ausente = /42P01|PGRST205|schema cache|radar_varredura_ponteiro/i.test(error.message || "");
    const { data: recente } = await supabase
      .from("lojas_globais")
      .select("cidade")
      .order("created_at", { ascending: false })
      .limit(1);
    const ultima = foldLocal(String((recente?.[0] as { cidade?: string } | undefined)?.cidade || ""));
    const achou = CIDADES_BRASIL.findIndex((cidade) => ultima.includes(foldLocal(cidade.nome)));
    return {
      indice: achou >= 0 ? (achou + 1) % CIDADES_BRASIL.length : 0,
      aviso: ausente ? AVISO_COLUNA_ESTADO : undefined,
    };
  }
  return { indice: Number((data as { indice?: number } | null)?.indice) || 0 };
}

async function gravarIndice(indice: number) {
  const supabase = getSupabaseAdmin();
  await supabase.from("radar_varredura_ponteiro").upsert({
    id: PONTEIRO,
    indice,
    updated_at: new Date().toISOString(),
  });
}

export async function abastecerLoteNacional(nicho: string): Promise<VarreduraNacional> {
  const { indice, aviso } = await indiceSalvo();
  const cidades = Array.from({ length: TAMANHO_LOTE }, (_, deslocamento) => {
    return CIDADES_BRASIL[(indice + deslocamento) % CIDADES_BRASIL.length];
  });
  const resultado = await varrerCidades(nicho, cidades);
  const proximoIndice = (indice + TAMANHO_LOTE) % CIDADES_BRASIL.length;
  try {
    await gravarIndice(proximoIndice);
  } catch {
    /* o ponteiro volta a ser estimado pela última cidade salva */
  }
  return {
    cidades: cidades.map((cidade) => cidade.nome),
    publicadas: resultado.publicadas,
    duplicadas: resultado.duplicadas,
    proximoIndice,
    aviso: resultado.aviso || aviso,
  };
}

/** Três capitais, sem avançar a fila do admin. Só corre quando o nicho ainda tem menos de uma página. */
export async function completarNichoSePouco(nicho: string): Promise<string | null> {
  const resultado = await Promise.race([
    varrerCidades(nicho, CAPITAIS_RAPIDAS),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 6500)),
  ]);
  if (!resultado) return null;
  const nomes = CAPITAIS_RAPIDAS.map((cidade) => cidade.nome).join(", ");
  return `Varredura rápida em ${nomes} para completar este nicho.`;
}

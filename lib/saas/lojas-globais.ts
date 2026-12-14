import {
  canonicalStoreUrl,
  normalizarUrlConcorrente,
  type HunterPaisCode,
  type OportunidadeConcorrencia,
} from "@/lib/saas/hunter-concorrencia";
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

function lojaParaOportunidade(
  loja: LojaGlobal,
  pais: HunterPaisCode,
  jaExibida = false,
): OportunidadeConcorrencia {
  const cidade = loja.cidade || "";
  return {
    nome: loja.nome,
    cidade,
    cidadeUF: cidade,
    pais,
    concorrenteNome: loja.plataforma || "Google",
    concorrenteUrl: normalizarUrlConcorrente(
      loja.url,
      loja.nome,
      cidade,
      loja.plataforma || "Google",
    ),
    telefoneWhatsapp: "",
    economiaEstimadaMes: 1200,
    motivoOportunidade: loja.analise_ia || "Loja já validada no Radar Global.",
    jaExibida: jaExibida || undefined,
  };
}

/**
 * Grava lojas novas no Radar e entrega ao afiliado as que ele ainda não recebeu.
 * Se a caça repetir a mesma cidade, completa com lojas do banco que ainda são inéditas para ele.
 */
export async function publicarLojasHunter(opts: {
  userId: string;
  nicho: string;
  cidade: string;
  pais: HunterPaisCode;
  items: OportunidadeConcorrencia[];
}): Promise<{
  lojas: OportunidadeConcorrencia[];
  saved: number;
  totalBruto: number;
  filtradasHistorico: number;
  warning?: string;
}> {
  const nicho = opts.nicho.trim().slice(0, 80);
  const cidade = opts.cidade.trim().slice(0, 120);
  const seenUrl = new Set<string>();
  const batch: OportunidadeConcorrencia[] = [];
  for (const item of opts.items) {
    const url = canonicalStoreUrl(item.concorrenteUrl);
    if (!item.nome || !url || seenUrl.has(url)) continue;
    seenUrl.add(url);
    batch.push({ ...item, concorrenteUrl: url });
    if (batch.length >= 25) break;
  }
  if (batch.length === 0) return { lojas: [], saved: 0, totalBruto: 0, filtradasHistorico: 0 };

  const supabase = getSupabaseAdmin();
  const lookup = [...new Set(batch.flatMap((item) => [item.concorrenteUrl, `${item.concorrenteUrl}/`]))];
  const { data: existing, error: readErr } = await supabase
    .from("lojas_globais")
    .select("id, nome, url, plataforma, nicho, cidade, analise_ia, status, created_at")
    .in("url", lookup);
  if (readErr) {
    if (missingTable(readErr)) {
      return {
        lojas: batch,
        saved: 0,
        totalBruto: batch.length,
        filtradasHistorico: 0,
        warning:
          "Aplique supabase/migrations/20261214_lojas_globais_byok.sql para gravar o Radar Global.",
      };
    }
    console.error("[Modo Hunter Error]", "radar-leitura", String(readErr.message || "").slice(0, 180));
    return {
      lojas: batch,
      saved: 0,
      totalBruto: batch.length,
      filtradasHistorico: 0,
      warning: "Não foi possível ler o Radar Global agora.",
    };
  }

  const byUrl = new Map<string, LojaGlobal>();
  for (const row of (existing || []) as LojaGlobal[]) {
    const key = canonicalStoreUrl(row.url);
    if (key) byUrl.set(key, row);
  }

  const novel = batch.filter((item) => !byUrl.has(item.concorrenteUrl));
  let saved = 0;
  if (novel.length > 0) {
    const rows = novel.map((item) => ({
      nome: item.nome.slice(0, 180),
      url: item.concorrenteUrl.slice(0, 500),
      plataforma: item.concorrenteNome.slice(0, 80),
      nicho,
      cidade: (item.cidadeUF || item.cidade || cidade).slice(0, 120),
      analise_ia: item.motivoOportunidade.slice(0, 500),
      status: "validada",
    }));
    const { data: inserted, error: insErr } = await supabase
      .from("lojas_globais")
      .upsert(rows, { onConflict: "url" })
      .select("id, nome, url, plataforma, nicho, cidade, analise_ia, status, created_at");
    if (insErr) {
      console.error("[Modo Hunter Error]", "radar-gravacao", String(insErr.message || "").slice(0, 180));
      return {
        lojas: batch,
        saved: 0,
        totalBruto: batch.length,
        filtradasHistorico: 0,
        warning: missingTable(insErr)
          ? "Aplique supabase/migrations/20261214_lojas_globais_byok.sql para gravar o Radar Global."
          : "Não foi possível gravar o Radar Global agora.",
      };
    }
    saved = (inserted || []).length;
    for (const row of (inserted || []) as LojaGlobal[]) {
      const key = canonicalStoreUrl(row.url);
      if (key) byUrl.set(key, row);
    }
  }

  const ids = batch
    .map((item) => byUrl.get(item.concorrenteUrl)?.id || "")
    .filter(Boolean);
  const seen = new Set<string>();
  if (ids.length > 0) {
    const { data: visto, error: vistoErr } = await supabase
      .from("historico_afiliados")
      .select("loja_id")
      .eq("user_id", opts.userId)
      .in("loja_id", ids);
    if (vistoErr) {
      console.error("[Modo Hunter Error]", "historico", String(vistoErr.message || "").slice(0, 180));
      return {
        lojas: batch,
        saved,
        totalBruto: batch.length,
        filtradasHistorico: 0,
        warning: "As lojas foram listadas, mas o histórico não foi lido.",
      };
    }
    for (const row of visto || []) {
      seen.add(String((row as { loja_id?: string }).loja_id || ""));
    }
  }

  const entregues: OportunidadeConcorrencia[] = [];
  const entreguesIds: string[] = [];
  const repetidas: OportunidadeConcorrencia[] = [];
  for (const item of batch) {
    const row = byUrl.get(item.concorrenteUrl);
    if (row && seen.has(row.id)) {
      repetidas.push({ ...item, jaExibida: true });
      continue;
    }
    entregues.push(item);
    if (row?.id) entreguesIds.push(row.id);
  }
  const filtradasHistorico = repetidas.length;

  if (entregues.length < 5) {
    for (const item of repetidas) {
      if (entregues.length >= 15) break;
      entregues.push(item);
    }
  }
  if (entregues.length < 5) {
    const complemento = await leadsPorPlataforma({
      userId: opts.userId,
      nicho,
      cidade,
      pais: opts.pais,
    });
    for (const loja of complemento.lojas) {
      if (entregues.length >= 15) break;
      if (entregues.some((item) => item.concorrenteUrl === loja.concorrenteUrl)) continue;
      entregues.push(loja);
    }
  }

  const novosHistorico = [...new Set(entreguesIds)].filter((id) => !seen.has(id));
  if (novosHistorico.length > 0) {
    const { error: histErr } = await supabase.from("historico_afiliados").upsert(
      novosHistorico.map((lojaId) => ({ user_id: opts.userId, loja_id: lojaId })),
      { onConflict: "user_id,loja_id" },
    );
    if (histErr) {
      console.error("[Modo Hunter Error]", "historico-gravacao", String(histErr.message || "").slice(0, 180));
    }
  }

  return {
    lojas: entregues.slice(0, 25),
    saved,
    totalBruto: batch.length,
    filtradasHistorico,
    warning: undefined,
  };
}

const AVISO_MAPA =
  "Exibindo leads validados do Radar Global enquanto o mapa atualiza.";

function nichosProximos(nicho: string): string[] {
  const n = foldBusca(nicho);
  if (/pizza|hambur|sushi|acai|marmit|lanche|restaurante|burger|japones/.test(n)) {
    return ["pizza", "hambur", "sushi", "acai", "marmit", "restaurante"];
  }
  if (/barbear|salao|beleza|estetica|barber/.test(n)) {
    return ["barbear", "beleza", "estetica", "salao"];
  }
  if (/bebida|adega|cervej/.test(n)) return ["bebida", "adega", "cervej"];
  return [];
}

function raizNicho(nicho: string): string {
  const n = foldBusca(nicho);
  if (/pizz/.test(n)) return "pizz";
  if (/hambur|burger|lanche/.test(n)) return "hambur";
  if (/acai|sorvet/.test(n)) return "acai";
  if (/sushi|japones/.test(n)) return "sushi";
  if (/marmit|restaur/.test(n)) return "restaur";
  if (/barbear|barber/.test(n)) return "barbear";
  if (/salao|beleza/.test(n)) return "beleza";
  const limpo = n.replace(/[^a-z0-9]+/g, "").slice(0, 12);
  return limpo.length >= 3 ? limpo : "";
}

async function linhasDoRadar(opts: {
  cidade?: string;
  nicho?: string;
  limite: number;
}): Promise<LojaGlobal[]> {
  const supabase = getSupabaseAdmin();
  let pedido = supabase
    .from("lojas_globais")
    .select("id, nome, url, plataforma, nicho, cidade, analise_ia, status, created_at")
    .eq("status", "validada")
    .order("created_at", { ascending: false })
    .limit(opts.limite);
  const cidade = String(opts.cidade || "").replace(/[%_\\]/g, "").trim();
  const nicho = raizNicho(opts.nicho || "");
  if (cidade) pedido = pedido.ilike("cidade", `%${cidade}%`);
  if (nicho) pedido = pedido.ilike("nicho", `%${nicho}%`);
  const { data, error } = await pedido;
  if (error || !data) return [];
  return data as LojaGlobal[];
}

/**
 * Banco global quando a busca ao vivo volta vazia.
 * Cidade + nicho, depois só o nicho, depois as 15 mais recentes.
 * Lojas inéditas vêm primeiro. Se sobrarem menos de 5, o lote inclui as já exibidas.
 */
export async function leadsPorPlataforma(opts: {
  userId: string;
  nicho: string;
  cidade: string;
  pais: HunterPaisCode;
  plataforma?: string;
}): Promise<{
  lojas: OportunidadeConcorrencia[];
  totalBruto: number;
  filtradasHistorico: number;
}> {
  const vazio = { lojas: [] as OportunidadeConcorrencia[], totalBruto: 0, filtradasHistorico: 0 };
  let rows = await linhasDoRadar({ cidade: opts.cidade, nicho: opts.nicho, limite: 80 });
  if (rows.length === 0) rows = await linhasDoRadar({ nicho: opts.nicho, limite: 80 });
  if (rows.length === 0) rows = await linhasDoRadar({ limite: 15 });
  if (rows.length === 0) return vazio;

  const marca = foldBusca(opts.plataforma || "");
  if (marca) {
    const preferidas = rows.filter((loja) => {
      const plataforma = foldBusca(loja.plataforma);
      const url = loja.url.toLowerCase();
      return plataforma.includes(marca) || url.includes(marca);
    });
    const resto = rows.filter((loja) => !preferidas.some((item) => item.id === loja.id));
    rows = [...preferidas, ...resto];
  }

  const supabase = getSupabaseAdmin();
  const seen = new Set<string>();
  const { data: visto, error: vistoErr } = await supabase
    .from("historico_afiliados")
    .select("loja_id")
    .eq("user_id", opts.userId)
    .in("loja_id", rows.map((loja) => loja.id));
  if (!vistoErr) {
    for (const row of visto || []) {
      seen.add(String((row as { loja_id?: string }).loja_id || ""));
    }
  }
  const novas = rows.filter((loja) => !seen.has(loja.id));
  const repetidas = rows.filter((loja) => seen.has(loja.id));
  const escolhidas = (novas.length >= 5 ? novas : [...novas, ...repetidas]).slice(0, 15);
  const idsNovos = escolhidas.filter((loja) => !seen.has(loja.id)).map((loja) => loja.id);
  if (idsNovos.length > 0) {
    await supabase.from("historico_afiliados").upsert(
      idsNovos.map((lojaId) => ({ user_id: opts.userId, loja_id: lojaId })),
      { onConflict: "user_id,loja_id" },
    );
  }
  return {
    lojas: escolhidas.map((loja) => lojaParaOportunidade(loja, opts.pais, seen.has(loja.id))),
    totalBruto: rows.length,
    filtradasHistorico: repetidas.length,
  };
}

/** Até 15 lojas já validadas quando os espelhos do mapa não respondem. */
export async function leadsRadarReserva(opts: {
  userId: string;
  nicho: string;
  pais: HunterPaisCode;
}): Promise<{ lojas: OportunidadeConcorrencia[]; aviso: string }> {
  const vazio = { lojas: [] as OportunidadeConcorrencia[], aviso: AVISO_MAPA };
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("lojas_globais")
    .select("id, nome, url, plataforma, nicho, cidade, analise_ia, status, created_at")
    .eq("status", "validada")
    .order("created_at", { ascending: false })
    .limit(400);
  if (error || !data) return vazio;
  const rows = data as LojaGlobal[];
  const mesmo = rows.filter((loja) => textoCombina(loja.nicho, opts.nicho));
  const proximos = nichosProximos(opts.nicho);
  const perto = rows.filter(
    (loja) =>
      !mesmo.some((item) => item.id === loja.id) &&
      proximos.some((termo) => foldBusca(loja.nicho).includes(termo)),
  );
  const ordenadas = [...mesmo, ...perto];
  if (ordenadas.length === 0) return vazio;

  const ids = ordenadas.map((loja) => loja.id);
  const seen = new Set<string>();
  const { data: visto, error: vistoErr } = await supabase
    .from("historico_afiliados")
    .select("loja_id")
    .eq("user_id", opts.userId)
    .in("loja_id", ids);
  if (!vistoErr) {
    for (const row of visto || []) {
      seen.add(String((row as { loja_id?: string }).loja_id || ""));
    }
  }
  const novas = ordenadas.filter((loja) => !seen.has(loja.id)).slice(0, 15);
  if (novas.length === 0) return vazio;
  await supabase.from("historico_afiliados").upsert(
    novas.map((loja) => ({ user_id: opts.userId, loja_id: loja.id })),
    { onConflict: "user_id,loja_id" },
  );
  return {
    lojas: novas.map((loja) => lojaParaOportunidade(loja, opts.pais)),
    aviso: AVISO_MAPA,
  };
}

export function foldBusca(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function filtroAberto(value: string | undefined): boolean {
  const folded = foldBusca(value || "");
  return !folded || folded === "todos" || folded === "todas" || folded === "todo";
}

function textoCombina(valor: string, filtro: string): boolean {
  if (filtroAberto(filtro)) return true;
  const loja = foldBusca(valor);
  const pedido = foldBusca(filtro);
  return loja.includes(pedido) || pedido.includes(loja);
}

export async function scanRadarGlobal(opts: {
  userId: string;
  nicho?: string;
  cidade?: string;
}): Promise<{
  lojas: LojaGlobal[];
  esgotado: boolean;
  vazio: boolean;
  warning?: string;
}> {
  const supabase = getSupabaseAdmin();
  const nicho = String(opts.nicho || "").trim();
  const cidade = String(opts.cidade || "").trim();
  const { data, error } = await supabase
    .from("lojas_globais")
    .select("id, nome, url, plataforma, nicho, cidade, analise_ia, status, created_at")
    .eq("status", "validada")
    .order("created_at", { ascending: false })
    .limit(800);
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

  const todas = ((data || []) as LojaGlobal[]).filter(
    (loja) => textoCombina(loja.nicho, nicho) && textoCombina(loja.cidade, cidade),
  );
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

import "@/lib/saas/cidades-brasil";
import { cidadeCanonico } from "@/lib/saas/cidades-10k";
import { termosNichoBusca } from "@/lib/saas/classificar-nicho";
import {
  AVISO_COLUNA_ESTADO,
  colunaEstadoAusente,
  ehConsultaBrasil,
  foldLocal,
  inferirEstado,
  ufValida,
} from "@/lib/saas/estado-loja";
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
  estado?: string;
  analise_ia: string;
  status: string;
  created_at: string;
};

export type PaginacaoLojas = {
  total: number;
  pagina: number;
  paginas: number;
  inicio: number;
  fim: number;
  tamanho: number;
};

const PAGINA = 20;
const COLUNAS =
  "id, nome, url, plataforma, nicho, cidade, estado, analise_ia, status, created_at";
const COLUNAS_SEM_ESTADO =
  "id, nome, url, plataforma, nicho, cidade, analise_ia, status, created_at";

const LOTE = 200;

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
    .map((item) => {
      const cidade = (item.cidadeUF || item.cidade || "").slice(0, 120);
      return {
        nome: item.nome.slice(0, 180),
        url: item.concorrenteUrl.slice(0, 500),
        plataforma: item.concorrenteNome.slice(0, 80),
        nicho: nicho.slice(0, 80),
        cidade,
        analise_ia: item.motivoOportunidade.slice(0, 500),
        status: "validada",
        estado: inferirEstado(cidade),
      };
    });
  if (rows.length === 0) return { saved: 0 };
  const supabase = getSupabaseAdmin();
  let { error } = await supabase.from("lojas_globais").upsert(rows, { onConflict: "url" });
  if (error && colunaEstadoAusente(error.message || "")) {
    const semEstado = rows.map(({ estado: _estado, ...resto }) => resto);
    ({ error } = await supabase.from("lojas_globais").upsert(semEstado, { onConflict: "url" }));
    if (!error) return { saved: rows.length, warning: AVISO_COLUNA_ESTADO };
  }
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

export function lojaParaOportunidade(
  loja: LojaGlobal,
  pais: HunterPaisCode,
  jaExibida = false,
): OportunidadeConcorrencia {
  const cidade = loja.cidade || "";
  const uf = loja.estado || inferirEstado(cidade);
  const cidadeUF = uf && !cidade.toUpperCase().includes(uf) ? `${cidade} · ${uf}` : cidade;
  return {
    nome: loja.nome,
    cidade,
    cidadeUF,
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
  somenteIneditas?: boolean;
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
    const rows = novel.map((item) => {
      const local = (item.cidade || cidade).slice(0, 120);
      return {
        nome: item.nome.slice(0, 180),
        url: item.concorrenteUrl.slice(0, 500),
        plataforma: item.concorrenteNome.slice(0, 80),
        nicho,
        cidade: local,
        analise_ia: item.motivoOportunidade.slice(0, 500),
        status: "validada",
        estado: inferirEstado(item.cidadeUF || local),
      };
    });
    let { data: inserted, error: insErr } = await supabase
      .from("lojas_globais")
      .upsert(rows, { onConflict: "url" })
      .select(COLUNAS);
    if (insErr && colunaEstadoAusente(insErr.message || "")) {
      const semEstado = rows.map(({ estado: _estado, ...resto }) => resto);
      ({ data: inserted, error: insErr } = await supabase
        .from("lojas_globais")
        .upsert(semEstado, { onConflict: "url" })
        .select(COLUNAS_SEM_ESTADO));
    }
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
  let filtradasHistorico = 0;
  for (const item of batch) {
    const row = byUrl.get(item.concorrenteUrl);
    if (row && seen.has(row.id)) {
      filtradasHistorico += 1;
      if (!opts.somenteIneditas) entregues.push({ ...item, jaExibida: true });
      continue;
    }
    entregues.push(item);
    if (row?.id) entreguesIds.push(row.id);
  }

  if (!opts.somenteIneditas && entregues.length < 5) {
    const complemento = await leadsPorPlataforma({
      userId: opts.userId,
      nicho,
      cidade,
      pais: opts.pais,
    });
    for (const loja of complemento.lojas) {
      if (entregues.length >= 200) break;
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
    lojas: entregues,
    saved,
    totalBruto: batch.length,
    filtradasHistorico,
    warning: undefined,
  };
}

/** URLs canônicas que este afiliado já recebeu no histórico. */
export async function urlsNoHistorico(userId: string, urls: string[]): Promise<Set<string>> {
  const chaves = [...new Set(urls.map((url) => canonicalStoreUrl(url)).filter(Boolean))];
  const vistas = new Set<string>();
  if (!userId || chaves.length === 0) return vistas;
  const supabase = getSupabaseAdmin();
  for (let i = 0; i < chaves.length; i += 80) {
    const slice = chaves.slice(i, i + 80);
    const { data, error } = await supabase.from("lojas_globais").select("id, url").in("url", slice);
    if (error || !data) continue;
    const idParaUrl = new Map<string, string>();
    for (const row of data as Array<{ id?: string; url?: string }>) {
      const id = String(row.id || "");
      const url = canonicalStoreUrl(String(row.url || ""));
      if (id && url) idParaUrl.set(id, url);
    }
    const ids = [...idParaUrl.keys()];
    if (ids.length === 0) continue;
    const { data: hist, error: histErr } = await supabase
      .from("historico_afiliados")
      .select("loja_id")
      .eq("user_id", userId)
      .in("loja_id", ids);
    if (histErr || !hist) continue;
    for (const row of hist as Array<{ loja_id?: string }>) {
      const url = idParaUrl.get(String(row.loja_id || ""));
      if (url) vistas.add(url);
    }
  }
  return vistas;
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
  let rows = await linhasDoRadar({ cidade: opts.cidade, nicho: opts.nicho, limite: 200 });
  if (rows.length === 0) rows = await linhasDoRadar({ nicho: opts.nicho, limite: 200 });
  if (rows.length === 0) rows = await linhasDoRadar({ limite: 200 });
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
  const escolhidas = [...novas, ...repetidas].slice(0, 200);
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
    .limit(200);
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
  const ineditas = ordenadas.filter((loja) => !seen.has(loja.id));
  const lote = (ineditas.length >= 5 ? ineditas : ordenadas).slice(0, 200);
  if (lote.length === 0) return vazio;
  const idsNovos = lote.filter((loja) => !seen.has(loja.id)).map((loja) => loja.id);
  if (idsNovos.length > 0) {
    await supabase.from("historico_afiliados").upsert(
      idsNovos.map((lojaId) => ({ user_id: opts.userId, loja_id: lojaId })),
      { onConflict: "user_id,loja_id" },
    );
  }
  return {
    lojas: lote.map((loja) => lojaParaOportunidade(loja, opts.pais, seen.has(loja.id))),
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
  const lote = todas.slice(0, LOTE);
  const novas = lote.filter((loja) => !seen.has(loja.id));
  if (novas.length > 0) {
    const { error: insErr } = await supabase.from("historico_afiliados").upsert(
      novas.map((loja) => ({ user_id: opts.userId, loja_id: loja.id })),
      { onConflict: "user_id,loja_id" },
    );
    if (insErr && !missingTable(insErr)) {
      return {
        lojas: lote,
        esgotado: false,
        vazio: false,
        warning: "As lojas foram listadas, mas o histórico não foi gravado.",
      };
    }
  }
  return { lojas: lote, esgotado: novas.length === 0, vazio: false };
}

function termosSeguros(valor: string): string[] {
  const partes = String(valor || "")
    .toLowerCase()
    .split(/\s+/)
    .map((parte) => parte.replace(/[^a-z0-9à-ÿ]+/gi, ""))
    .filter((parte) => parte.length >= 3)
    .slice(0, 4);
  const termos = new Set<string>();
  for (const parte of partes) {
    termos.add(parte);
    const dobrada = foldLocal(parte);
    if (dobrada.length >= 3) termos.add(dobrada);
  }
  return [...termos];
}

function filtroOu(coluna: "nicho" | "plataforma" | "url", termos: string[]): string {
  return termos.map((termo) => `${coluna}.ilike.%${termo}%`).join(",");
}

function filtroCidade(cidade?: string): string | null {
  const bruto = String(cidade || "").trim();
  if (!bruto || ehConsultaBrasil(bruto, "BR")) return null;
  const termos = new Set<string>();
  for (const item of [cidadeCanonico(bruto), bruto, foldLocal(bruto)]) {
    const limpo = item.replace(/[%*,().]/g, " ").replace(/\s+/g, " ").trim();
    if (limpo.length >= 3) termos.add(limpo);
  }
  const clausulas = [...termos].map((termo) => `cidade.ilike.%${termo}%`);
  return clausulas.length > 0 ? clausulas.join(",") : null;
}

export async function paginarLojasBrasil(opts: {
  pagina?: number;
  nicho?: string;
  plataforma?: string;
  hosts?: string[];
  estado?: string;
  cidade?: string;
}): Promise<{ lojas: LojaGlobal[]; paginacao: PaginacaoLojas; warning?: string }> {
  const pagina = Math.max(1, Math.round(Number(opts.pagina) || 1));
  const inicioFaixa = (pagina - 1) * PAGINA;
  const fimFaixa = pagina * PAGINA - 1;
  const uf = ufValida(opts.estado);
  const nicho = termosNichoBusca(opts.nicho || "");
  const cidadeFiltro = filtroCidade(opts.cidade);
  const plataforma = termosSeguros(
    [opts.plataforma || "", ...(opts.hosts || []).map((host) => host.split(".")[0] || "")].join(" "),
  );
  const supabase = getSupabaseAdmin();

  const consultar = (comEstado: boolean) => {
    let consulta = supabase
      .from("lojas_globais")
      .select(comEstado ? COLUNAS : COLUNAS_SEM_ESTADO, { count: "exact" })
      .eq("status", "validada");
    if (nicho.length > 0) consulta = consulta.or(filtroOu("nicho", nicho));
    if (cidadeFiltro) consulta = consulta.or(cidadeFiltro);
    if (plataforma.length > 0) {
      consulta = consulta.or(
        [filtroOu("plataforma", plataforma), filtroOu("url", plataforma)].filter(Boolean).join(","),
      );
    }
    if (comEstado && uf) consulta = consulta.eq("estado", uf);
    return consulta
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(inicioFaixa, fimFaixa);
  };

  let { data, error, count } = await consultar(true);
  let warning: string | undefined;
  if (error && colunaEstadoAusente(error.message || "")) {
    warning = AVISO_COLUNA_ESTADO;
    ({ data, error, count } = await consultar(false));
  }
  if (error) {
    if (missingTable(error)) {
      warning =
        "Aplique supabase/migrations/20261214_lojas_globais_byok.sql no Supabase para abrir o Radar Global.";
    } else if (!warning) {
      warning = "Não foi possível ler as lojas do Brasil agora.";
    }
    return {
      lojas: [],
      warning,
      paginacao: { total: 0, pagina: 1, paginas: 1, inicio: 0, fim: 0, tamanho: PAGINA },
    };
  }

  const total = count || 0;
  const paginas = Math.max(1, Math.ceil(total / PAGINA));
  const lojas = (data || []) as unknown as LojaGlobal[];
  return {
    lojas,
    warning,
    paginacao: {
      total,
      pagina: Math.min(pagina, paginas),
      paginas,
      inicio: total === 0 ? 0 : inicioFaixa + 1,
      fim: total === 0 ? 0 : inicioFaixa + lojas.length,
      tamanho: PAGINA,
    },
  };
}

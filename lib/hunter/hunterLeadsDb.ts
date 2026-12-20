/**
 * Persistência do Banco de Dados do Modo Hunter.
 * Usa SUPABASE_SERVICE_ROLE_KEY via getSupabaseAdmin.
 * URL normalizada é a chave única para evitar duplicatas.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { inferirEstado } from "@/lib/saas/estado-loja";
import "@/lib/saas/cidades-brasil";
import type { OportunidadeConcorrencia } from "@/lib/saas/hunter-concorrencia";

export const HUNTER_DB_TETO = 100_000;

export type HunterLeadSalvo = {
  id: string;
  url: string;
  nome: string;
  cidade: string;
  uf: string;
  nicho: string;
  concorrente: string;
  whatsapp: string;
  chance_migracao: number;
  economia_estimada: number;
  abordada: boolean;
  created_at: string;
};

export type HunterDbFiltro = {
  q?: string;
  cidade?: string;
  uf?: string;
  concorrente?: string;
  abordada?: "todas" | "nao" | "sim";
  comWhatsapp?: boolean;
  limit?: number;
  offset?: number;
};

export function normalizarWhatsappHunterDb(raw: string): string {
  let digitos = String(raw || "").replace(/\D/g, "");
  if (!digitos) return "";
  if (digitos.startsWith("55") && digitos.length >= 12) return digitos.slice(0, 13);
  if (digitos.length >= 10 && digitos.length <= 11) return `55${digitos}`;
  return digitos.slice(0, 15);
}

export function leadTemWhatsappHunterDb(raw: string): boolean {
  return normalizarWhatsappHunterDb(raw).replace(/\D/g, "").length >= 12;
}

const TABELA = "hunter_leads_db";

function chaveServiceRoleValida(value: string): boolean {
  return Boolean(
    value &&
      !/sua_chave|your_|placeholder|xxx/i.test(value) &&
      (value.startsWith("eyJ") || value.startsWith("sb_secret_")),
  );
}

function clienteHunterDb(): SupabaseClient {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const service = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (url && chaveServiceRoleValida(service)) {
    return createClient(url, service, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...(init as RequestInit), cache: "no-store" }),
      },
    });
  }
  return getSupabaseAdmin({ cache: "no-store" });
}

function falhaCredencialHunterDb(message: string): boolean {
  return /jwt|invalid api key|permission denied|row-level security|not authorized|unauthorized|401|403/i.test(
    message,
  );
}

async function clienteHunterDbUsuario(): Promise<SupabaseClient | null> {
  try {
    const { createSupabaseServerClient } = await import("@/lib/saas/supabase-server");
    return (await createSupabaseServerClient()) as unknown as SupabaseClient;
  } catch {
    return null;
  }
}

async function obterClienteHunterDb(): Promise<SupabaseClient> {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const service = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (url && chaveServiceRoleValida(service)) return clienteHunterDb();
  const usuario = await clienteHunterDbUsuario();
  if (usuario) return usuario;
  return clienteHunterDb();
}

export function slugifyHunterDb(raw: string): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function ehChaveOsmHunterDb(raw: string): boolean {
  const value = String(raw || "").trim().toLowerCase();
  return (
    /^osm:[a-z0-9-]+:[a-z0-9-]+$/i.test(value) ||
    /^https:\/\/mynewstore\.local\/[a-z0-9-]+\/[a-z0-9._-]+$/i.test(value)
  );
}

export function osmIdDeUrlHunterDb(raw: string): string {
  const match = String(raw || "").match(
    /openstreetmap\.org\/(node|way|relation)\/(\d+)/i,
  );
  return match ? `${match[1].toLowerCase()}-${match[2]}` : "";
}

function urlGenericaHunterDb(raw: string): boolean {
  const value = String(raw || "").trim();
  if (!value) return true;
  if (ehChaveOsmHunterDb(value)) return true;
  return /openstreetmap\.org|google\.[^/\s]+\/maps|maps\.google|goo\.gl\/maps|maps\.app\.goo\.gl|mynewstore\.local/i.test(
    value,
  );
}

export function chaveUnicaHunterDb(opts: {
  url?: string;
  nome?: string;
  cidade?: string;
  semSite?: boolean;
}): string {
  const bruto = String(opts.url || "").trim();
  if (ehChaveOsmHunterDb(bruto)) {
    return bruto.startsWith("http") ? bruto.replace(/\/+$/, "") : bruto.toLowerCase();
  }
  if (!opts.semSite && !urlGenericaHunterDb(bruto)) {
    const propria = normalizarUrlHunterDb(bruto);
    if (propria && !urlGenericaHunterDb(propria)) return propria;
  }
  const cidadeSlug = slugifyHunterDb(opts.cidade || "") || "cidade";
  const nomeSlug = slugifyHunterDb(opts.nome || "") || "loja";
  const osmId = osmIdDeUrlHunterDb(bruto) || nomeSlug;
  return `https://mynewstore.local/${cidadeSlug}/${osmId}-${nomeSlug}`;
}

export function normalizarUrlHunterDb(raw: string): string {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (value.toLowerCase().startsWith("osm:")) {
    return value.toLowerCase();
  }
  if (/^https?:\/\/mynewstore\.local\//i.test(value)) {
    return value.replace(/\/+$/, "");
  }
  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    url.hash = "";
    url.search = "";
    url.protocol = "https:";
    url.hostname = url.hostname.replace(/^www\./, "").toLowerCase();
    let href = url.toString();
    if (href.endsWith("/") && url.pathname !== "/") href = href.slice(0, -1);
    return href;
  } catch {
    return value.replace(/\/+$/, "").toLowerCase();
  }
}

export function nomeConcorrenteHunterDb(raw: string): string {
  const blob = String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/anota/.test(blob)) return "Anota AI";
  if (/goomer/.test(blob)) return "Goomer";
  if (/cardapio/.test(blob)) return "Cardápio Web";
  if (/menudino|menu dino/.test(blob)) return "MenuDino";
  if (/ola\.?click|olaclick/.test(blob)) return "OlaClick";
  if (/ifood/.test(blob)) return "iFood";
  if (/openstreetmap|google maps|sem site/.test(blob)) {
    return "OpenStreetMap / Google Maps (Sem Site Próprio)";
  }
  return String(raw || "").trim() || "Concorrente";
}

function tabelaAusente(message: string): boolean {
  return /hunter_leads_db|schema cache|does not exist/i.test(message);
}

function avisoTabela(): string {
  return "Aplique supabase/migrations/20261220_hunter_leads_db.sql no Supabase para ativar o Banco de Dados do Modo Hunter.";
}

function linhaDeOportunidade(
  item: OportunidadeConcorrencia,
  nicho: string,
): (Omit<HunterLeadSalvo, "id" | "created_at" | "abordada"> & {
  urlLegado?: string;
  urlsLegado?: string[];
}) | null {
  const nome = String(item.nome || "").trim().slice(0, 180);
  if (nome.length < 2) return null;
  const cidade = String(item.cidade || "").trim().slice(0, 80);
  const url = chaveUnicaHunterDb({
    url: item.concorrenteUrl,
    nome,
    cidade,
    semSite: Boolean(item.semSite) || urlGenericaHunterDb(item.concorrenteUrl),
  });
  if (!url) return null;
  const urlLegado = normalizarUrlHunterDb(item.concorrenteUrl);
  const urlLegadoWww =
    urlLegado.startsWith("https://") && !urlLegado.startsWith("https://www.")
      ? urlLegado.replace("https://", "https://www.")
      : "";
  const chaveOsmAntiga = `osm:${slugifyHunterDb(cidade) || "cidade"}:${slugifyHunterDb(nome) || "loja"}`;
  const cidadeUf = String(item.cidadeUF || item.cidade || "");
  const ufMatch = cidadeUf.match(/\b([A-Z]{2})\b/);
  return {
    url,
    urlLegado: urlLegado && urlLegado !== url ? urlLegado : undefined,
    urlsLegado: [...new Set([urlLegado, urlLegadoWww, chaveOsmAntiga].filter((item) => item && item !== url))],
    nome,
    cidade,
    uf: (ufMatch?.[1] || inferirEstado(item.cidade) || "").toUpperCase(),
    nicho: String(item.nicho || nicho || "").trim().slice(0, 80),
    concorrente: nomeConcorrenteHunterDb(
      item.plataformaDetectada || item.concorrenteNome || item.concorrenteUrl,
    ),
    whatsapp: normalizarWhatsappHunterDb(item.telefoneWhatsapp || ""),
    chance_migracao: Math.max(0, Math.min(100, Math.round(item.chanceMigracao || 55))),
    economia_estimada: Math.max(0, Math.round(item.economiaEstimadaMes || 0)),
  };
}

function deduplicarLinhasHunter(
  rows: Array<
    Omit<HunterLeadSalvo, "id" | "created_at" | "abordada"> & {
      urlLegado?: string;
      urlsLegado?: string[];
    }
  >,
) {
  const urls = new Set<string>();
  const saida: typeof rows = [];
  for (const row of rows) {
    if (!row.url || urls.has(row.url)) continue;
    urls.add(row.url);
    saida.push(row);
  }
  return saida;
}

function mensagemErroHunterDb(message: string): string {
  return tabelaAusente(message) ? avisoTabela() : message;
}

async function urlsJaSalvasHunterDb(
  supabase: SupabaseClient,
  urls: string[],
): Promise<{ urls: Set<string>; error?: string }> {
  const existentes = new Set<string>();
  const unicas = [...new Set(urls.filter(Boolean))];
  const lotes: string[][] = [];
  for (let i = 0; i < unicas.length; i += 150) {
    lotes.push(unicas.slice(i, i + 150));
  }
  const resultados = await Promise.all(
    lotes.map((lote) => supabase.from(TABELA).select("url").in("url", lote)),
  );
  for (const resultado of resultados) {
    if (resultado.error) return { urls: existentes, error: resultado.error.message };
    for (const row of resultado.data || []) {
      const url = String((row as { url?: string }).url || "");
      if (url) existentes.add(url);
    }
  }
  return { urls: existentes };
}

export async function salvarLeadsHunterDb(opts: {
  nicho: string;
  items: OportunidadeConcorrencia[];
  teto?: number;
}): Promise<{
  saved: number;
  jaExistiam: number;
  filtradas: number;
  warning?: string;
  saveError?: string;
}> {
  const mapeadas = opts.items
    .map((item) => linhaDeOportunidade(item, opts.nicho))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const teto = Math.max(1, Math.min(5000, Math.round(opts.teto || 500)));
  const rows = deduplicarLinhasHunter(mapeadas).slice(0, teto);
  const filtradas = Math.max(0, opts.items.length - rows.length);
  if (rows.length === 0) return { saved: 0, jaExistiam: 0, filtradas };
  try {
    const supabase = await obterClienteHunterDb();
    const lookup = await urlsJaSalvasHunterDb(
      supabase,
      rows.flatMap((row) => [row.url, ...(row.urlsLegado || []), row.urlLegado || ""]),
    );
    if (lookup.error && falhaCredencialHunterDb(lookup.error)) {
      const usuario = await clienteHunterDbUsuario();
      if (usuario) {
        const retryLookup = await urlsJaSalvasHunterDb(
          usuario,
          rows.flatMap((row) => [row.url, ...(row.urlsLegado || []), row.urlLegado || ""]),
        );
        if (!retryLookup.error) {
          lookup.urls = retryLookup.urls;
          lookup.error = undefined;
        }
      }
    }
    if (lookup.error) {
      const saveError = mensagemErroHunterDb(lookup.error);
      return { saved: 0, jaExistiam: 0, filtradas, warning: saveError, saveError };
    }
    const ineditas = rows
      .filter((row) => {
        if (lookup.urls.has(row.url)) return false;
        return !(row.urlsLegado || []).some((legado) => lookup.urls.has(legado));
      })
      .map(({ urlLegado: _urlLegado, urlsLegado: _urlsLegado, ...row }) => row);
    const jaExistiam = rows.length - ineditas.length;
    if (ineditas.length === 0) return { saved: 0, jaExistiam, filtradas };
    let saved = 0;
    for (let i = 0; i < ineditas.length; i += 250) {
      const lote = ineditas.slice(i, i + 250);
      let { error } = await supabase.from(TABELA).insert(lote);
      if (error && falhaCredencialHunterDb(error.message)) {
        const usuario = await clienteHunterDbUsuario();
        if (usuario) {
          const retry = await usuario.from(TABELA).insert(lote);
          error = retry.error;
        }
      }
      if (error) {
        const saveError = mensagemErroHunterDb(error.message);
        return { saved, jaExistiam, filtradas, warning: saveError, saveError };
      }
      saved += lote.length;
    }
    return { saved, jaExistiam, filtradas };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    const saveError = mensagemErroHunterDb(
      message || "Não foi possível gravar o Banco de Dados do Modo Hunter agora.",
    );
    return { saved: 0, jaExistiam: 0, filtradas, warning: saveError, saveError };
  }
}

export async function contarLeadsHunterDb(): Promise<{
  total: number;
  warning?: string;
}> {
  try {
    const supabase = await obterClienteHunterDb();
    const { count, error } = await supabase
      .from(TABELA)
      .select("id", { count: "exact", head: true });
    if (error) {
      if (falhaCredencialHunterDb(error.message)) {
        const usuario = await clienteHunterDbUsuario();
        if (usuario) {
          const retry = await usuario.from(TABELA).select("id", { count: "exact", head: true });
          if (!retry.error) return { total: retry.count || 0 };
        }
      }
      return {
        total: 0,
        warning: mensagemErroHunterDb(error.message),
      };
    }
    return { total: count || 0 };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      total: 0,
      warning: mensagemErroHunterDb(message || "Não foi possível ler o Banco de Dados do Modo Hunter."),
    };
  }
}

export async function contarLeadsHunterDbComWhatsapp(): Promise<{
  total: number;
  warning?: string;
}> {
  try {
    const supabase = await obterClienteHunterDb();
    const { count, error } = await supabase
      .from(TABELA)
      .select("id", { count: "exact", head: true })
      .neq("whatsapp", "");
    if (error) {
      return { total: 0, warning: mensagemErroHunterDb(error.message) };
    }
    return { total: count || 0 };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      total: 0,
      warning: mensagemErroHunterDb(message || "Não foi possível contar leads com WhatsApp."),
    };
  }
}

export async function listarLeadsHunterDb(filtro: HunterDbFiltro): Promise<{
  totalSalvas: number;
  totalFiltrado: number;
  totalComWhatsapp: number;
  leads: HunterLeadSalvo[];
  warning?: string;
}> {
  const limite = Math.min(50, Math.max(1, Math.round(filtro.limit || 50)));
  const offset = Math.max(0, Math.round(filtro.offset || 0));
  try {
    const supabase = await obterClienteHunterDb();
    let query = supabase.from(TABELA).select("*", { count: "exact" });
    const q = String(filtro.q || "").trim();
    if (q) {
      const like = `%${q.replace(/[%_]/g, "")}%`;
      query = query.or(`nome.ilike.${like},url.ilike.${like}`);
    }
    const cidade = String(filtro.cidade || "").trim();
    if (cidade) query = query.ilike("cidade", `%${cidade.replace(/[%_]/g, "")}%`);
    const uf = String(filtro.uf || "").trim().toUpperCase();
    if (uf) query = query.eq("uf", uf);
    const concorrente = String(filtro.concorrente || "").trim();
    if (concorrente && concorrente !== "todos") {
      query = query.eq("concorrente", nomeConcorrenteHunterDb(concorrente));
    }
    if (filtro.abordada === "nao") query = query.eq("abordada", false);
    if (filtro.abordada === "sim") query = query.eq("abordada", true);
    if (filtro.comWhatsapp) query = query.neq("whatsapp", "");
    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limite - 1);
    if (error) {
      return {
        totalSalvas: 0,
        totalFiltrado: 0,
        totalComWhatsapp: 0,
        leads: [],
        warning: tabelaAusente(error.message) ? avisoTabela() : error.message,
      };
    }
    const total = await contarLeadsHunterDb();
    const comWhatsapp = await contarLeadsHunterDbComWhatsapp();
    return {
      totalSalvas: total.total,
      totalFiltrado: count || 0,
      totalComWhatsapp: comWhatsapp.total,
      leads: (data || []) as HunterLeadSalvo[],
      warning: total.warning || comWhatsapp.warning,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      totalSalvas: 0,
      totalFiltrado: 0,
      totalComWhatsapp: 0,
      leads: [],
      warning: tabelaAusente(message) ? avisoTabela() : message,
    };
  }
}

export async function marcarLeadHunterDb(
  url: string,
  abordada: boolean,
): Promise<{ ok: boolean; warning?: string }> {
  const chave = ehChaveOsmHunterDb(url) || String(url || "").trim().toLowerCase().startsWith("osm:")
    ? normalizarUrlHunterDb(url)
    : normalizarUrlHunterDb(url);
  if (!chave) return { ok: false, warning: "Informe a URL da loja." };
  try {
    const supabase = await obterClienteHunterDb();
    const { error } = await supabase.from(TABELA).update({ abordada }).eq("url", chave);
    if (error) {
      return {
        ok: false,
        warning: tabelaAusente(error.message) ? avisoTabela() : "Não foi possível atualizar o status da loja.",
      };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      ok: false,
      warning: tabelaAusente(message) ? avisoTabela() : "Não foi possível atualizar o status da loja.",
    };
  }
}

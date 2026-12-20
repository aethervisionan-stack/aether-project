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
  limit?: number;
  offset?: number;
};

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

export function normalizarUrlHunterDb(raw: string): string {
  const value = String(raw || "").trim();
  if (!value) return "";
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
  return /hunter_leads_db|schema cache|does not exist|could not find/i.test(message);
}

function avisoTabela(): string {
  return "Aplique supabase/migrations/20261220_hunter_leads_db.sql no Supabase para ativar o Banco de Dados do Modo Hunter.";
}

function linhaDeOportunidade(
  item: OportunidadeConcorrencia,
  nicho: string,
): Omit<HunterLeadSalvo, "id" | "created_at" | "abordada"> | null {
  const url = normalizarUrlHunterDb(item.concorrenteUrl);
  if (!url) return null;
  const cidadeUf = String(item.cidadeUF || item.cidade || "");
  const ufMatch = cidadeUf.match(/\b([A-Z]{2})\b/);
  return {
    url,
    nome: String(item.nome || "").trim().slice(0, 180),
    cidade: String(item.cidade || "").trim().slice(0, 80),
    uf: (ufMatch?.[1] || inferirEstado(item.cidade) || "").toUpperCase(),
    nicho: String(item.nicho || nicho || "").trim().slice(0, 80),
    concorrente: nomeConcorrenteHunterDb(
      item.plataformaDetectada || item.concorrenteNome || item.concorrenteUrl,
    ),
    whatsapp: String(item.telefoneWhatsapp || "").replace(/\D/g, "").slice(0, 15),
    chance_migracao: Math.max(0, Math.min(100, Math.round(item.chanceMigracao || 55))),
    economia_estimada: Math.max(0, Math.round(item.economiaEstimadaMes || 0)),
  };
}

function deduplicarLinhasHunter(
  rows: Array<Omit<HunterLeadSalvo, "id" | "created_at" | "abordada">>,
) {
  const urls = new Set<string>();
  const whatsapps = new Set<string>();
  const nomes = new Set<string>();
  const saida: typeof rows = [];
  for (const row of rows) {
    const url = row.url;
    const whatsapp = row.whatsapp.replace(/\D/g, "");
    const nomeCidade = `${row.nome.trim().toLowerCase()}|${row.cidade.trim().toLowerCase()}`;
    if (!url || urls.has(url)) continue;
    if (whatsapp.length >= 10 && whatsapps.has(whatsapp)) continue;
    if (row.nome.trim().length >= 2 && nomes.has(nomeCidade)) continue;
    urls.add(url);
    if (whatsapp.length >= 10) whatsapps.add(whatsapp);
    if (row.nome.trim().length >= 2) nomes.add(nomeCidade);
    saida.push(row);
  }
  return saida;
}

export async function salvarLeadsHunterDb(opts: {
  nicho: string;
  items: OportunidadeConcorrencia[];
}): Promise<{ saved: number; warning?: string; saveError?: string }> {
  const rows = deduplicarLinhasHunter(
    opts.items
      .map((item) => linhaDeOportunidade(item, opts.nicho))
      .filter((item): item is NonNullable<typeof item> => Boolean(item)),
  ).slice(0, 500);
  if (rows.length === 0) return { saved: 0 };
  try {
    const supabase = clienteHunterDb();
    let saved = 0;
    const lotes = [rows.slice(0, 250), rows.slice(250, 500)].filter((lote) => lote.length > 0);
    for (const lote of lotes) {
      const { data, error } = await supabase
        .from(TABELA)
        .upsert(lote, {
          onConflict: "url",
          ignoreDuplicates: true,
        })
        .select("id");
      if (error) {
        const saveError = tabelaAusente(error.message)
          ? avisoTabela()
          : error.message || "Não foi possível gravar o Banco de Dados do Modo Hunter agora.";
        return { saved, warning: saveError, saveError };
      }
      saved += Array.isArray(data) ? data.length : 0;
    }
    return { saved };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    const saveError = tabelaAusente(message)
      ? avisoTabela()
      : message || "Não foi possível gravar o Banco de Dados do Modo Hunter agora.";
    return { saved: 0, warning: saveError, saveError };
  }
}

export async function contarLeadsHunterDb(): Promise<{
  total: number;
  warning?: string;
}> {
  try {
    const supabase = clienteHunterDb();
    const { count, error } = await supabase
      .from(TABELA)
      .select("id", { count: "planned", head: true });
    if (error) {
      return {
        total: 0,
        warning: tabelaAusente(error.message) ? avisoTabela() : "Não foi possível ler o Banco de Dados do Modo Hunter.",
      };
    }
    return { total: count || 0 };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      total: 0,
      warning: tabelaAusente(message) ? avisoTabela() : "Não foi possível ler o Banco de Dados do Modo Hunter.",
    };
  }
}

export async function listarLeadsHunterDb(filtro: HunterDbFiltro): Promise<{
  totalSalvas: number;
  totalFiltrado: number;
  leads: HunterLeadSalvo[];
  warning?: string;
}> {
  const limite = Math.min(100, Math.max(1, Math.round(filtro.limit || 40)));
  const offset = Math.max(0, Math.round(filtro.offset || 0));
  try {
    const supabase = clienteHunterDb();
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
    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limite - 1);
    if (error) {
      return {
        totalSalvas: 0,
        totalFiltrado: 0,
        leads: [],
        warning: tabelaAusente(error.message) ? avisoTabela() : "Não foi possível filtrar o Banco de Dados do Modo Hunter.",
      };
    }
    const total = await contarLeadsHunterDb();
    return {
      totalSalvas: total.total,
      totalFiltrado: count || 0,
      leads: (data || []) as HunterLeadSalvo[],
      warning: total.warning,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    return {
      totalSalvas: 0,
      totalFiltrado: 0,
      leads: [],
      warning: tabelaAusente(message) ? avisoTabela() : "Não foi possível filtrar o Banco de Dados do Modo Hunter.",
    };
  }
}

export async function marcarLeadHunterDb(
  url: string,
  abordada: boolean,
): Promise<{ ok: boolean; warning?: string }> {
  const chave = normalizarUrlHunterDb(url);
  if (!chave) return { ok: false, warning: "Informe a URL da loja." };
  try {
    const supabase = clienteHunterDb();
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

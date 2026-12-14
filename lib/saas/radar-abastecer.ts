import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { canonicalStoreUrl } from "@/lib/saas/hunter-concorrencia";
import {
  HUNTER_GEMINI_MODELS,
  listAffiliateGeminiModels,
} from "@/lib/saas/hunter-gemini-models";

export const ANALISE_MIGRACAO_MYN =
  "Oportunidade de migrar para a M Y N: vitrine 4K + IA Vision, R$ 70/mês com 30 dias de carência.";

export const NICHOS_RADAR = [
  "Hamburgueria",
  "Pizzaria",
  "Açaí",
  "Sushi",
  "Marmitaria",
  "Salão & Beleza",
  "Barbearia",
  "Disk Bebidas",
] as const;

const PLATAFORMAS: Array<{ nome: string; hosts: string[] }> = [
  { nome: "Anota AI", hosts: ["anota.ai"] },
  { nome: "Goomer", hosts: ["goomer.app", "goomer.com"] },
  { nome: "Cardápio Web", hosts: ["cardapioweb.com"] },
  { nome: "MenuDino", hosts: ["menudino.com"] },
  { nome: "OlaClick", hosts: ["olaclick.com"] },
  { nome: "Yooga", hosts: ["yooga.app"] },
  { nome: "Pedidos10", hosts: ["pedidos10.com.br"] },
  { nome: "Delivery Direto", hosts: ["deliverydireto.com.br"] },
  { nome: "InstaDelivery", hosts: ["instadelivery.com.br"] },
  { nome: "Trinks", hosts: ["trinks.com"] },
  { nome: "Avec", hosts: ["avec.app"] },
];

const CAPITAIS =
  "São Paulo, Rio de Janeiro, Belo Horizonte, Brasília, Curitiba, Porto Alegre, Salvador, Recife, Fortaleza, Manaus, Belém, Goiânia e Florianópolis";

export type LojaRadarInput = {
  nome: string;
  url: string;
  plataforma: string;
  nicho: string;
  cidade: string;
  analise_ia: string;
};

export type PublicacaoRadar = {
  publicadas: number;
  duplicadas: number;
  resumo: string;
};

function serviceRoleClient(): SupabaseClient {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY ausente no servidor.");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function quantidadeLote(raw: number): number {
  const value = Math.round(Number(raw) || 15);
  if (value < 15) return 15;
  if (value > 30) return 30;
  return value;
}

export function detectarPlataforma(url: string): string {
  const host = (() => {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return url.toLowerCase();
    }
  })();
  for (const item of PLATAFORMAS) {
    if (item.hosts.some((needle) => host.includes(needle))) return item.nome;
  }
  return "Site Próprio / Concorrência";
}

export function nomeDoSlug(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./i, "");
    const parts = parsed.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    const generic = /^(menu|cardapio|cardápio|home|index|app|loja|pedido|pedidos)$/i;
    const slug = !last || generic.test(last) ? host.split(".")[0] : last;
    const cleaned = decodeURIComponent(slug)
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[-_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length < 2) return "Loja";
    return cleaned
      .slice(0, 180)
      .replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
  } catch {
    return "Loja";
  }
}

export function parseListaRadar(
  texto: string,
  padrao: { nicho: string; cidade: string },
): { lojas: LojaRadarInput[]; invalidas: number } {
  const lojas: LojaRadarInput[] = [];
  let invalidas = 0;
  for (const rawLine of texto.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^nome\b/i.test(line)) continue;
    const parts = line.split("|").map((part) => part.trim()).filter(Boolean);
    const urlToken =
      parts.find((part) => /^https?:\/\//i.test(part)) ||
      parts.find((part) =>
        /^(?:https?:\/\/)?[\w.-]+\.[a-z]{2,}(?:\/\S*)?$/i.test(part),
      ) ||
      "";
    const url = canonicalStoreUrl(urlToken);
    if (!url) {
      invalidas += 1;
      continue;
    }
    const urlIndex = parts.findIndex((part) => canonicalStoreUrl(part) === url);
    const nomeInformado = urlIndex > 0 ? parts[0] : "";
    const cidade = (urlIndex >= 0 ? parts[urlIndex + 1] : "") || padrao.cidade;
    const nicho = (urlIndex >= 0 ? parts[urlIndex + 2] : "") || padrao.nicho;
    lojas.push({
      nome: (nomeInformado || nomeDoSlug(url)).slice(0, 180),
      url: url.slice(0, 500),
      plataforma: detectarPlataforma(url).slice(0, 80),
      nicho: (nicho || "Geral").slice(0, 80),
      cidade: (cidade || "Brasil").slice(0, 120),
      analise_ia: ANALISE_MIGRACAO_MYN,
    });
  }
  return { lojas, invalidas };
}

export async function inserirLojasGlobais(
  items: LojaRadarInput[],
): Promise<PublicacaoRadar> {
  const uniq = new Map<string, LojaRadarInput>();
  let repetidasNoLote = 0;
  for (const item of items) {
    const url = canonicalStoreUrl(item.url);
    if (!url || item.nome.trim().length < 2) continue;
    if (uniq.has(url)) {
      repetidasNoLote += 1;
      continue;
    }
    uniq.set(url, { ...item, url });
  }
  const rows = [...uniq.values()];
  if (rows.length === 0) {
    return {
      publicadas: 0,
      duplicadas: repetidasNoLote,
      resumo: `0 novas lojas publicadas no Radar Global (${repetidasNoLote} duplicadas ignoradas).`,
    };
  }

  const supabase = serviceRoleClient();
  const existentes = new Set<string>();
  for (let i = 0; i < rows.length; i += 50) {
    const slice = rows.slice(i, i + 50).flatMap((row) => [row.url, `${row.url}/`]);
    const { data, error } = await supabase.from("lojas_globais").select("url").in("url", slice);
    if (error) {
      const missing =
        error.code === "42P01" ||
        error.code === "PGRST205" ||
        /lojas_globais|schema cache/i.test(error.message || "");
      throw new Error(
        missing
          ? "Aplique supabase/migrations/20261214_lojas_globais_byok.sql no Supabase."
          : "Não foi possível ler o Radar Global.",
      );
    }
    for (const row of data || []) {
      const key = canonicalStoreUrl(String((row as { url?: string }).url || ""));
      if (key) existentes.add(key);
    }
  }

  const novas = rows.filter((row) => !existentes.has(row.url));
  const duplicadas = repetidasNoLote + (rows.length - novas.length);
  if (novas.length > 0) {
    const { error } = await supabase.from("lojas_globais").insert(
      novas.map((row) => ({
        nome: row.nome.slice(0, 180),
        url: row.url.slice(0, 500),
        plataforma: row.plataforma.slice(0, 80),
        nicho: row.nicho.slice(0, 80),
        cidade: row.cidade.slice(0, 120),
        analise_ia: (row.analise_ia || ANALISE_MIGRACAO_MYN).slice(0, 500),
        status: "validada",
      })),
    );
    if (error) {
      throw new Error("Não foi possível publicar as lojas no Radar Global.");
    }
  }
  const publicadas = novas.length;
  return {
    publicadas,
    duplicadas,
    resumo: `${publicadas} novas lojas publicadas no Radar Global (${duplicadas} duplicadas ignoradas).`,
  };
}

function adminGeminiKey(): string {
  const key = String(process.env.GEMINI_API_KEY || "").trim();
  if (!key || /COLE_AQUI|YOUR_|REPLACE|SUA_CHAVE/i.test(key)) return "";
  return key;
}

function textoGemini(payload: unknown): string {
  const data = payload as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || "").join("\n").trim();
}

async function gerarConteudo(
  model: string,
  apiKey: string,
  prompt: string,
  tool: "googleSearch" | "google_search" = "googleSearch",
): Promise<unknown> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ [tool]: {} }],
      generationConfig: { maxOutputTokens: 8192 },
    }),
  });
  const raw = await res.text();
  const safe = raw.replace(/AIza[A-Za-z0-9_-]+/g, "[chave]").slice(0, 400);
  if (!res.ok) {
    console.error("[Radar Admin Error]", model, res.status, safe);
    const modelMissing =
      res.status === 404 ||
      /not found|is not supported|unknown model|not available/i.test(safe);
    const toolRejected = /google_search|googleSearch|Cannot find field|Invalid JSON payload/i.test(safe);
    if (!modelMissing && res.status === 400 && tool === "googleSearch" && toolRejected) {
      return gerarConteudo(model, apiKey, prompt, "google_search");
    }
    const err = new Error(
      res.status === 429
        ? "A chave do Admin atingiu o limite gratuito do Google. Use a importação por lista ou tente de novo em instantes."
        : "A busca do Admin no Google não foi concluída.",
    );
    (err as Error & { status?: number }).status = modelMissing ? 404 : res.status;
    throw err;
  }
  return JSON.parse(raw) as unknown;
}

export async function abastecerRadarPorBusca(opts: {
  nicho: string;
  cidade: string;
  capitais: boolean;
  quantidade: number;
}): Promise<PublicacaoRadar> {
  const apiKey = adminGeminiKey();
  if (!apiKey) {
    throw new Error("Configure GEMINI_API_KEY para o abastecimento automático.");
  }
  const nicho = opts.nicho.trim().slice(0, 80);
  if (nicho.length < 2) throw new Error("Informe o nicho.");
  const quantidade = quantidadeLote(opts.quantidade);
  const cidade = opts.capitais
    ? `as principais capitais do Brasil (${CAPITAIS})`
    : opts.cidade.trim().slice(0, 80) || "Brasil";
  const hosts = PLATAFORMAS.flatMap((item) => item.hosts).join(", ");
  const prompt = `Encontre ${quantidade} comércios REAIS e ativos do nicho "${nicho}" em ${cidade} que já usam cardápio digital ou agenda de uma destas plataformas: ${hosts}.
Use a busca do Google. Cada URL precisa estar em um desses domínios (incluindo subdomínio da loja).
Ignore franquias nacionais, diretórios e páginas iniciais das plataformas.
Retorne EXCLUSIVAMENTE um array JSON, sem markdown, com ${quantidade} objetos:
[{"nome":"","url":"https://","cidade":""}]`;

  const listed = await listAffiliateGeminiModels(apiKey);
  if (!listed.ok && listed.status !== 0 && listed.status !== 502) {
    console.error("[Radar Admin Error]", listed.status, listed.reason);
    throw new Error(
      listed.status === 429
        ? "A chave do Admin atingiu o limite gratuito do Google. Use a importação por lista ou tente de novo em instantes."
        : "A chave Gemini do Admin foi recusada.",
    );
  }
  const models =
    listed.ok && listed.models.length > 0
      ? listed.models.slice(0, 4)
      : [...HUNTER_GEMINI_MODELS];

  let payload: unknown = null;
  for (const model of models) {
    try {
      payload = await gerarConteudo(model, apiKey, prompt);
      break;
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 404) continue;
      throw err;
    }
  }
  if (!payload) {
    throw new Error("Nenhum modelo do Gemini aceitou a busca do Admin.");
  }

  const text = textoGemini(payload);
  const match = text.match(/\[[\s\S]*\]/);
  let rows: unknown[] = [];
  if (match) {
    try {
      const parsed = JSON.parse(match[0]) as unknown;
      if (Array.isArray(parsed)) rows = parsed;
    } catch (err) {
      console.error("[Radar Admin Error]", "parse", err instanceof Error ? err.message : "json");
    }
  }

  const lojas: LojaRadarInput[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const url = canonicalStoreUrl(String(record.url || record.link || ""));
    if (!url) continue;
    const plataforma = detectarPlataforma(url);
    if (plataforma === "Site Próprio / Concorrência") continue;
    const nome = String(record.nome || "").trim() || nomeDoSlug(url);
    const cidadeLoja = opts.capitais
      ? String(record.cidade || "Brasil").trim()
      : String(record.cidade || opts.cidade || "Brasil").trim();
    lojas.push({
      nome: nome.slice(0, 180),
      url,
      plataforma,
      nicho,
      cidade: cidadeLoja.slice(0, 120),
      analise_ia: ANALISE_MIGRACAO_MYN,
    });
    if (lojas.length >= quantidade) break;
  }
  if (lojas.length === 0) {
    throw new Error(
      "A busca não encontrou cardápios nessas plataformas. Tente outra cidade ou cole os links.",
    );
  }
  return inserirLojasGlobais(lojas);
}

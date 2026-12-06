/** Hunter na Concorrência — find shops on Brazilian delivery/cardápio platforms. */

import { GoogleGenAI } from "@google/genai";

export const CONCORRENTES = [
  {
    id: "anota",
    nome: "Anota AI",
    host: "anota.ai",
    label: "anota.ai",
  },
  {
    id: "goomer",
    nome: "Goomer",
    host: "goomer.app",
    label: "goomer.app",
  },
  {
    id: "cardapioweb",
    nome: "Cardápio Web",
    host: "cardapioweb.com",
    label: "cardapioweb.com",
  },
  {
    id: "menudino",
    nome: "Menudino",
    host: "menudino.com",
    label: "menudino.com",
  },
  {
    id: "olaclick",
    nome: "OlaClick",
    host: "olaclick.com",
    label: "olaclick.com",
  },
  {
    id: "brendi",
    nome: "Brendi",
    host: "brendi.com.br",
    label: "brendi.com.br",
  },
] as const;

export type ConcorrenteId = (typeof CONCORRENTES)[number]["id"];

export type OportunidadeConcorrencia = {
  nome: string;
  cidade: string;
  concorrenteNome: string;
  concorrenteUrl: string;
  telefoneWhatsapp: string;
  economiaEstimadaMes: number;
  motivoOportunidade: string;
};

export type HunterConcorrenciaResult = {
  source: "gemini_search" | "public_search" | "gemini";
  oportunidades: OportunidadeConcorrencia[];
};

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MAX_RESULTS = 10;
const GEMINI_MODEL =
  process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";

function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const k = key.trim();
  if (!k) return true;
  const upper = k.toUpperCase();
  if (upper === PLACEHOLDER_KEY) return true;
  if (upper.startsWith("COLE_AQUI")) return true;
  if (
    upper.includes("YOUR_") ||
    upper.includes("REPLACE") ||
    upper.includes("SUA_CHAVE")
  ) {
    return true;
  }
  return false;
}

function extractJsonArray(raw: string): unknown[] {
  let text = String(raw || "").trim();
  text = text.replace(/^\uFEFF/, "").replace(/^[\u200B-\u200D\u2060]+/, "");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) text = fenced[1].trim();

  const tryParse = (s: string): unknown[] | null => {
    try {
      const parsed = JSON.parse(s) as unknown;
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object") {
        const obj = parsed as Record<string, unknown>;
        if (Array.isArray(obj.oportunidades)) return obj.oportunidades;
        if (Array.isArray(obj.results)) return obj.results;
        if (Array.isArray(obj.lojas)) return obj.lojas;
      }
    } catch {
      /* continue */
    }
    return null;
  };

  const direct = tryParse(text);
  if (direct) return direct;

  const startArr = text.indexOf("[");
  const endArr = text.lastIndexOf("]");
  if (startArr >= 0 && endArr > startArr) {
    const sliced = tryParse(text.slice(startArr, endArr + 1));
    if (sliced) return sliced;
  }

  const startObj = text.indexOf("{");
  const endObj = text.lastIndexOf("}");
  if (startObj >= 0 && endObj > startObj) {
    const sliced = tryParse(text.slice(startObj, endObj + 1));
    if (sliced) return sliced;
  }

  throw new Error("JSON de oportunidades não encontrado.");
}

function normalizePhone(raw: string): string {
  const d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("55") && d.length >= 12) return d;
  if (d.length >= 10 && d.length <= 11) return `55${d}`;
  return d;
}

function normalizeUrl(raw: string, hostHint?: string): string {
  let v = String(raw || "").trim();
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (hostHint && !u.hostname.includes(hostHint.replace(/^www\./, ""))) {
      // keep as-is if already absolute; host filter is soft
    }
    return u.toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

function matchConcorrente(
  rawNome: string,
  rawUrl: string,
  filterId?: string,
): (typeof CONCORRENTES)[number] | null {
  const url = rawUrl.toLowerCase();
  const nome = rawNome.toLowerCase();
  const list = filterId
    ? CONCORRENTES.filter((c) => c.id === filterId || c.host === filterId)
    : [...CONCORRENTES];

  for (const c of list) {
    if (url.includes(c.host) || nome.includes(c.host) || nome.includes(c.nome.toLowerCase())) {
      return c;
    }
  }
  if (filterId) {
    return (
      CONCORRENTES.find((c) => c.id === filterId || c.host === filterId) || null
    );
  }
  return null;
}

function estimateEconomia(nicho: string): number {
  const n = nicho.toLowerCase();
  if (n.includes("pizza") || n.includes("burger") || n.includes("delivery")) {
    return 2100;
  }
  if (n.includes("restaurante") || n.includes("comida")) {
    return 1500;
  }
  return 1100;
}

function toOportunidade(
  row: Record<string, unknown>,
  cidade: string,
  filterId?: string,
): OportunidadeConcorrencia | null {
  const nome = String(row.nome || row.nomeLoja || row.loja || "").trim();
  if (!nome || nome.length < 2) return null;

  const concorrenteUrl = normalizeUrl(
    String(row.concorrenteUrl || row.url || row.link || ""),
  );
  const matched = matchConcorrente(
    String(row.concorrenteNome || row.plataforma || ""),
    concorrenteUrl,
    filterId,
  );
  if (!matched && filterId) return null;
  if (!concorrenteUrl && !matched) return null;

  const concorrenteNome = matched?.nome || String(row.concorrenteNome || "Concorrente").trim();
  const url =
    concorrenteUrl ||
    (matched ? `https://${matched.host}` : "");

  const telefone = normalizePhone(
    String(row.telefoneWhatsapp || row.telefone || row.whatsapp || ""),
  );

  const economiaRaw = Number(row.economiaEstimadaMes ?? row.economia ?? NaN);
  const economiaEstimadaMes =
    Number.isFinite(economiaRaw) && economiaRaw > 0
      ? Math.round(economiaRaw)
      : estimateEconomia(String(row.nicho || ""));

  const motivo =
    String(row.motivoOportunidade || row.motivo || "").trim() ||
    `Já paga comissão em ${concorrenteNome}; na Vitrine fica R$ 70/mês fixos e 0% por pedido.`;

  return {
    nome,
    cidade: String(row.cidade || cidade).trim() || cidade,
    concorrenteNome,
    concorrenteUrl: url,
    telefoneWhatsapp: telefone,
    economiaEstimadaMes,
    motivoOportunidade: motivo.slice(0, 280),
  };
}

function dedupe(
  items: OportunidadeConcorrencia[],
): OportunidadeConcorrencia[] {
  const seen = new Set<string>();
  const out: OportunidadeConcorrencia[] = [];
  for (const item of items) {
    const key = `${item.nome.toLowerCase()}|${item.concorrenteUrl.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, MAX_RESULTS);
}

async function publicSearchSeeds(
  cidade: string,
  nicho: string,
  concorrenteFilter?: string,
): Promise<OportunidadeConcorrencia[]> {
  const platforms = concorrenteFilter
    ? CONCORRENTES.filter(
        (c) =>
          c.id === concorrenteFilter ||
          c.host === concorrenteFilter ||
          c.label === concorrenteFilter,
      )
    : [...CONCORRENTES];

  const seeds: OportunidadeConcorrencia[] = [];
  const nicheLabel = nicho.trim() || "restaurante delivery";

  await Promise.all(
    platforms.slice(0, 4).map(async (platform) => {
      const q = encodeURIComponent(
        `site:${platform.host} ${nicheLabel} ${cidade}`,
      );
      const url = `https://html.duckduckgo.com/html/?q=${q}`;
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        const res = await fetch(url, {
          signal: ctrl.signal,
          headers: {
            "User-Agent":
              "VitrineHunterConcorrencia/1.0 (parceiros; contact@vitrine.local)",
            Accept: "text/html",
          },
        });
        clearTimeout(timer);
        if (!res.ok) return;
        const html = await res.text();
        const linkRe =
          /uddg=([^&"]+)|href="(https?:\/\/[^"]*?(?:anota\.ai|goomer\.app|cardapioweb\.com|menudino\.com|olaclick\.com|brendi\.com\.br)[^"]*)"/gi;
        let match: RegExpExecArray | null;
        let count = 0;
        while ((match = linkRe.exec(html)) && count < 3) {
          const encoded = match[1];
          const direct = match[2];
          let found = "";
          if (encoded) {
            try {
              found = decodeURIComponent(encoded);
            } catch {
              found = encoded;
            }
          } else if (direct) {
            found = direct;
          }
          found = normalizeUrl(found, platform.host);
          if (!found || !found.includes(platform.host)) continue;
          if (found.includes("duckduckgo")) continue;
          const pathBits = found
            .replace(/^https?:\/\//, "")
            .split("/")
            .filter(Boolean);
          const slug = pathBits[pathBits.length - 1] || pathBits[1] || "";
          const nomeGuess = slug
            .replace(/[-_]+/g, " ")
            .replace(/\.(html|php)$/i, "")
            .trim();
          if (!nomeGuess || nomeGuess.length < 3) continue;
          seeds.push({
            nome: nomeGuess.replace(/\b\w/g, (c) => c.toUpperCase()),
            cidade,
            concorrenteNome: platform.nome,
            concorrenteUrl: found,
            telefoneWhatsapp: "",
            economiaEstimadaMes: estimateEconomia(nicheLabel),
            motivoOportunidade: `Listagem pública em ${platform.label} — oportunidade de migrar para site próprio com R$ 70/mês e 0% por pedido.`,
          });
          count += 1;
        }
      } catch {
        /* ignore network failures */
      }
    }),
  );

  return dedupe(seeds);
}

async function geminiFindOportunidades(opts: {
  cidade: string;
  nicho: string;
  concorrenteFilter?: string;
  seeds: OportunidadeConcorrencia[];
  withSearch: boolean;
}): Promise<OportunidadeConcorrencia[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    return opts.seeds;
  }

  const platforms = opts.concorrenteFilter
    ? CONCORRENTES.filter(
        (c) =>
          c.id === opts.concorrenteFilter ||
          c.host === opts.concorrenteFilter ||
          c.label === opts.concorrenteFilter,
      )
    : [...CONCORRENTES];

  const platformList = platforms
    .map((p) => `${p.nome} (${p.host})`)
    .join(", ");

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const prompt = `Você é um hunter B2B no Brasil. Encontre lojas/restaurantes REAIS em ${opts.cidade} que usam cardápio digital nestas plataformas: ${platformList}.

Nicho (opcional): ${opts.nicho || "delivery / comida"}
Seeds de busca pública (podem estar incompletos):
${JSON.stringify(opts.seeds.slice(0, 12))}

Devolva APENAS um JSON array (sem markdown) com até ${MAX_RESULTS} objetos:
[
  {
    "nome": string,
    "cidade": string,
    "concorrenteNome": string,
    "concorrenteUrl": string,
    "telefoneWhatsapp": string,
    "economiaEstimadaMes": number,
    "motivoOportunidade": string
  }
]

Regras:
- Priorize URLs reais nos hosts: ${platforms.map((p) => p.host).join(", ")}.
- telefoneWhatsapp só com dígitos (DDI 55) se confiante; senão "".
- economiaEstimadaMes: economia mensal estimada vs comissão de marketplace (800–2500).
- motivoOportunidade: 1 frase curta em pt-BR (por que migrar para Vitrine R$ 70/mês, 0% por pedido).
- Não invente URLs de outros domínios.
- Máximo ${MAX_RESULTS} itens.`;

  const config: Record<string, unknown> = {
    temperature: 0.4,
    maxOutputTokens: 4096,
  };
  if (opts.withSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
    config,
  });

  const text =
    typeof response.text === "string"
      ? response.text
      : String((response as { text?: string }).text || "");

  if (!text.trim()) return opts.seeds;

  const arr = extractJsonArray(text);
  const out: OportunidadeConcorrencia[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const opp = toOportunidade(
      item as Record<string, unknown>,
      opts.cidade,
      opts.concorrenteFilter,
    );
    if (opp) out.push(opp);
  }

  if (out.length === 0) return opts.seeds;
  return dedupe([...out, ...opts.seeds]);
}

/**
 * Prospect shops on Brazilian cardápio/delivery SaaS competitors.
 */
export async function searchHunterConcorrencia(opts: {
  cidade: string;
  nicho?: string;
  concorrente?: string;
}): Promise<HunterConcorrenciaResult> {
  const cidade = String(opts.cidade || "").trim();
  if (!cidade) throw new Error("Informe a cidade.");

  const nicho = String(opts.nicho || "").trim();
  const concorrente = String(opts.concorrente || "").trim().toLowerCase();

  const seeds = await publicSearchSeeds(cidade, nicho, concorrente || undefined);

  try {
    const withSearch = await geminiFindOportunidades({
      cidade,
      nicho,
      concorrenteFilter: concorrente || undefined,
      seeds,
      withSearch: true,
    });
    if (withSearch.length > 0) {
      return { source: "gemini_search", oportunidades: withSearch };
    }
  } catch (err) {
    console.warn(
      "[hunter-concorrencia] Gemini+Search falhou:",
      err instanceof Error ? err.message : err,
    );
  }

  try {
    const plain = await geminiFindOportunidades({
      cidade,
      nicho,
      concorrenteFilter: concorrente || undefined,
      seeds,
      withSearch: false,
    });
    if (plain.length > 0) {
      return {
        source: seeds.length > 0 ? "public_search" : "gemini",
        oportunidades: plain,
      };
    }
  } catch (err) {
    console.warn(
      "[hunter-concorrencia] Gemini fallback falhou:",
      err instanceof Error ? err.message : err,
    );
  }

  if (seeds.length > 0) {
    return { source: "public_search", oportunidades: seeds };
  }

  return { source: "gemini", oportunidades: [] };
}

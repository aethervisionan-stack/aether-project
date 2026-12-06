/** Hunter na Concorrência — national scan of marketplace/cardápio platforms. */

import { GoogleGenAI } from "@google/genai";

export const HUNTER_PAISES = [
  { code: "BR", label: "Brasil", flag: "🇧🇷", ddi: "55", lang: "pt-BR", region: "Brasil" },
  { code: "PT", label: "Portugal", flag: "🇵🇹", ddi: "351", lang: "pt-PT", region: "Portugal" },
  { code: "US", label: "Estados Unidos", flag: "🇺🇸", ddi: "1", lang: "en-US", region: "United States" },
  { code: "ES", label: "Espanha", flag: "🇪🇸", ddi: "34", lang: "es-ES", region: "España" },
  { code: "MX", label: "México", flag: "🇲🇽", ddi: "52", lang: "es-MX", region: "México" },
] as const;

export type HunterPaisCode = (typeof HUNTER_PAISES)[number]["code"];

export const CONCORRENTES = [
  {
    id: "ifood",
    nome: "iFood",
    host: "ifood.com.br",
    hosts: ["ifood.com.br", "ifood.com"],
    label: "iFood",
    paises: ["BR"] as HunterPaisCode[],
  },
  {
    id: "99food",
    nome: "99Food",
    host: "99food.com",
    hosts: ["99food.com", "99app.com"],
    label: "99Food",
    paises: ["BR"] as HunterPaisCode[],
  },
  {
    id: "anota",
    nome: "Anota AI",
    host: "anota.ai",
    hosts: ["anota.ai"],
    label: "Anota AI",
    paises: ["BR"] as HunterPaisCode[],
  },
  {
    id: "goomer",
    nome: "Goomer",
    host: "goomer.app",
    hosts: ["goomer.app"],
    label: "Goomer",
    paises: ["BR"] as HunterPaisCode[],
  },
  {
    id: "cardapioweb",
    nome: "Cardápio Web",
    host: "cardapioweb.com",
    hosts: ["cardapioweb.com"],
    label: "Cardápio Web",
    paises: ["BR"] as HunterPaisCode[],
  },
  {
    id: "menudino",
    nome: "MenuDino",
    host: "menudino.com",
    hosts: ["menudino.com"],
    label: "MenuDino",
    paises: ["BR", "PT"] as HunterPaisCode[],
  },
  {
    id: "olaclick",
    nome: "OlaClick",
    host: "olaclick.com",
    hosts: ["olaclick.com"],
    label: "OlaClick",
    paises: ["BR", "MX", "ES"] as HunterPaisCode[],
  },
  {
    id: "brendi",
    nome: "Brendi",
    host: "brendi.com.br",
    hosts: ["brendi.com.br"],
    label: "Brendi",
    paises: ["BR"] as HunterPaisCode[],
  },
] as const;

export type ConcorrenteId = (typeof CONCORRENTES)[number]["id"];

/** Capitals + mid cities for national variety per country. */
export const HUNTER_CIDADES_NACIONAIS: Record<HunterPaisCode, string[]> = {
  BR: [
    "São Paulo, SP",
    "Rio de Janeiro, RJ",
    "Belo Horizonte, MG",
    "Curitiba, PR",
    "Porto Alegre, RS",
    "Brasília, DF",
    "Salvador, BA",
    "Recife, PE",
    "Fortaleza, CE",
    "Campinas, SP",
    "Goiânia, GO",
    "Florianópolis, SC",
    "Manaus, AM",
    "Belém, PA",
    "Ribeirão Preto, SP",
  ],
  PT: [
    "Lisboa",
    "Porto",
    "Braga",
    "Coimbra",
    "Faro",
    "Aveiro",
    "Setúbal",
  ],
  US: [
    "New York, NY",
    "Los Angeles, CA",
    "Chicago, IL",
    "Miami, FL",
    "Austin, TX",
    "Seattle, WA",
    "Atlanta, GA",
  ],
  ES: [
    "Madrid",
    "Barcelona",
    "Valencia",
    "Sevilla",
    "Málaga",
    "Bilbao",
  ],
  MX: [
    "Ciudad de México",
    "Guadalajara",
    "Monterrey",
    "Puebla",
    "Querétaro",
    "Cancún",
  ],
};

export type OportunidadeConcorrencia = {
  nome: string;
  cidade: string;
  cidadeUF: string;
  pais: HunterPaisCode;
  concorrenteNome: string;
  concorrenteUrl: string;
  telefoneWhatsapp: string;
  economiaEstimadaMes: number;
  motivoOportunidade: string;
};

export type HunterConcorrenciaKpis = {
  lojasEncontradas: number;
  economiaTotalMes: number;
  ticketMedioEconomia: number;
  plataformas: number;
  pais: HunterPaisCode;
  paisLabel: string;
};

export type HunterConcorrenciaResult = {
  source: "gemini_search" | "public_search" | "gemini";
  oportunidades: OportunidadeConcorrencia[];
  kpis: HunterConcorrenciaKpis;
};

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MIN_RESULTS = 15;
const MAX_RESULTS = 25;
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

export function resolveHunterPais(
  raw: string | undefined | null,
): (typeof HUNTER_PAISES)[number] {
  const code = String(raw || "BR")
    .trim()
    .toUpperCase() as HunterPaisCode;
  return HUNTER_PAISES.find((p) => p.code === code) || HUNTER_PAISES[0];
}

export function concorrentesForPais(
  pais: HunterPaisCode,
  filterId?: string,
): (typeof CONCORRENTES)[number][] {
  const byPais = CONCORRENTES.filter((c) =>
    (c.paises as readonly string[]).includes(pais),
  );
  if (!filterId || filterId === "todas" || filterId === "all") {
    return [...byPais];
  }
  const fid = filterId.toLowerCase();
  return byPais.filter(
    (c) =>
      c.id === fid ||
      c.host === fid ||
      c.label.toLowerCase() === fid ||
      c.nome.toLowerCase() === fid,
  );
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

function normalizePhone(raw: string, ddi: string): string {
  const d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith(ddi) && d.length >= ddi.length + 8) return d;
  if (d.length >= 8 && d.length <= 11) return `${ddi}${d}`;
  return d;
}

function normalizeUrl(raw: string): string {
  let v = String(raw || "").trim();
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    return new URL(v).toString().replace(/\/$/, "");
  } catch {
    return "";
  }
}

function hostMatches(
  url: string,
  platform: (typeof CONCORRENTES)[number],
): boolean {
  const u = url.toLowerCase();
  return platform.hosts.some((h) => u.includes(h));
}

function matchConcorrente(
  rawNome: string,
  rawUrl: string,
  pais: HunterPaisCode,
  filterId?: string,
): (typeof CONCORRENTES)[number] | null {
  const url = rawUrl.toLowerCase();
  const nome = rawNome.toLowerCase();
  const list = concorrentesForPais(pais, filterId);

  for (const c of list) {
    if (
      hostMatches(url, c) ||
      nome.includes(c.host) ||
      nome.includes(c.nome.toLowerCase()) ||
      nome.includes(c.id)
    ) {
      return c;
    }
  }
  if (filterId && filterId !== "todas") {
    return (
      CONCORRENTES.find(
        (c) => c.id === filterId || c.host === filterId,
      ) || null
    );
  }
  return null;
}

function estimateEconomia(nicho: string, pais: HunterPaisCode): number {
  const n = nicho.toLowerCase();
  const base =
    n.includes("pizza") || n.includes("burger") || n.includes("delivery")
      ? 2400
      : n.includes("restaurante") || n.includes("comida") || n.includes("food")
        ? 1800
        : 1200;
  if (pais === "US") return Math.round(base * 1.2);
  if (pais === "PT" || pais === "ES") return Math.round(base * 0.85);
  return base;
}

function toOportunidade(
  row: Record<string, unknown>,
  paisMeta: (typeof HUNTER_PAISES)[number],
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
    paisMeta.code,
    filterId,
  );
  if (!matched && filterId && filterId !== "todas") return null;
  if (!concorrenteUrl && !matched) return null;

  const concorrenteNome =
    matched?.nome || String(row.concorrenteNome || "Concorrente").trim();
  const url = concorrenteUrl || (matched ? `https://${matched.host}` : "");

  const telefone = normalizePhone(
    String(row.telefoneWhatsapp || row.telefone || row.whatsapp || ""),
    paisMeta.ddi,
  );

  const economiaRaw = Number(
    row.economiaEstimadaMes ?? row.economiaEstimada ?? row.economia ?? NaN,
  );
  const economiaEstimadaMes =
    Number.isFinite(economiaRaw) && economiaRaw > 0
      ? Math.round(economiaRaw)
      : estimateEconomia(String(row.nicho || ""), paisMeta.code);

  const cidadeUF =
    String(row.cidadeUF || row.cidade_uf || "").trim() ||
    String(row.cidade || row.city || "").trim() ||
    paisMeta.region;
  const cidade = String(row.cidade || row.city || cidadeUF).trim() || cidadeUF;

  const motivo =
    String(row.motivoOportunidade || row.motivo || "").trim() ||
    `Paga ~27% em ${concorrenteNome}; na Vitrine R$ 70/mês fixos, 0% por pedido e 10% off no cardápio próprio.`;

  return {
    nome,
    cidade,
    cidadeUF,
    pais: paisMeta.code,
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
    const key = `${item.nome.toLowerCase()}|${item.cidadeUF.toLowerCase()}|${item.concorrenteUrl.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out.slice(0, MAX_RESULTS);
}

function buildKpis(
  oportunidades: OportunidadeConcorrencia[],
  paisMeta: (typeof HUNTER_PAISES)[number],
): HunterConcorrenciaKpis {
  const economiaTotalMes = oportunidades.reduce(
    (acc, o) => acc + (o.economiaEstimadaMes || 0),
    0,
  );
  const plataformas = new Set(
    oportunidades.map((o) => o.concorrenteNome.toLowerCase()),
  ).size;
  return {
    lojasEncontradas: oportunidades.length,
    economiaTotalMes,
    ticketMedioEconomia:
      oportunidades.length > 0
        ? Math.round(economiaTotalMes / oportunidades.length)
        : 0,
    plataformas,
    pais: paisMeta.code,
    paisLabel: paisMeta.label,
  };
}

async function publicSearchSeeds(
  paisMeta: (typeof HUNTER_PAISES)[number],
  nicho: string,
  concorrenteFilter?: string,
  cidadeHint?: string,
): Promise<OportunidadeConcorrencia[]> {
  const platforms = concorrentesForPais(paisMeta.code, concorrenteFilter);
  const seeds: OportunidadeConcorrencia[] = [];
  const nicheLabel = nicho.trim() || "restaurante delivery";
  const cities = cidadeHint?.trim()
    ? [cidadeHint.trim()]
    : HUNTER_CIDADES_NACIONAIS[paisMeta.code].slice(0, 6);

  await Promise.all(
    platforms.slice(0, 6).flatMap((platform) =>
      cities.slice(0, 3).map(async (city) => {
        const q = encodeURIComponent(
          `site:${platform.host} ${nicheLabel} ${city}`,
        );
        const url = `https://html.duckduckgo.com/html/?q=${q}`;
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 7000);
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
          const linkRe = /uddg=([^&"]+)|href="(https?:\/\/[^"]+)"/gi;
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
            found = normalizeUrl(found);
            if (!found || !hostMatches(found, platform)) continue;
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
              cidade: city,
              cidadeUF: city,
              pais: paisMeta.code,
              concorrenteNome: platform.nome,
              concorrenteUrl: found,
              telefoneWhatsapp: "",
              economiaEstimadaMes: estimateEconomia(nicheLabel, paisMeta.code),
              motivoOportunidade: `Listagem em ${platform.label} (${city}) — migrar p/ Vitrine R$ 70/mês, 0% pedido, 10% off vs apps (~27%).`,
            });
            count += 1;
          }
        } catch {
          /* ignore */
        }
      }),
    ),
  );

  return dedupe(seeds);
}

async function geminiFindOportunidades(opts: {
  paisMeta: (typeof HUNTER_PAISES)[number];
  nicho: string;
  concorrenteFilter?: string;
  cidadeHint?: string;
  seeds: OportunidadeConcorrencia[];
  withSearch: boolean;
}): Promise<OportunidadeConcorrencia[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    return opts.seeds;
  }

  const platforms = concorrentesForPais(
    opts.paisMeta.code,
    opts.concorrenteFilter,
  );
  if (platforms.length === 0) return opts.seeds;

  const platformList = platforms
    .map((p) => `${p.nome} (${p.hosts.join(", ")})`)
    .join(", ");
  const cities = opts.cidadeHint?.trim()
    ? [opts.cidadeHint.trim()]
    : HUNTER_CIDADES_NACIONAIS[opts.paisMeta.code];

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const prompt = `Você é um hunter B2B NACIONAL em ${opts.paisMeta.label} (${opts.paisMeta.lang}).
Varra MÚLTIPLAS capitais e cidades médias: ${cities.join("; ")}.
Encontre estabelecimentos REAIS (restaurantes/delivery/food) que usam: ${platformList}.

Nicho: ${opts.nicho || "delivery / pizza / burger / comida"}
Seeds (podem estar incompletos):
${JSON.stringify(opts.seeds.slice(0, 16))}

Devolva APENAS um JSON array (sem markdown) com entre ${MIN_RESULTS} e ${MAX_RESULTS} objetos VARIADOS (cidades diferentes):
[
  {
    "nome": string,
    "cidadeUF": string,
    "cidade": string,
    "concorrenteNome": string,
    "concorrenteUrl": string,
    "telefoneWhatsapp": string,
    "economiaEstimadaMes": number,
    "motivoOportunidade": string
  }
]

Regras OBRIGATÓRIAS:
- Mínimo ${MIN_RESULTS}, máximo ${MAX_RESULTS}. NUNCA devolva só 2 itens.
- Diversifique cidades/UF — não fique em uma só.
- Priorize hosts reais: ${platforms.flatMap((p) => p.hosts).join(", ")}.
- telefoneWhatsapp só dígitos (DDI ${opts.paisMeta.ddi}) se confiante; senão "".
- economiaEstimadaMes: 900–2800 (economia vs ~27% de marketplace).
- motivoOportunidade: 1 frase pt-BR (Vitrine R$ 70/mês, 0% pedido, afiliado R$ 20 eterno, 10% off no cardápio).
- Não invente hosts fora da lista.`;

  const config: Record<string, unknown> = {
    temperature: 0.4,
    maxOutputTokens: 8192,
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
      opts.paisMeta,
      opts.concorrenteFilter,
    );
    if (opp) out.push(opp);
  }

  if (out.length === 0) return opts.seeds;
  return dedupe([...out, ...opts.seeds]);
}

/**
 * National competitor scan — país + nicho + filtro de plataforma.
 * Always aims for 15–25 varied real shops.
 */
export async function searchHunterConcorrencia(opts: {
  pais?: string;
  cidade?: string;
  nicho?: string;
  concorrente?: string;
}): Promise<HunterConcorrenciaResult> {
  const paisMeta = resolveHunterPais(opts.pais);
  const nicho = String(opts.nicho || "").trim();
  if (!nicho) throw new Error("Informe o nicho.");
  const concorrente = String(opts.concorrente || "").trim().toLowerCase();
  const cidadeHint = String(opts.cidade || "").trim() || undefined;

  const seeds = await publicSearchSeeds(
    paisMeta,
    nicho,
    concorrente || undefined,
    cidadeHint,
  );

  let best: OportunidadeConcorrencia[] = seeds;

  try {
    const withSearch = await geminiFindOportunidades({
      paisMeta,
      nicho,
      concorrenteFilter: concorrente || undefined,
      cidadeHint,
      seeds,
      withSearch: true,
    });
    if (withSearch.length > best.length) best = withSearch;
    if (withSearch.length >= MIN_RESULTS) {
      return {
        source: "gemini_search",
        oportunidades: withSearch,
        kpis: buildKpis(withSearch, paisMeta),
      };
    }
  } catch (err) {
    console.warn(
      "[hunter-concorrencia] Gemini+Search falhou:",
      err instanceof Error ? err.message : err,
    );
  }

  try {
    const plain = await geminiFindOportunidades({
      paisMeta,
      nicho,
      concorrenteFilter: concorrente || undefined,
      cidadeHint,
      seeds: best,
      withSearch: false,
    });
    if (plain.length > best.length) best = plain;
    if (plain.length > 0) {
      return {
        source: seeds.length > 0 ? "public_search" : "gemini",
        oportunidades: plain,
        kpis: buildKpis(plain, paisMeta),
      };
    }
  } catch (err) {
    console.warn(
      "[hunter-concorrencia] Gemini fallback falhou:",
      err instanceof Error ? err.message : err,
    );
  }

  return {
    source: best.length > 0 ? "public_search" : "gemini",
    oportunidades: best,
    kpis: buildKpis(best, paisMeta),
  };
}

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
  /** False when the shop has no own website (marketplace-only or OSM without site). */
  temSiteProprio?: boolean;
};

export type HunterConcorrenciaKpis = {
  lojasEncontradas: number;
  economiaTotalMes: number;
  ticketMedioEconomia: number;
  plataformas: number;
  pais: HunterPaisCode;
  paisLabel: string;
};

export type HunterPresencaFiltro = "todos" | "sem_site" | "com_site";

export type HunterConcorrenciaResult = {
  source: "gemini_search" | "public_search" | "gemini";
  oportunidades: OportunidadeConcorrencia[];
  kpis: HunterConcorrenciaKpis;
  diagnostico?: string | null;
  presenca?: HunterPresencaFiltro;
};

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
/** Deep national scan: parallel regional poles × 8 platforms → 50–80 real stores. */
const MIN_RESULTS = 50;
const MAX_RESULTS = 80;
const PAGE_SIZE = 50;
const GEMINI_MODEL =
  process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";

/** Regional poles for parallel BR/LATAM/EU/US coverage (not SP-only). */
export const HUNTER_POLOS_REGIONAIS: Record<HunterPaisCode, string[]> = {
  BR: [
    "São Paulo, SP",
    "Campinas, SP",
    "Rio de Janeiro, RJ",
    "Niterói, RJ",
    "Belo Horizonte, MG",
    "Uberlândia, MG",
    "Curitiba, PR",
    "Londrina, PR",
    "Porto Alegre, RS",
    "Caxias do Sul, RS",
    "Brasília, DF",
    "Goiânia, GO",
    "Salvador, BA",
    "Recife, PE",
    "Fortaleza, CE",
    "Natal, RN",
    "Florianópolis, SC",
    "Manaus, AM",
    "Belém, PA",
    "Cuiabá, MT",
  ],
  PT: [
    "Lisboa",
    "Porto",
    "Braga",
    "Coimbra",
    "Faro",
    "Aveiro",
    "Setúbal",
    "Funchal",
  ],
  US: [
    "New York, NY",
    "Los Angeles, CA",
    "Chicago, IL",
    "Miami, FL",
    "Austin, TX",
    "Seattle, WA",
    "Atlanta, GA",
    "Denver, CO",
    "Boston, MA",
    "Houston, TX",
  ],
  ES: [
    "Madrid",
    "Barcelona",
    "Valencia",
    "Sevilla",
    "Málaga",
    "Bilbao",
    "Zaragoza",
    "Murcia",
  ],
  MX: [
    "Ciudad de México",
    "Guadalajara",
    "Monterrey",
    "Puebla",
    "Querétaro",
    "Cancún",
    "Tijuana",
    "Mérida",
  ],
};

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

function isMarketplaceUrl(url: string): boolean {
  const u = url.toLowerCase();
  if (!u) return false;
  return CONCORRENTES.some((c) => c.hosts.some((h) => u.includes(h)));
}

function isOwnWebsite(url: string): boolean {
  const u = url.toLowerCase();
  if (!u) return false;
  if (
    u.includes("facebook.") ||
    u.includes("instagram.") ||
    u.includes("linktr.ee") ||
    u.includes("wa.me") ||
    u.includes("openstreetmap.org") ||
    u.includes("google.com/maps")
  ) {
    return false;
  }
  return !isMarketplaceUrl(u);
}

export function normalizeHunterPresenca(raw: unknown): HunterPresencaFiltro {
  const value = String(raw || "")
    .trim()
    .toLowerCase();
  if (
    value === "sem_site" ||
    value === "sem-site" ||
    value === "sem site" ||
    value === "sem"
  ) {
    return "sem_site";
  }
  if (
    value === "com_site" ||
    value === "com-site" ||
    value === "com site" ||
    value === "concorrentes" ||
    value === "ja_tem_site" ||
    value === "já têm site"
  ) {
    return "com_site";
  }
  return "todos";
}

export function filtrarPresenca(
  items: OportunidadeConcorrencia[],
  presenca: HunterPresencaFiltro,
): OportunidadeConcorrencia[] {
  if (presenca === "sem_site") {
    return items.filter((item) => item.temSiteProprio !== true);
  }
  if (presenca === "com_site") {
    return items.filter((item) => item.temSiteProprio === true);
  }
  return items;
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
    `Paga ~27% em ${concorrenteNome}; no MYN R$ 70/mês fixos, 0% por pedido e 10% off no cardápio próprio.`;

  const siteProprio = normalizeUrl(
    String(row.siteProprio || row.websiteAtual || row.website || row.site || ""),
  );
  const temSiteProprio =
    typeof row.temSiteProprio === "boolean"
      ? row.temSiteProprio
      : isOwnWebsite(siteProprio);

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
    temSiteProprio,
  };
}

function dedupeKey(item: OportunidadeConcorrencia): string {
  return `${item.nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()}|${item.cidadeUF.toLowerCase().trim()}|${item.concorrenteUrl.toLowerCase().trim()}`;
}

function dedupe(
  items: OportunidadeConcorrencia[],
  limit = MAX_RESULTS,
): OportunidadeConcorrencia[] {
  const seen = new Set<string>();
  const out: OportunidadeConcorrencia[] = [];
  for (const item of items) {
    const key = dedupeKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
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
  poleOffset = 0,
): Promise<OportunidadeConcorrencia[]> {
  const platforms = concorrentesForPais(paisMeta.code, concorrenteFilter);
  const seeds: OportunidadeConcorrencia[] = [];
  const nicheLabel = nicho.trim() || "restaurante delivery";
  const polos = cidadeHint?.trim()
    ? [cidadeHint.trim()]
    : HUNTER_POLOS_REGIONAIS[paisMeta.code] ||
      HUNTER_CIDADES_NACIONAIS[paisMeta.code];
  // Rotate poles by page so "Carregar Mais +50" hits fresh regions
  const rotated = [
    ...polos.slice(poleOffset % polos.length),
    ...polos.slice(0, poleOffset % polos.length),
  ];
  const cities = rotated.slice(0, Math.min(12, rotated.length));
  const platformBatch = platforms.slice(0, 8);

  await Promise.all(
    platformBatch.flatMap((platform) =>
      cities.map(async (city) => {
        const q = encodeURIComponent(
          `site:${platform.host} ${nicheLabel} ${city}`,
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
          const linkRe = /uddg=([^&"]+)|href="(https?:\/\/[^"]+)"/gi;
          let match: RegExpExecArray | null;
          let count = 0;
          while ((match = linkRe.exec(html)) && count < 4) {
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
              motivoOportunidade: `Listagem em ${platform.label} (${city}) — migrar p/ MYN R$ 70/mês, 0% pedido, 10% off vs apps (~27%).`,
            });
            count += 1;
          }
        } catch {
          /* ignore */
        }
      }),
    ),
  );

  return dedupe(seeds, MAX_RESULTS);
}

async function geminiFindOportunidades(opts: {
  paisMeta: (typeof HUNTER_PAISES)[number];
  nicho: string;
  concorrenteFilter?: string;
  cidadeHint?: string;
  seeds: OportunidadeConcorrencia[];
  withSearch: boolean;
  poleOffset?: number;
  targetCount?: number;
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
  const polos =
    HUNTER_POLOS_REGIONAIS[opts.paisMeta.code] ||
    HUNTER_CIDADES_NACIONAIS[opts.paisMeta.code];
  const offset = opts.poleOffset || 0;
  const rotated = [
    ...polos.slice(offset % polos.length),
    ...polos.slice(0, offset % polos.length),
  ];
  const cities = opts.cidadeHint?.trim()
    ? [opts.cidadeHint.trim()]
    : rotated.slice(0, 14);
  const target = opts.targetCount || MIN_RESULTS;

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const prompt = `Você é um hunter B2B NACIONAL PROFUNDO em ${opts.paisMeta.label} (${opts.paisMeta.lang}).
Varra polos regionais em PARALELO (NÃO fique só em São Paulo): ${cities.join("; ")}.
Encontre estabelecimentos REAIS (restaurantes/delivery/food) nas 8 plataformas: ${platformList}.

Nicho: ${opts.nicho || "delivery / pizza / burger / comida"}
Seeds (podem estar incompletos — complete e amplie):
${JSON.stringify(opts.seeds.slice(0, 24))}

Devolva APENAS um JSON array (sem markdown) com entre ${Math.min(target, MIN_RESULTS)} e ${MAX_RESULTS} objetos VARIADOS (cidades/UF diferentes):
[
  {
    "nome": string,
    "cidadeUF": string,
    "cidade": string,
    "concorrenteNome": string,
    "concorrenteUrl": string,
    "telefoneWhatsapp": string,
    "economiaEstimadaMes": number,
    "motivoOportunidade": string,
    "temSiteProprio": boolean,
    "siteProprio": string
  }
]

Regras OBRIGATÓRIAS:
- Mínimo ${Math.min(target, MIN_RESULTS)}, máximo ${MAX_RESULTS}. NUNCA devolva só 2–10 itens.
- Diversifique cidades/UF em ≥8 regiões — proibido concentrar em SP.
- Cubra o máximo de plataformas: ${platforms.map((p) => p.nome).join(", ")}.
- Priorize hosts reais: ${platforms.flatMap((p) => p.hosts).join(", ")}.
- telefoneWhatsapp só dígitos (DDI ${opts.paisMeta.ddi}) se confiante; senão "".
- economiaEstimadaMes: 900–2800 (economia vs ~27% de marketplace).
- motivoOportunidade: 1 frase pt-BR (MYN R$ 70/mês, 0% pedido, afiliado R$ 20 eterno, 10% off no cardápio).
- temSiteProprio true só se a loja tiver site próprio (não conte iFood, Instagram ou Facebook). siteProprio é a URL ou "".
- Não invente hosts fora da lista.`;

  const config: Record<string, unknown> = {
    temperature: 0.45,
    maxOutputTokens: 16384,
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
  return dedupe([...out, ...opts.seeds], MAX_RESULTS);
}

const FAST_BUDGET_MS = 4500;
const TOTAL_BUDGET_MS = 8500;

const FAST_COORDS: Array<{ name: string; coords: [number, number] }> = [
  { name: "sao paulo", coords: [-23.5505, -46.6333] },
  { name: "campinas", coords: [-22.9056, -47.0608] },
  { name: "rio de janeiro", coords: [-22.9068, -43.1729] },
  { name: "belo horizonte", coords: [-19.9167, -43.9345] },
  { name: "curitiba", coords: [-25.4284, -49.2733] },
  { name: "porto alegre", coords: [-30.0346, -51.2177] },
  { name: "brasilia", coords: [-15.7939, -47.8828] },
  { name: "salvador", coords: [-12.9777, -38.5016] },
  { name: "recife", coords: [-8.0476, -34.877] },
  { name: "fortaleza", coords: [-3.7319, -38.5267] },
  { name: "lisboa", coords: [38.7223, -9.1393] },
  { name: "porto", coords: [41.1579, -8.6291] },
  { name: "madrid", coords: [40.4168, -3.7038] },
  { name: "barcelona", coords: [41.3874, 2.1686] },
  { name: "new york", coords: [40.7128, -74.006] },
  { name: "miami", coords: [25.7617, -80.1918] },
  { name: "mexico", coords: [19.4326, -99.1332] },
  { name: "guadalajara", coords: [20.6597, -103.3496] },
];

function foldText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function coordsFor(
  cidade: string | undefined,
  pais: HunterPaisCode,
): [number, number] {
  const folded = foldText(cidade || "");
  for (const row of FAST_COORDS) {
    if (folded.includes(row.name)) return row.coords;
  }
  if (pais === "PT") return [38.7223, -9.1393];
  if (pais === "US") return [40.7128, -74.006];
  if (pais === "ES") return [40.4168, -3.7038];
  if (pais === "MX") return [19.4326, -99.1332];
  return [-23.5505, -46.6333];
}

function diagnosticoExterno(err: unknown): string | null {
  const message = err instanceof Error ? err.message : String(err || "");
  if (!message.trim()) return null;
  if (/quota|resource_exhausted|429|rate limit|billing|exceeded/i.test(message)) {
    return "A cota da API externa (Gemini) acabou. A consulta rápida de estabelecimentos reais continua ativa.";
  }
  if (
    /api[_ ]?key|invalid key|permission denied|unauthenticated|401|403|chave/i.test(
      message,
    )
  ) {
    return "A chave da API externa (Gemini) foi recusada. A consulta rápida de estabelecimentos reais continua ativa.";
  }
  return null;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

async function fastOverpassPlaces(opts: {
  paisMeta: (typeof HUNTER_PAISES)[number];
  nicho: string;
  cidade?: string;
}): Promise<OportunidadeConcorrencia[]> {
  const [lat, lon] = coordsFor(opts.cidade, opts.paisMeta.code);
  const cidade = opts.cidade?.trim() || opts.paisMeta.region;
  const q = encodeURIComponent(opts.nicho);
  const round2 = (n: number) => n.toFixed(2);
  const viewbox = `${round2(lon - 0.09)},${round2(lat + 0.07)},${round2(lon + 0.08)},${round2(lat - 0.09)}`;
  const url =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1` +
    `&limit=40&bounded=1&viewbox=${viewbox}&q=${q}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Accept: "application/json",
        "User-Agent":
          "VitrineHunterConcorrencia/1.0 (parceiros; contact@vitrine.local)",
      },
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      name?: string;
      osm_type?: string;
      osm_id?: number;
      extratags?: Record<string, string> | null;
      address?: Record<string, string>;
    }>;
    const out: OportunidadeConcorrencia[] = [];
    for (const row of rows) {
      const nome = String(row.name || "").trim();
      if (nome.length < 2) continue;
      const tags = row.extratags || {};
      const website = normalizeUrl(
        tags.website || tags["contact:website"] || tags.url || "",
      );
      const platform = CONCORRENTES.find(
        (c) => website && hostMatches(website, c),
      );
      const temSiteProprio = isOwnWebsite(website);
      const addr = row.address || {};
      const cidadeNome = addr.city || addr.town || addr.village || cidade;
      const uf = addr.state || "";
      const cidadeUF = [cidadeNome, uf].filter(Boolean).join(", ") || cidade;
      const osmUrl = row.osm_id
        ? `https://www.openstreetmap.org/${row.osm_type || "node"}/${row.osm_id}`
        : "";
      out.push({
        nome,
        cidade: cidadeNome,
        cidadeUF,
        pais: opts.paisMeta.code,
        concorrenteNome:
          platform?.nome || (temSiteProprio ? "Site próprio" : "Sem site"),
        concorrenteUrl: website || osmUrl,
        telefoneWhatsapp: normalizePhone(
          tags.phone || tags["contact:phone"] || tags["contact:whatsapp"] || "",
          opts.paisMeta.ddi,
        ),
        economiaEstimadaMes: estimateEconomia(opts.nicho, opts.paisMeta.code),
        motivoOportunidade: temSiteProprio
          ? `Já tem site próprio. No MYN a mensalidade é R$ 70, 0% por pedido e o afiliado fica com R$ 20.`
          : `Sem site próprio em ${cidadeNome}. No MYN: R$ 70/mês, 0% por pedido, contra ~27% nos apps.`,
        temSiteProprio,
      });
    }
    return dedupe(out, 40);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fastMarketplaceSample(opts: {
  paisMeta: (typeof HUNTER_PAISES)[number];
  nicho: string;
  concorrente?: string;
  cidade?: string;
}): Promise<OportunidadeConcorrencia[]> {
  const platforms = concorrentesForPais(
    opts.paisMeta.code,
    opts.concorrente,
  ).slice(0, 2);
  const city =
    opts.cidade?.trim() ||
    (HUNTER_POLOS_REGIONAIS[opts.paisMeta.code] || ["São Paulo, SP"])[0];
  const found = await Promise.all(
    platforms.map(async (platform) => {
      const q = encodeURIComponent(`site:${platform.host} ${opts.nicho} ${city}`);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      try {
        const res = await fetch(`https://html.duckduckgo.com/html/?q=${q}`, {
          signal: ctrl.signal,
          headers: {
            "User-Agent":
              "VitrineHunterConcorrencia/1.0 (parceiros; contact@vitrine.local)",
            Accept: "text/html",
          },
        });
        if (!res.ok) return [] as OportunidadeConcorrencia[];
        const html = await res.text();
        const linkRe = /uddg=([^&"]+)/gi;
        const batch: OportunidadeConcorrencia[] = [];
        let match: RegExpExecArray | null;
        while ((match = linkRe.exec(html)) && batch.length < 4) {
          let url = "";
          try {
            url = normalizeUrl(decodeURIComponent(match[1]));
          } catch {
            url = normalizeUrl(match[1]);
          }
          if (!url || !hostMatches(url, platform)) continue;
          let path = "";
          try {
            path = new URL(url).pathname.replace(/\/+$/, "");
          } catch {
            path = "";
          }
          if (!path || path === "/") continue;
          const parts = path.split("/").filter(Boolean);
          let slug = parts.pop() || "";
          if (/^[0-9a-f-]{16,}$/i.test(slug)) slug = parts.pop() || "";
          if (slug.length < 3) continue;
          const nome = slug
            .replace(/[-_]+/g, " ")
            .replace(/\.(html|php)$/i, "")
            .trim();
          if (nome.length < 3) continue;
          batch.push({
            nome: nome.replace(/\b\w/g, (c) => c.toUpperCase()),
            cidade: city,
            cidadeUF: city,
            pais: opts.paisMeta.code,
            concorrenteNome: platform.nome,
            concorrenteUrl: url,
            telefoneWhatsapp: "",
            economiaEstimadaMes: estimateEconomia(opts.nicho, opts.paisMeta.code),
            motivoOportunidade: `Listado em ${platform.nome} (${city}), sem site próprio confirmado.`,
            temSiteProprio: false,
          });
        }
        return batch;
      } catch {
        return [] as OportunidadeConcorrencia[];
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return dedupe(found.flat(), 16);
}

/**
 * Deep national competitor scan, bounded so Hobby (10s) always gets a list.
 * The fast Overpass/marketplace query returns first. Gemini only replaces it
 * when it finishes inside the remaining budget.
 */
export async function searchHunterConcorrencia(opts: {
  pais?: string;
  cidade?: string;
  nicho?: string;
  concorrente?: string;
  offset?: number;
  presenca?: HunterPresencaFiltro | string;
}): Promise<HunterConcorrenciaResult> {
  const paisMeta = resolveHunterPais(opts.pais);
  const nicho = String(opts.nicho || "").trim();
  if (!nicho) throw new Error("Informe o nicho.");
  const concorrente = String(opts.concorrente || "").trim().toLowerCase();
  const cidadeHint = String(opts.cidade || "").trim() || undefined;
  const poleOffset = Math.max(0, Number(opts.offset) || 0);
  const presenca = normalizeHunterPresenca(opts.presenca);
  const started = Date.now();

  const fast = await withTimeout(
    Promise.all([
      fastOverpassPlaces({ paisMeta, nicho, cidade: cidadeHint }),
      fastMarketplaceSample({
        paisMeta,
        nicho,
        concorrente: concorrente || undefined,
        cidade: cidadeHint,
      }),
    ]).then(([places, markets]) => dedupe([...places, ...markets], MAX_RESULTS)),
    FAST_BUDGET_MS,
    [] as OportunidadeConcorrencia[],
  );

  let diagnostico: string | null = null;
  let deep: OportunidadeConcorrencia[] = [];
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    diagnostico =
      "A chave da API externa (Gemini) não está configurada. A consulta rápida de estabelecimentos reais foi usada.";
  } else {
    const remaining = TOTAL_BUDGET_MS - (Date.now() - started);
    if (remaining > 1200) {
      const deepSettled = await withTimeout(
        geminiFindOportunidades({
          paisMeta,
          nicho,
          concorrenteFilter: concorrente || undefined,
          cidadeHint,
          seeds: fast,
          withSearch: false,
          poleOffset,
          targetCount: PAGE_SIZE,
        })
          .then((list) => ({ list, diagnostico: null as string | null }))
          .catch((err: unknown) => ({
            list: [] as OportunidadeConcorrencia[],
            diagnostico: diagnosticoExterno(err),
          })),
        remaining,
        {
          list: [] as OportunidadeConcorrencia[],
          diagnostico:
            "O scan profundo passou do tempo da Vercel. A consulta rápida de estabelecimentos reais foi usada.",
        },
      );
      deep = deepSettled.list;
      if (deepSettled.diagnostico) diagnostico = deepSettled.diagnostico;
    }
  }

  const merged = dedupe(
    deep.length > fast.length ? [...deep, ...fast] : [...fast, ...deep],
    MAX_RESULTS,
  );
  const visible = filtrarPresenca(merged, presenca);
  const source: HunterConcorrenciaResult["source"] =
    deep.length > 0 ? "gemini" : "public_search";

  return {
    source,
    oportunidades: visible,
    kpis: buildKpis(visible, paisMeta),
    diagnostico,
    presenca,
  };
}

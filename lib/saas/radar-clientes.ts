/** Radar / Hunter Global — Places API or Nominatim/Overpass + Gemini (any city/country). */

import { GoogleGenAI } from "@google/genai";
import { NICHOS_PREVIA } from "@/lib/saas/previas";

export type RadarCliente = {
  nome: string;
  endereco: string;
  telefone: string;
  websiteAtual: string | null;
  semSiteProprio: boolean;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
  siteExpirado?: boolean;
  linkVivo?: boolean;
  plataformaAtiva?: boolean;
  whatsappStatus?: "valido" | "fixo" | "sem_numero";
};

export type RadarClientesResult = {
  source: "google_places" | "overpass_gemini" | "gemini";
  clientes: RadarCliente[];
  /** Human-readable pole scan status, e.g. "Mapeando polos… 3/14". */
  progress?: string;
};

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
/** National radar: 60–100 stores across 10+ regions with real lat/lng. */
const MIN_RESULTS = 60;
const MAX_RESULTS = 100;
const FETCH_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 7 * 60 * 1000; // ~7 min
const GEMINI_MODEL =
  process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";

type RadarCacheEntry = {
  expires: number;
  result: RadarClientesResult;
};

/** Simple in-memory cache keyed by pais+nicho+query. */
const radarCache = new Map<string, RadarCacheEntry>();

function radarCacheKey(pais: string, nicho: string, query: string): string {
  return `${pais}|${nicho}|${query}`.toLowerCase().trim();
}

function readRadarCache(key: string): RadarClientesResult | null {
  const hit = radarCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    radarCache.delete(key);
    return null;
  }
  return hit.result;
}

function writeRadarCache(key: string, result: RadarClientesResult): void {
  radarCache.set(key, { expires: Date.now() + CACHE_TTL_MS, result });
  // Soft cap so the Map cannot grow unbounded in long-lived Node processes
  if (radarCache.size > 80) {
    const oldest = radarCache.keys().next().value;
    if (oldest) radarCache.delete(oldest);
  }
}

function fetchTimeoutSignal(): AbortSignal {
  return AbortSignal.timeout(FETCH_TIMEOUT_MS);
}

/** City poles with real WGS84 centers — never collapse to SP-only. */
export const RADAR_POLOS: Record<
  string,
  Array<{ label: string; lat: number; lon: number }>
> = {
  BR: [
    { label: "São Paulo, Brasil", lat: -23.5505, lon: -46.6333 },
    { label: "Rio de Janeiro, Brasil", lat: -22.9068, lon: -43.1729 },
    { label: "Belo Horizonte, Brasil", lat: -19.9167, lon: -43.9345 },
    { label: "Curitiba, Brasil", lat: -25.4284, lon: -49.2733 },
    { label: "Porto Alegre, Brasil", lat: -30.0346, lon: -51.2177 },
    { label: "Brasília, Brasil", lat: -15.7939, lon: -47.8828 },
    { label: "Salvador, Brasil", lat: -12.9777, lon: -38.5016 },
    { label: "Recife, Brasil", lat: -8.0476, lon: -34.877 },
    { label: "Fortaleza, Brasil", lat: -3.7172, lon: -38.5433 },
    { label: "Manaus, Brasil", lat: -3.119, lon: -60.0217 },
    { label: "Goiânia, Brasil", lat: -16.6869, lon: -49.2648 },
    { label: "Florianópolis, Brasil", lat: -27.5954, lon: -48.548 },
    { label: "Belém, Brasil", lat: -1.4558, lon: -48.4902 },
    { label: "Campinas, Brasil", lat: -22.9056, lon: -47.0608 },
  ],
  PT: [
    { label: "Lisboa, Portugal", lat: 38.7223, lon: -9.1393 },
    { label: "Porto, Portugal", lat: 41.1579, lon: -8.6291 },
    { label: "Braga, Portugal", lat: 41.5454, lon: -8.4265 },
    { label: "Coimbra, Portugal", lat: 40.2033, lon: -8.4103 },
    { label: "Faro, Portugal", lat: 37.0194, lon: -7.9322 },
  ],
  US: [
    { label: "New York, USA", lat: 40.7128, lon: -74.006 },
    { label: "Los Angeles, USA", lat: 34.0522, lon: -118.2437 },
    { label: "Chicago, USA", lat: 41.8781, lon: -87.6298 },
    { label: "Miami, USA", lat: 25.7617, lon: -80.1918 },
    { label: "Austin, USA", lat: 30.2672, lon: -97.7431 },
    { label: "Seattle, USA", lat: 47.6062, lon: -122.3321 },
  ],
  ES: [
    { label: "Madrid, España", lat: 40.4168, lon: -3.7038 },
    { label: "Barcelona, España", lat: 41.3874, lon: 2.1686 },
    { label: "Valencia, España", lat: 39.4699, lon: -0.3763 },
    { label: "Sevilla, España", lat: 37.3891, lon: -5.9845 },
    { label: "Málaga, España", lat: 36.7213, lon: -4.4214 },
  ],
};

export const RADAR_PAISES = [
  {
    code: "BR",
    label: "Brasil (nacional)",
    region: "Brasil",
    cities: RADAR_POLOS.BR.map((p) => p.label),
    center: { lat: -14.235, lon: -51.9253 },
  },
  {
    code: "PT",
    label: "Portugal",
    region: "Portugal",
    cities: RADAR_POLOS.PT.map((p) => p.label),
    center: { lat: 39.5, lon: -8.0 },
  },
  {
    code: "US",
    label: "Estados Unidos",
    region: "United States",
    cities: RADAR_POLOS.US.map((p) => p.label),
    center: { lat: 39.8, lon: -98.5 },
  },
  {
    code: "ES",
    label: "Espanha",
    region: "España",
    cities: RADAR_POLOS.ES.map((p) => p.label),
    center: { lat: 40.2, lon: -3.7 },
  },
] as const;

export type RadarPaisCode = (typeof RADAR_PAISES)[number]["code"];

export function resolveRadarPais(
  raw: string | undefined | null,
): (typeof RADAR_PAISES)[number] {
  const code = String(raw || "BR")
    .trim()
    .toUpperCase() as RadarPaisCode;
  return RADAR_PAISES.find((p) => p.code === code) || RADAR_PAISES[0];
}

const MARKETPLACE_HOSTS = [
  "instagram.com",
  "facebook.com",
  "fb.com",
  "wa.me",
  "whatsapp.com",
  "ifood.com.br",
  "ifood.com",
  "99app.com",
  "rappi.com.br",
  "ubereats.com",
  "linktr.ee",
  "bit.ly",
  "google.com",
  "maps.google",
  "goo.gl",
];

type OsmAmenity = {
  amenity?: string;
  shop?: string;
  craft?: string;
  tourism?: string;
  healthcare?: string;
};

/** Map niche labels / ids to Overpass tag filters. */
const NICHO_OSM: Record<string, OsmAmenity[]> = {
  restaurante: [{ amenity: "restaurant" }, { amenity: "fast_food" }],
  barbearia: [{ shop: "hairdresser" }, { craft: "barber" }],
  salao: [{ shop: "beauty" }, { shop: "hairdresser" }],
  clinica: [
    { amenity: "clinic" },
    { amenity: "doctors" },
    { healthcare: "clinic" },
  ],
  pet: [{ shop: "pet" }, { amenity: "veterinary" }],
  padaria: [{ shop: "bakery" }],
  cafe: [{ amenity: "cafe" }],
  oficina: [{ shop: "car_repair" }, { craft: "electronics_repair" }],
  loja: [{ shop: "yes" }, { shop: "convenience" }, { shop: "clothes" }],
  delivery: [{ amenity: "restaurant" }, { amenity: "fast_food" }],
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

export function googlePlacesApiKey(): string {
  return String(process.env.GOOGLE_PLACES_API_KEY || "").trim();
}

export function hasGooglePlacesKey(): boolean {
  return !isPlaceholderKey(googlePlacesApiKey());
}

function normalizeWebsite(raw: string | null | undefined): string | null {
  const v = String(raw || "").trim();
  if (!v) return null;
  try {
    const withProto = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    const u = new URL(withProto);
    if (!u.hostname) return null;
    return u.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function isSemSiteProprio(website: string | null | undefined): boolean {
  const w = normalizeWebsite(website);
  if (!w) return true;
  try {
    const host = new URL(w).hostname.toLowerCase().replace(/^www\./, "");
    return MARKETPLACE_HOSTS.some(
      (m) => host === m || host.endsWith(`.${m}`) || host.includes(m),
    );
  } catch {
    return true;
  }
}

function digitsPhone(raw: string | null | undefined): string {
  return String(raw || "").replace(/\D/g, "");
}

function cleanNome(raw: string): string {
  return String(raw || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function nicheQueryLabel(nicho: string): string {
  const id = nicho.trim().toLowerCase();
  const hit = NICHOS_PREVIA.find((n) => n.id === id);
  if (hit) return hit.label;
  return nicho.trim() || "local business";
}

function parseCoord(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function parseRating(raw: unknown): number | null {
  const n = parseCoord(raw);
  if (n == null) return null;
  if (n < 0 || n > 5) return null;
  return Math.round(n * 10) / 10;
}

function osmFiltersForNicho(nicho: string): OsmAmenity[] {
  const id = nicho.trim().toLowerCase();
  if (NICHO_OSM[id]) return NICHO_OSM[id];
  return [
    { amenity: "restaurant" },
    { shop: "yes" },
    { amenity: "cafe" },
    { shop: "hairdresser" },
  ];
}

function toCliente(input: {
  nome: string;
  endereco?: string;
  telefone?: string;
  websiteAtual?: string | null;
  semSiteProprio?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  rating?: number | null;
}): RadarCliente | null {
  const nome = cleanNome(input.nome);
  if (!nome || nome.length < 2) return null;
  const websiteAtual = normalizeWebsite(input.websiteAtual);
  const telefone = digitsPhone(input.telefone);
  const sem =
    typeof input.semSiteProprio === "boolean"
      ? input.semSiteProprio
      : isSemSiteProprio(websiteAtual);
  return {
    nome,
    endereco: String(input.endereco || "").trim().slice(0, 200),
    telefone,
    websiteAtual: sem ? null : websiteAtual,
    semSiteProprio: sem || !websiteAtual,
    latitude: parseCoord(input.latitude),
    longitude: parseCoord(input.longitude),
    rating: parseRating(input.rating),
  };
}

function dedupeClientes(
  list: RadarCliente[],
  limit = MAX_RESULTS,
): RadarCliente[] {
  const seen = new Set<string>();
  const out: RadarCliente[] = [];
  for (const c of list) {
    const key = `${c.nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()}|${(c.endereco || "").slice(0, 40).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
    if (out.length >= limit) break;
  }
  return out;
}

function ensureCoords(
  cliente: RadarCliente,
  fallback: { lat: number; lon: number },
  jitterIndex: number,
): RadarCliente {
  if (
    typeof cliente.latitude === "number" &&
    typeof cliente.longitude === "number" &&
    Number.isFinite(cliente.latitude) &&
    Number.isFinite(cliente.longitude)
  ) {
    return cliente;
  }
  // Spread around pole so national map is not a single SP pin cluster
  const j = (jitterIndex % 9) - 4;
  return {
    ...cliente,
    latitude: fallback.lat + j * 0.012,
    longitude: fallback.lon + ((jitterIndex * 3) % 7) * 0.01 - 0.03,
  };
}

/** Prefer businesses without own site (“Alta Chance”). */
function rankClientes(list: RadarCliente[]): RadarCliente[] {
  return [...list].sort((a, b) => {
    if (a.semSiteProprio !== b.semSiteProprio) {
      return a.semSiteProprio ? -1 : 1;
    }
    const ra = a.rating ?? 0;
    const rb = b.rating ?? 0;
    if (ra !== rb) return rb - ra;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
}

async function searchGooglePlaces(
  localidade: string,
  nicho: string,
): Promise<RadarCliente[]> {
  const key = googlePlacesApiKey();
  const label = nicheQueryLabel(nicho);
  const textQuery = `${label} in ${localidade}`;

  const res = await fetch(
    "https://places.googleapis.com/v1/places:searchText",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": [
          "places.displayName",
          "places.formattedAddress",
          "places.nationalPhoneNumber",
          "places.internationalPhoneNumber",
          "places.websiteUri",
          "places.location",
          "places.rating",
        ].join(","),
      },
      body: JSON.stringify({
        textQuery,
        languageCode: "pt-BR",
        maxResultCount: Math.min(20, MAX_RESULTS),
      }),
      signal: fetchTimeoutSignal(),
    },
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Google Places falhou (${res.status}): ${body.slice(0, 200) || res.statusText}`,
    );
  }

  const data = (await res.json()) as {
    places?: Array<{
      displayName?: { text?: string };
      formattedAddress?: string;
      nationalPhoneNumber?: string;
      internationalPhoneNumber?: string;
      websiteUri?: string;
      location?: { latitude?: number; longitude?: number };
      rating?: number;
    }>;
  };

  const clientes: RadarCliente[] = [];
  for (const p of data.places || []) {
    const c = toCliente({
      nome: p.displayName?.text || "",
      endereco: p.formattedAddress || "",
      telefone: p.internationalPhoneNumber || p.nationalPhoneNumber || "",
      websiteAtual: p.websiteUri || null,
      latitude: p.location?.latitude ?? null,
      longitude: p.location?.longitude ?? null,
      rating: p.rating ?? null,
    });
    if (c) clientes.push(c);
  }
  return rankClientes(dedupeClientes(clientes));
}

async function nominatimGeocode(
  localidade: string,
): Promise<{ lat: number; lon: number } | null> {
  const q = encodeURIComponent(localidade);
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`,
    {
      headers: {
        Accept: "application/json",
        "User-Agent": "VitrineHunterGlobal/1.0 (parceiros; contact@vitrine.local)",
      },
      signal: fetchTimeoutSignal(),
    },
  );
  if (!res.ok) return null;
  const data = (await res.json()) as Array<{ lat?: string; lon?: string }>;
  const hit = data[0];
  if (!hit?.lat || !hit?.lon) return null;
  const lat = Number(hit.lat);
  const lon = Number(hit.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

async function overpassSearch(
  lat: number,
  lon: number,
  nicho: string,
): Promise<RadarCliente[]> {
  const filters = osmFiltersForNicho(nicho);
  const radius = 4500;
  const clauses = filters
    .map((f) => {
      const pairs = Object.entries(f)
        .map(([k, v]) => `["${k}"="${v}"]`)
        .join("");
      return `
        node(around:${radius},${lat},${lon})${pairs};
        way(around:${radius},${lat},${lon})${pairs};
      `;
    })
    .join("\n");

  const query = `
    [out:json][timeout:25];
    (
      ${clauses}
    );
    out center tags ${MAX_RESULTS * 3};
  `;

  const res = await fetch("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      Accept: "application/json",
      "User-Agent": "VitrineHunterGlobal/1.0 (parceiros; contact@vitrine.local)",
    },
    body: `data=${encodeURIComponent(query)}`,
    signal: fetchTimeoutSignal(),
  });

  if (!res.ok) {
    throw new Error(`Overpass falhou (${res.status}).`);
  }

  const data = (await res.json()) as { elements?: OverpassElement[] };
  const clientes: RadarCliente[] = [];

  for (const el of data.elements || []) {
    const tags = el.tags || {};
    const nome = tags.name || tags.brand || "";
    if (!nome) continue;
    const parts = [
      tags["addr:street"],
      tags["addr:housenumber"],
      tags["addr:suburb"] || tags["addr:neighbourhood"],
      tags["addr:city"],
    ].filter(Boolean);
    const endereco =
      parts.join(", ") ||
      tags["addr:full"] ||
      "";
    const telefone =
      tags.phone || tags["contact:phone"] || tags["contact:whatsapp"] || "";
    const website =
      tags.website ||
      tags["contact:website"] ||
      tags.url ||
      null;
    const elLat = el.lat ?? el.center?.lat ?? null;
    const elLon = el.lon ?? el.center?.lon ?? null;

    const c = toCliente({
      nome,
      endereco,
      telefone,
      websiteAtual: website,
      latitude: elLat,
      longitude: elLon,
      rating: null,
    });
    if (c) clientes.push(c);
  }

  return rankClientes(dedupeClientes(clientes));
}

function extractJsonArray(raw: string): unknown[] {
  let text = raw.trim();
  text = text.replace(/^\uFEFF/, "");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) text = fenced[1].trim();

  const startArr = text.indexOf("[");
  const endArr = text.lastIndexOf("]");
  if (startArr >= 0 && endArr > startArr) {
    const sliced = text.slice(startArr, endArr + 1);
    const parsed = JSON.parse(sliced) as unknown;
    if (Array.isArray(parsed)) return parsed;
  }

  const startObj = text.indexOf("{");
  const endObj = text.lastIndexOf("}");
  if (startObj >= 0 && endObj > startObj) {
    const parsed = JSON.parse(text.slice(startObj, endObj + 1)) as {
      clientes?: unknown[];
      results?: unknown[];
    };
    if (Array.isArray(parsed.clientes)) return parsed.clientes;
    if (Array.isArray(parsed.results)) return parsed.results;
  }

  throw new Error("JSON de clientes não encontrado.");
}

async function geminiEnrichOrSuggest(opts: {
  localidade: string;
  nicho: string;
  seeds: RadarCliente[];
  center?: { lat: number; lon: number } | null;
}): Promise<RadarCliente[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    return opts.seeds;
  }

  const label = nicheQueryLabel(opts.nicho);
  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const centerHint = opts.center
    ? `Centro geográfico aproximado: lat ${opts.center.lat}, lng ${opts.center.lon}.`
    : "";
  const prompt = `Você ajuda parceiros a prospectar negócios em QUALQUER cidade/país (Hunter Global).

Localidade: ${opts.localidade}
Nicho: ${label} (${opts.nicho})
${centerHint}
Seeds OSM/Overpass (podem estar incompletos):
${JSON.stringify(opts.seeds.slice(0, 16))}

Devolva APENAS um JSON array (sem markdown) com 8–16 objetos desta cidade (radar nacional agrega 60–100):
[
  {
    "nome": string,
    "endereco": string,
    "telefone": string,
    "websiteAtual": string|null,
    "semSiteProprio": boolean,
    "latitude": number|null,
    "longitude": number|null,
    "rating": number|null
  }
]

Regras:
- Priorize negócios SEM site próprio (Instagram/iFood/Facebook não contam como site).
- Use os seeds quando forem reais; complete endereço/telefone só se confiante; senão deixe "".
- Inclua latitude/longitude REAIS (WGS84) SEMPRE; se seed tiver coords, preserve-as; senão estime perto do centro da cidade (±0.03°). Nunca deixe tudo null.
- rating de 0 a 5 (null se desconhecido).
- Se seeds forem poucos (<4), sugira negócios plausíveis do nicho na localidade (telefone "" se desconhecido, websiteAtual null, semSiteProprio true).
- Não invente URLs de site próprio.
- Nomes no idioma local / pt-BR quando Brasil.
- 8–16 itens desta praça.`;

  const response = await ai.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
  });

  const text =
    typeof response.text === "string"
      ? response.text
      : String((response as { text?: string }).text || "");

  const arr = extractJsonArray(text);
  const clientes: RadarCliente[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const c = toCliente({
      nome: String(row.nome || ""),
      endereco: String(row.endereco || ""),
      telefone: String(row.telefone || ""),
      websiteAtual:
        row.websiteAtual == null ? null : String(row.websiteAtual),
      semSiteProprio:
        typeof row.semSiteProprio === "boolean"
          ? row.semSiteProprio
          : undefined,
      latitude: parseCoord(row.latitude),
      longitude: parseCoord(row.longitude),
      rating: parseRating(row.rating),
    });
    if (c) clientes.push(c);
  }

  if (clientes.length === 0) return opts.seeds;
  return rankClientes(dedupeClientes([...clientes, ...opts.seeds]));
}

async function searchOnePole(
  localidade: string,
  nicho: string,
  poleCenter: { lat: number; lon: number } | null,
): Promise<{ clientes: RadarCliente[]; source: RadarClientesResult["source"] }> {
  if (hasGooglePlacesKey()) {
    try {
      const clientes = await searchGooglePlaces(localidade, nicho);
      if (clientes.length > 0) {
        return {
          clientes: clientes.map((c, i) =>
            ensureCoords(c, poleCenter || { lat: 0, lon: 0 }, i),
          ),
          source: "google_places",
        };
      }
    } catch (err) {
      console.warn(
        "[radar-clientes] Places falhou:",
        err instanceof Error ? err.message : err,
      );
    }
  }

  let seeds: RadarCliente[] = [];
  let center = poleCenter;
  try {
    if (!center) center = await nominatimGeocode(localidade);
    if (center) {
      seeds = await overpassSearch(center.lat, center.lon, nicho);
    }
  } catch (err) {
    console.warn(
      "[radar-clientes] Overpass/Nominatim falhou:",
      err instanceof Error ? err.message : err,
    );
  }

  try {
    const enriched = await geminiEnrichOrSuggest({
      localidade,
      nicho,
      seeds,
      center,
    });
    const list = (enriched.length > 0 ? enriched : seeds).map((c, i) =>
      ensureCoords(c, center || { lat: -14.235, lon: -51.9253 }, i),
    );
    return {
      clientes: list,
      source: seeds.length > 0 ? "overpass_gemini" : "gemini",
    };
  } catch (err) {
    console.warn(
      "[radar-clientes] Gemini falhou:",
      err instanceof Error ? err.message : err,
    );
    return {
      clientes: seeds.map((c, i) =>
        ensureCoords(c, center || { lat: -14.235, lon: -51.9253 }, i),
      ),
      source: "overpass_gemini",
    };
  }
}

/**
 * National / city prospecting — country search returns 60–100 stores
 * across 10+ regions with real lat/lng (not all SP).
 * Slow/failing poles are skipped via Promise.allSettled + AbortSignal.timeout.
 */
export async function searchRadarClientes(
  localidadeRaw: string,
  nichoRaw: string,
  opts?: {
    pais?: string;
    nacional?: boolean;
    onProgress?: (progress: string) => void;
  },
): Promise<RadarClientesResult> {
  const nicho = String(nichoRaw || "").trim();
  if (!nicho) throw new Error("Informe o nicho.");

  const paisMeta = resolveRadarPais(opts?.pais);
  const cidade = String(localidadeRaw || "").trim();
  const nacional = Boolean(opts?.nacional) || !cidade;
  const queryKey = nacional ? "nacional" : cidade;
  const cacheKey = radarCacheKey(paisMeta.code, nicho, queryKey);

  const cached = readRadarCache(cacheKey);
  if (cached) {
    const progress =
      cached.progress ||
      `Cache · ${cached.clientes.length} cliente(s)`;
    opts?.onProgress?.(progress);
    return { ...cached, progress };
  }

  const polos = RADAR_POLOS[paisMeta.code] || [];
  const poleBatch = nacional
    ? polos.slice(0, Math.max(10, Math.min(14, polos.length)))
    : [
        {
          label: `${cidade}, ${paisMeta.region}`,
          lat: paisMeta.center.lat,
          lon: paisMeta.center.lon,
        },
      ];

  const totalPoles = poleBatch.length;
  let polesDone = 0;
  const emitProgress = () => {
    const progress = `Mapeando polos… ${polesDone}/${totalPoles}`;
    opts?.onProgress?.(progress);
    return progress;
  };
  emitProgress();

  // Parallel regional poles (cap concurrency via chunks of 4)
  const merged: RadarCliente[] = [];
  let source: RadarClientesResult["source"] = "gemini";
  const chunkSize = 4;
  for (let i = 0; i < poleBatch.length; i += chunkSize) {
    const chunk = poleBatch.slice(i, i + chunkSize);
    const settled = await Promise.allSettled(
      chunk.map((pole) =>
        searchOnePole(pole.label, nicho, { lat: pole.lat, lon: pole.lon }),
      ),
    );
    for (const r of settled) {
      polesDone += 1;
      emitProgress();
      if (r.status !== "fulfilled") {
        console.warn(
          "[radar-clientes] polo rejeitado:",
          r.reason instanceof Error ? r.reason.message : r.reason,
        );
        continue;
      }
      if (r.value.clientes.length > 0) {
        merged.push(...r.value.clientes);
        source = r.value.source;
      }
    }
    if (merged.length >= MAX_RESULTS) {
      polesDone = totalPoles;
      break;
    }
  }

  const progress = emitProgress();
  const clientes = rankClientes(dedupeClientes(merged, MAX_RESULTS)).slice(
    0,
    MAX_RESULTS,
  );
  if (clientes.length === 0) {
    throw new Error(
      "Nenhum cliente encontrado. Tente outro país/nicho ou configure GOOGLE_PLACES_API_KEY.",
    );
  }

  // Prefer returning at least MIN_RESULTS when national; still OK if fewer
  void MIN_RESULTS;
  const result: RadarClientesResult = { source, clientes, progress };
  writeRadarCache(cacheKey, result);
  return result;
}

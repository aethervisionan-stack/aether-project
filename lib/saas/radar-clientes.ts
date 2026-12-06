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
};

export type RadarClientesResult = {
  source: "google_places" | "overpass_gemini" | "gemini";
  clientes: RadarCliente[];
};

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MAX_RESULTS = 20;
const GEMINI_MODEL =
  process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";

export const RADAR_PAISES = [
  {
    code: "BR",
    label: "Brasil (nacional)",
    region: "Brasil",
    cities: [
      "São Paulo, Brasil",
      "Rio de Janeiro, Brasil",
      "Belo Horizonte, Brasil",
      "Curitiba, Brasil",
      "Porto Alegre, Brasil",
      "Brasília, Brasil",
      "Salvador, Brasil",
      "Recife, Brasil",
    ],
    center: { lat: -14.235, lon: -51.9253 },
  },
  {
    code: "PT",
    label: "Portugal",
    region: "Portugal",
    cities: ["Lisboa, Portugal", "Porto, Portugal", "Braga, Portugal"],
    center: { lat: 39.5, lon: -8.0 },
  },
  {
    code: "US",
    label: "Estados Unidos",
    region: "United States",
    cities: [
      "New York, USA",
      "Los Angeles, USA",
      "Chicago, USA",
      "Miami, USA",
    ],
    center: { lat: 39.8, lon: -98.5 },
  },
  {
    code: "ES",
    label: "Espanha",
    region: "España",
    cities: ["Madrid, España", "Barcelona, España", "Valencia, España"],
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

function dedupeClientes(list: RadarCliente[]): RadarCliente[] {
  const seen = new Set<string>();
  const out: RadarCliente[] = [];
  for (const c of list) {
    const key = c.nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
    if (out.length >= MAX_RESULTS) break;
  }
  return out;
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
        maxResultCount: MAX_RESULTS,
      }),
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

Devolva APENAS um JSON array (sem markdown) com até ${MAX_RESULTS} objetos:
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
- Inclua latitude/longitude REAIS (WGS84) quando souber; se seed tiver coords, preserve-as; senão estime perto do centro da cidade (±0.02°).
- rating de 0 a 5 (null se desconhecido).
- Se seeds forem poucos (<4), sugira negócios plausíveis do nicho na localidade (telefone "" se desconhecido, websiteAtual null, semSiteProprio true).
- Não invente URLs de site próprio.
- Nomes no idioma local / pt-BR quando Brasil.
- Máximo ${MAX_RESULTS} itens.`;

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

/**
 * Global prospecting search — city or national country mode.
 * Prefers Google Places; else Nominatim + Overpass + Gemini enrichment.
 */
export async function searchRadarClientes(
  localidadeRaw: string,
  nichoRaw: string,
  opts?: { pais?: string; nacional?: boolean },
): Promise<RadarClientesResult> {
  const nicho = String(nichoRaw || "").trim();
  if (!nicho) throw new Error("Informe o nicho.");

  const paisMeta = resolveRadarPais(opts?.pais);
  const cidade = String(localidadeRaw || "").trim();
  const nacional = Boolean(opts?.nacional) || !cidade;

  const queries = nacional
    ? paisMeta.cities.slice(0, 5)
    : [`${cidade}, ${paisMeta.region}`];

  const merged: RadarCliente[] = [];
  let source: RadarClientesResult["source"] = "gemini";

  for (const localidade of queries) {
    if (hasGooglePlacesKey()) {
      try {
        const clientes = await searchGooglePlaces(localidade, nicho);
        if (clientes.length > 0) {
          merged.push(...clientes);
          source = "google_places";
          if (merged.length >= MAX_RESULTS) break;
          continue;
        }
      } catch (err) {
        console.warn(
          "[radar-clientes] Places falhou:",
          err instanceof Error ? err.message : err,
        );
      }
    }

    let seeds: RadarCliente[] = [];
    let center: { lat: number; lon: number } | null = null;
    try {
      center = await nominatimGeocode(localidade);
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
        center: center || (nacional ? paisMeta.center : null),
      });
      if (enriched.length > 0) {
        merged.push(...enriched);
        source = seeds.length > 0 ? "overpass_gemini" : "gemini";
      } else if (seeds.length > 0) {
        merged.push(...seeds);
        source = "overpass_gemini";
      }
    } catch (err) {
      console.warn(
        "[radar-clientes] Gemini falhou:",
        err instanceof Error ? err.message : err,
      );
      if (seeds.length > 0) {
        merged.push(...seeds);
        source = "overpass_gemini";
      }
    }

    if (merged.length >= MAX_RESULTS) break;
  }

  const clientes = rankClientes(dedupeClientes(merged)).slice(0, MAX_RESULTS);
  if (clientes.length === 0) {
    throw new Error(
      "Nenhum cliente encontrado. Tente outro país/nicho ou configure GOOGLE_PLACES_API_KEY.",
    );
  }

  return { source, clientes };
}

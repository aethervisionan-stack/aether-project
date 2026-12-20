/**
 * Google Places paginado: até 3 páginas (60 lojas) com delay de 2s
 * e detalhes de telefone/site quando a busca vier incompleta.
 */

const PAGE_DELAY_MS = 2000;
const PAGE_SIZE = 20;
const MAX_PAGES = 3;
const SEARCH_TIMEOUT_MS = 12000;
const DETAILS_TIMEOUT_MS = 8000;
const DETAILS_CONCURRENCY = 8;

export type PlaceHunter = {
  id: string;
  nome: string;
  endereco: string;
  telefone: string;
  website: string;
  latitude: number | null;
  longitude: number | null;
  rating: number | null;
};

type PlaceNew = {
  id?: string;
  name?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function digits(raw: string | undefined): string {
  return String(raw || "").replace(/\D/g, "");
}

function placeIdOf(raw: PlaceNew): string {
  const id = String(raw.id || "").trim();
  if (id) return id.replace(/^places\//, "");
  const name = String(raw.name || "").trim();
  return name.replace(/^places\//, "");
}

function toPlace(raw: PlaceNew): PlaceHunter | null {
  const nome = String(raw.displayName?.text || "").trim();
  if (nome.length < 2) return null;
  return {
    id: placeIdOf(raw),
    nome: nome.slice(0, 180),
    endereco: String(raw.formattedAddress || "").trim().slice(0, 240),
    telefone: digits(raw.internationalPhoneNumber || raw.nationalPhoneNumber),
    website: String(raw.websiteUri || "").trim(),
    latitude:
      typeof raw.location?.latitude === "number" ? raw.location.latitude : null,
    longitude:
      typeof raw.location?.longitude === "number" ? raw.location.longitude : null,
    rating: typeof raw.rating === "number" ? raw.rating : null,
  };
}

async function searchTextNew(
  apiKey: string,
  textQuery: string,
  pageToken?: string,
): Promise<{ places: PlaceHunter[]; nextPageToken: string }> {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": [
        "places.id",
        "places.displayName",
        "places.formattedAddress",
        "places.nationalPhoneNumber",
        "places.internationalPhoneNumber",
        "places.websiteUri",
        "places.location",
        "places.rating",
        "nextPageToken",
      ].join(","),
    },
    body: JSON.stringify({
      textQuery,
      languageCode: "pt-BR",
      pageSize: PAGE_SIZE,
      ...(pageToken ? { pageToken } : {}),
    }),
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(
      `Google Places falhou (${res.status}): ${body.slice(0, 180) || res.statusText}`,
    );
  }
  const data = (await res.json()) as {
    places?: PlaceNew[];
    nextPageToken?: string;
  };
  const places: PlaceHunter[] = [];
  for (const row of data.places || []) {
    const place = toPlace(row);
    if (place) places.push(place);
  }
  return {
    places,
    nextPageToken: String(data.nextPageToken || "").trim(),
  };
}

async function detailsNew(
  apiKey: string,
  place: PlaceHunter,
): Promise<PlaceHunter> {
  if (!place.id) return place;
  if (place.telefone && place.website) return place;
  try {
    const res = await fetch(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(place.id)}`,
      {
        headers: {
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask":
            "id,displayName,formattedAddress,nationalPhoneNumber,internationalPhoneNumber,websiteUri,location,rating",
        },
        signal: AbortSignal.timeout(DETAILS_TIMEOUT_MS),
      },
    );
    if (!res.ok) return place;
    const data = (await res.json()) as PlaceNew;
    const filled = toPlace({ ...data, displayName: data.displayName || { text: place.nome } });
    if (!filled) return place;
    return {
      ...place,
      endereco: filled.endereco || place.endereco,
      telefone: filled.telefone || place.telefone,
      website: filled.website || place.website,
      latitude: filled.latitude ?? place.latitude,
      longitude: filled.longitude ?? place.longitude,
      rating: filled.rating ?? place.rating,
    };
  } catch {
    return place;
  }
}

async function searchTextLegacy(
  apiKey: string,
  textQuery: string,
  pageToken?: string,
): Promise<{ places: PlaceHunter[]; nextPageToken: string }> {
  const url = new URL("https://maps.googleapis.com/maps/api/place/textsearch/json");
  url.searchParams.set("query", textQuery);
  url.searchParams.set("language", "pt-BR");
  url.searchParams.set("key", apiKey);
  if (pageToken) url.searchParams.set("pagetoken", pageToken);
  const res = await fetch(url, { signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS) });
  if (!res.ok) {
    throw new Error(`Google Places textsearch falhou (${res.status})`);
  }
  const data = (await res.json()) as {
    status?: string;
    next_page_token?: string;
    results?: Array<{
      place_id?: string;
      name?: string;
      formatted_address?: string;
      geometry?: { location?: { lat?: number; lng?: number } };
      rating?: number;
    }>;
    error_message?: string;
  };
  if (data.status && data.status !== "OK" && data.status !== "ZERO_RESULTS") {
    throw new Error(
      `Google Places textsearch ${data.status}: ${String(data.error_message || "").slice(0, 160)}`,
    );
  }
  const places: PlaceHunter[] = [];
  for (const row of data.results || []) {
    const nome = String(row.name || "").trim();
    if (nome.length < 2) continue;
    places.push({
      id: String(row.place_id || "").trim(),
      nome: nome.slice(0, 180),
      endereco: String(row.formatted_address || "").trim().slice(0, 240),
      telefone: "",
      website: "",
      latitude: typeof row.geometry?.location?.lat === "number" ? row.geometry.location.lat : null,
      longitude: typeof row.geometry?.location?.lng === "number" ? row.geometry.location.lng : null,
      rating: typeof row.rating === "number" ? row.rating : null,
    });
  }
  return {
    places,
    nextPageToken: String(data.next_page_token || "").trim(),
  };
}

async function detailsLegacy(
  apiKey: string,
  place: PlaceHunter,
): Promise<PlaceHunter> {
  if (!place.id) return place;
  try {
    const url = new URL("https://maps.googleapis.com/maps/api/place/details/json");
    url.searchParams.set("place_id", place.id);
    url.searchParams.set(
      "fields",
      "formatted_phone_number,international_phone_number,website,formatted_address,geometry,rating,name",
    );
    url.searchParams.set("language", "pt-BR");
    url.searchParams.set("key", apiKey);
    const res = await fetch(url, { signal: AbortSignal.timeout(DETAILS_TIMEOUT_MS) });
    if (!res.ok) return place;
    const data = (await res.json()) as {
      result?: {
        name?: string;
        formatted_address?: string;
        formatted_phone_number?: string;
        international_phone_number?: string;
        website?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
        rating?: number;
      };
    };
    const row = data.result;
    if (!row) return place;
    return {
      ...place,
      nome: String(row.name || place.nome).trim() || place.nome,
      endereco: String(row.formatted_address || place.endereco).trim() || place.endereco,
      telefone:
        digits(row.international_phone_number || row.formatted_phone_number) ||
        place.telefone,
      website: String(row.website || place.website).trim(),
      latitude:
        typeof row.geometry?.location?.lat === "number"
          ? row.geometry.location.lat
          : place.latitude,
      longitude:
        typeof row.geometry?.location?.lng === "number"
          ? row.geometry.location.lng
          : place.longitude,
      rating: typeof row.rating === "number" ? row.rating : place.rating,
    };
  } catch {
    return place;
  }
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      out[idx] = await worker(items[idx]);
    }
  }
  const n = Math.max(1, Math.min(concurrency, items.length || 1));
  await Promise.all(Array.from({ length: n }, () => run()));
  return out;
}

function dedupePlaces(list: PlaceHunter[]): PlaceHunter[] {
  const seen = new Set<string>();
  const out: PlaceHunter[] = [];
  for (const place of list) {
    const key = `${place.id || ""}|${place.nome.toLowerCase()}|${place.endereco.slice(0, 48).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(place);
  }
  return out;
}

export async function buscarPlacesPaginado(opts: {
  textQuery: string;
  apiKey: string;
  paginas?: number;
  detalhes?: boolean;
}): Promise<PlaceHunter[]> {
  const textQuery = String(opts.textQuery || "").trim();
  const apiKey = String(opts.apiKey || "").trim();
  if (!textQuery || !apiKey) return [];
  const paginas = Math.max(1, Math.min(MAX_PAGES, Math.round(opts.paginas || MAX_PAGES)));
  const collected: PlaceHunter[] = [];
  let nextToken = "";
  let usarLegacy = false;

  for (let pagina = 0; pagina < paginas; pagina += 1) {
    if (pagina > 0) {
      if (!nextToken) break;
      await sleep(PAGE_DELAY_MS);
    }
    try {
      const page = usarLegacy
        ? await searchTextLegacy(apiKey, textQuery, nextToken || undefined)
        : await searchTextNew(apiKey, textQuery, nextToken || undefined);
      collected.push(...page.places);
      nextToken = page.nextPageToken;
    } catch (err) {
      if (!usarLegacy && pagina === 0) {
        usarLegacy = true;
        pagina -= 1;
        continue;
      }
      if (collected.length > 0) break;
      throw err;
    }
  }

  let places = dedupePlaces(collected).slice(0, PAGE_SIZE * MAX_PAGES);
  if (opts.detalhes !== false && places.length > 0) {
    const precisa = places.some((place) => !place.telefone || !place.website);
    if (precisa || usarLegacy) {
      places = await mapPool(places, DETAILS_CONCURRENCY, (place) =>
        usarLegacy ? detailsLegacy(apiKey, place) : detailsNew(apiKey, place),
      );
    }
  }
  return places;
}

/**
 * Busca gratuita de estabelecimentos reais via OpenStreetMap (Overpass).
 * O Nominatim só localiza a cidade. A lista de lojas vem do Overpass.
 */

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
] as const;

const USER_AGENT = "MYN-Hunter/1.0 (https://www.mynewstore.com.br)";

const PLATAFORMAS: Array<{ nome: string; hosts: string[] }> = [
  { nome: "Anota AI", hosts: ["anota.ai"] },
  { nome: "Goomer", hosts: ["goomer"] },
  { nome: "Cardápio Web", hosts: ["cardapioweb"] },
  { nome: "MenuDino", hosts: ["menudino"] },
  { nome: "OlaClick", hosts: ["olaclick"] },
  { nome: "Yooga", hosts: ["yooga.app", "yooga.com"] },
  { nome: "Pedidos10", hosts: ["pedidos10"] },
  { nome: "Delivery Direto", hosts: ["deliverydireto"] },
  { nome: "InstaDelivery", hosts: ["instadelivery"] },
  { nome: "iFood", hosts: ["ifood.com.br", "ifood.com"] },
  { nome: "Trinks", hosts: ["trinks.com"] },
  { nome: "Avec", hosts: ["avec.app"] },
  { nome: "Glovo", hosts: ["glovoapp.com"] },
  { nome: "Uber Eats", hosts: ["ubereats.com"] },
  { nome: "Just Eat", hosts: ["just-eat"] },
  { nome: "Deliveroo", hosts: ["deliveroo"] },
  { nome: "TheFork", hosts: ["thefork"] },
  { nome: "Carta.menu", hosts: ["carta.menu"] },
  { nome: "Instagram / Bio", hosts: ["instagram.com"] },
  { nome: "Linktree", hosts: ["linktr.ee"] },
  { nome: "Wix", hosts: ["wixsite.com"] },
];

export type EstabelecimentoOverpass = {
  nome: string;
  url: string;
  plataforma: string;
  telefone: string;
  endereco: string;
  cidade: string;
  nicho: string;
};

type BBox = { south: number; west: number; north: number; east: number };

type OsmElement = {
  tags?: Record<string, string>;
};

function fold(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function countryCode(pais?: string): string {
  const n = fold(pais || "");
  if (!n) return "";
  if (n === "br" || n.includes("brasil") || n.includes("brazil")) return "br";
  if (n === "es" || n.includes("espan") || n.includes("spain")) return "es";
  if (n === "pt" || n.includes("portugal")) return "pt";
  if (n === "mx" || n.includes("mexic")) return "mx";
  if (n === "us" || n.includes("estados unidos") || n.includes("united states")) return "us";
  return "";
}

function filtrosDoNicho(nicho: string): string[] {
  const n = fold(nicho);
  if (/hambur|burger|fast.?food|lanche/.test(n)) {
    return ['["amenity"="fast_food"]', '["cuisine"~"burger",i]'];
  }
  if (/pizza/.test(n)) {
    return ['["cuisine"~"pizza",i]', '["name"~"pizza|pizzaria|pizzeria",i]'];
  }
  if (/sushi|japones|japanese|temaki/.test(n)) {
    return ['["cuisine"~"sushi|japanese",i]', '["name"~"sushi|temaki",i]'];
  }
  if (/acai|sorvet|gelato|cafeter|cafe|ice/.test(n)) {
    return ['["amenity"~"cafe|ice_cream"]', '["name"~"açaí|acai|gelato|sorvete",i]'];
  }
  if (/barbear|barber/.test(n)) {
    return ['["shop"="hairdresser"]', '["name"~"barber|barbearia|barberia",i]'];
  }
  if (/salao|beleza|estetica|beauty|cabelo|cosmet/.test(n)) {
    return ['["shop"~"beauty|cosmetics|hairdresser"]'];
  }
  if (/bebida|adega|cervej|alcohol|drink/.test(n)) {
    return ['["shop"~"alcohol|beverages"]', '["name"~"adega|bebidas|cervejaria",i]'];
  }
  if (/marmit|restaurante|restaurant|comida/.test(n)) {
    return ['["amenity"="restaurant"]'];
  }
  const termo = n.replace(/[^a-z0-9]+/g, " ").trim().split(" ").find((part) => part.length >= 3);
  if (termo) return [`["name"~"${termo}",i]`, '["amenity"="restaurant"]'];
  return ['["amenity"="restaurant"]'];
}

export function classificarPlataforma(url: string): string {
  let host = url.toLowerCase();
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    host = url.toLowerCase();
  }
  for (const item of PLATAFORMAS) {
    if (item.hosts.some((needle) => host.includes(needle))) return item.nome;
  }
  return "Site Concorrente";
}

function urlDigital(tags: Record<string, string>): string {
  const site = String(tags.website || tags["contact:website"] || tags.url || "").trim();
  if (/^https?:\/\//i.test(site)) return site;
  if (site.includes(".")) return `https://${site.replace(/^\/\//, "")}`;
  const ig = String(tags["contact:instagram"] || "").trim();
  if (!ig) return "";
  if (/^https?:\/\//i.test(ig)) return ig;
  const handle = ig
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .split(/[/?#]/)[0]
    .trim();
  if (!handle || /[\s]/.test(handle)) return "";
  return `https://instagram.com/${handle}`;
}

function telefoneDe(tags: Record<string, string>): string {
  const raw = String(tags["contact:whatsapp"] || tags["contact:phone"] || tags.phone || "");
  const numeros = raw
    .split(/[;/,]/)
    .map((parte) => parte.replace(/\D/g, ""))
    .filter((numero) => numero.length >= 8 && numero.length <= 15);
  const movel = numeros.find((numero) => /9\d{8}$/.test(numero));
  return (movel || numeros[0] || "").slice(0, 15);
}

function enderecoDe(tags: Record<string, string>): string {
  const rua = String(tags["addr:street"] || "").trim();
  const numero = String(tags["addr:housenumber"] || "").trim();
  return [rua, numero].filter(Boolean).join(", ").slice(0, 160);
}

function encolher(bbox: BBox): BBox {
  const latSpan = bbox.north - bbox.south;
  const lonSpan = bbox.east - bbox.west;
  if (latSpan > 0 && latSpan <= 0.7 && lonSpan > 0 && lonSpan <= 0.7) return bbox;
  const lat = (bbox.north + bbox.south) / 2;
  const lon = (bbox.east + bbox.west) / 2;
  const dLat = 0.14;
  const dLon = 0.14 / Math.max(0.35, Math.cos((lat * Math.PI) / 180));
  return {
    south: lat - dLat,
    north: lat + dLat,
    west: lon - dLon,
    east: lon + dLon,
  };
}

async function localizarCidade(cidade: string, pais?: string): Promise<BBox | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", [cidade, pais].filter(Boolean).join(", "));
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  const cc = countryCode(pais);
  if (cc) url.searchParams.set("countrycodes", cc);
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(2500),
    });
  } catch {
    return null;
  }
  if (!res.ok) return null;
  const rows = (await res.json().catch(() => [])) as Array<{ boundingbox?: string[] }>;
  const box = rows[0]?.boundingbox;
  if (!box || box.length < 4) return null;
  const south = Number(box[0]);
  const north = Number(box[1]);
  const west = Number(box[2]);
  const east = Number(box[3]);
  if (![south, north, west, east].every(Number.isFinite)) return null;
  return encolher({ south, west, north, east });
}

function queryOverpass(bbox: BBox, filtros: string[]): string {
  const box = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  const presenca =
    '(if: t["website"] || t["contact:website"] || t["contact:instagram"] || t["url"])';
  const linhas: string[] = [];
  for (const filtro of filtros) {
    linhas.push(`  node["name"]${filtro}${presenca}(${box});`);
    linhas.push(`  way["name"]${filtro}${presenca}(${box});`);
  }
  return `[out:json][timeout:8];\n(\n${linhas.join("\n")}\n);\nout center tags;`;
}

async function consultarOverpass(endpoint: string, query: string, ms: number): Promise<OsmElement[]> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(ms),
  });
  const text = await res.text();
  if (!res.ok || text.trimStart().startsWith("<") || /runtime error/i.test(text)) {
    throw new Error(String(res.status || 502));
  }
  const payload = JSON.parse(text) as { elements?: OsmElement[] };
  return Array.isArray(payload.elements) ? payload.elements : [];
}

export async function buscarConcorrentesOverpass(opts: {
  cidade: string;
  pais?: string;
  nicho: string;
  limite?: number;
}): Promise<EstabelecimentoOverpass[]> {
  const cidade = opts.cidade.trim().slice(0, 80);
  const nicho = opts.nicho.trim().slice(0, 80);
  const limite = Math.min(40, Math.max(1, Math.round(opts.limite || 25)));
  if (cidade.length < 2) throw new Error("Informe a cidade para buscar no mapa.");
  if (nicho.length < 2) throw new Error("Informe o nicho.");

  const bbox = await localizarCidade(cidade, opts.pais);
  if (!bbox) {
    throw new Error("Não localizei essa cidade no mapa. Confira o nome e o país.");
  }
  const query = queryOverpass(bbox, filtrosDoNicho(nicho));
  let elements: OsmElement[] = [];
  let respondeu = false;
  for (let i = 0; i < OVERPASS.length; i += 1) {
    try {
      elements = await consultarOverpass(OVERPASS[i], query, i === OVERPASS.length - 1 ? 4000 : 2000);
      respondeu = true;
      break;
    } catch (err) {
      console.error(
        "[Overpass]",
        OVERPASS[i],
        err instanceof Error ? err.name : "falha",
      );
    }
  }
  if (!respondeu) {
    throw new Error("O mapa aberto demorou para responder. Tente de novo.");
  }

  const vistos = new Set<string>();
  const lojas: EstabelecimentoOverpass[] = [];
  for (const element of elements) {
    const tags = element.tags || {};
    const nome = String(tags.name || "").trim();
    const url = urlDigital(tags);
    if (nome.length < 2 || !url) continue;
    const chave = url.replace(/\/+$/, "").toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    lojas.push({
      nome: nome.slice(0, 180),
      url,
      plataforma: classificarPlataforma(url),
      telefone: telefoneDe(tags),
      endereco: enderecoDe(tags),
      cidade,
      nicho,
    });
    if (lojas.length >= limite) break;
  }
  return lojas;
}

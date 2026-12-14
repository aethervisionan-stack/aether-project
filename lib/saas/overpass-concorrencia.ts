/**
 * Busca gratuita de estabelecimentos reais via OpenStreetMap (Overpass).
 * O Nominatim só localiza a cidade. A lista de lojas vem do Overpass.
 */

const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.openstreetmap.fr/api/interpreter",
] as const;

const USER_AGENT = "MYN-Hunter/1.0";

type Ponto = { lat: number; lon: number };

/** Centros urbanos. A chave é o nome sem acento, em minúsculas. */
const CIDADES: Record<string, Ponto> = {
  bauru: { lat: -22.3145, lon: -49.0606 },
  "sao paulo": { lat: -23.5505, lon: -46.6333 },
  "rio de janeiro": { lat: -22.9068, lon: -43.1729 },
  curitiba: { lat: -25.4284, lon: -49.2733 },
  "belo horizonte": { lat: -19.9167, lon: -43.9345 },
  campinas: { lat: -22.9099, lon: -47.0626 },
  "ribeirao preto": { lat: -21.1775, lon: -47.8103 },
  santos: { lat: -23.9608, lon: -46.3336 },
  sorocaba: { lat: -23.5015, lon: -47.4526 },
  "sao jose dos campos": { lat: -23.2237, lon: -45.9009 },
  guarulhos: { lat: -23.4543, lon: -46.5337 },
  niteroi: { lat: -22.8832, lon: -43.1034 },
  salvador: { lat: -12.9777, lon: -38.5016 },
  recife: { lat: -8.0476, lon: -34.877 },
  fortaleza: { lat: -3.7319, lon: -38.5267 },
  brasilia: { lat: -15.7939, lon: -47.8828 },
  goiania: { lat: -16.6869, lon: -49.2648 },
  "porto alegre": { lat: -30.0346, lon: -51.2177 },
  manaus: { lat: -3.119, lon: -60.0217 },
  belem: { lat: -1.4558, lon: -48.5044 },
  florianopolis: { lat: -27.5954, lon: -48.548 },
  vitoria: { lat: -20.3155, lon: -40.3128 },
  natal: { lat: -5.7793, lon: -35.2009 },
  londrina: { lat: -23.3045, lon: -51.1696 },
  joinville: { lat: -26.3045, lon: -48.8487 },
  uberlandia: { lat: -18.9186, lon: -48.2772 },
  lisboa: { lat: 38.7223, lon: -9.1393 },
  porto: { lat: 41.1496, lon: -8.6109 },
  madrid: { lat: 40.4168, lon: -3.7038 },
  barcelona: { lat: 41.3874, lon: 2.1686 },
  valencia: { lat: 39.4699, lon: -0.3763 },
  sevilla: { lat: 37.3891, lon: -5.9845 },
  "cidade do mexico": { lat: 19.4326, lon: -99.1332 },
  miami: { lat: 25.7617, lon: -80.1918 },
};

const cacheCoordenadas = new Map<string, Ponto>();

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

type OsmElement = {
  type?: string;
  id?: number;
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

function chaveCidade(cidade: string, pais?: string): string {
  return `${fold(cidade)}|${countryCode(pais)}`;
}

async function localizarCidade(cidade: string, pais?: string): Promise<Ponto | null> {
  const chave = chaveCidade(cidade, pais);
  const pronta = CIDADES[fold(cidade)] || cacheCoordenadas.get(chave);
  if (pronta) return pronta;
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "1");
  url.searchParams.set("q", [cidade, pais].filter(Boolean).join(", "));
  const cc = countryCode(pais);
  if (cc) url.searchParams.set("countrycodes", cc);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => [])) as Array<{ lat?: string; lon?: string }>;
    const lat = Number(rows[0]?.lat);
    const lon = Number(rows[0]?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const ponto = { lat, lon };
    cacheCoordenadas.set(chave, ponto);
    return ponto;
  } catch {
    return null;
  }
}

function queryOverpass(ponto: Ponto, filtros: string[]): string {
  const raio = `(around:15000,${ponto.lat},${ponto.lon})`;
  const presenca =
    '(if: t["website"] || t["contact:website"] || t["contact:instagram"] || t["url"])';
  const linhas = filtros.map((filtro) => `  node["name"]${filtro}${presenca}${raio};`);
  return `[out:json][timeout:12];\n(\n${linhas.join("\n")}\n);\nout tags;`;
}

function queryContato(ponto: Ponto, filtros: string[]): string {
  const raio = `(around:15000,${ponto.lat},${ponto.lon})`;
  const contato =
    '(if: t["phone"] || t["contact:phone"] || t["contact:whatsapp"] || t["addr:street"])';
  const usados = filtros.slice(0, 2);
  const linhas = usados.map((filtro) => `  node["name"]${filtro}${contato}${raio};`);
  if (usados[0]) linhas.push(`  way["name"]${usados[0]}${contato}${raio};`);
  return `[out:json][timeout:8];\n(\n${linhas.join("\n")}\n);\nout tags;`;
}

async function consultarOverpass(
  endpoint: string,
  query: string,
  signal: AbortSignal,
): Promise<OsmElement[]> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    body: `data=${encodeURIComponent(query)}`,
    signal,
  });
  const text = await res.text();
  if (!res.ok || text.trimStart().startsWith("<") || /runtime error/i.test(text)) {
    throw new Error(String(res.status || 502));
  }
  const payload = JSON.parse(text) as { elements?: OsmElement[] };
  return Array.isArray(payload.elements) ? payload.elements : [];
}

async function primeiroEspelho(query: string, esperaMs = 9000): Promise<OsmElement[] | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), esperaMs);
  try {
    return await Promise.any(
      OVERPASS.map(async (endpoint) => {
        const rows = await consultarOverpass(endpoint, query, controller.signal);
        controller.abort();
        return rows;
      }),
    );
  } catch (err) {
    console.error(
      "[Overpass]",
      err instanceof Error ? err.name : "espelhos",
    );
    return null;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export type BuscaOverpass = {
  lojas: EstabelecimentoOverpass[];
  mapaIndisponivel: boolean;
};

export async function buscarConcorrentesOverpass(opts: {
  cidade: string;
  pais?: string;
  nicho: string;
  limite?: number;
}): Promise<BuscaOverpass> {
  const cidade = opts.cidade.trim().slice(0, 80);
  const nicho = opts.nicho.trim().slice(0, 80);
  const limite = Math.min(40, Math.max(1, Math.round(opts.limite || 25)));
  if (cidade.length < 2) throw new Error("Informe a cidade para buscar no mapa.");
  if (nicho.length < 2) throw new Error("Informe o nicho.");

  const ponto = await localizarCidade(cidade, opts.pais);
  if (!ponto) return { lojas: [], mapaIndisponivel: true };
  const filtros = filtrosDoNicho(nicho);
  const elements = await primeiroEspelho(queryOverpass(ponto, filtros), 7000);
  if (!elements) return { lojas: [], mapaIndisponivel: true };

  const montar = (lista: OsmElement[], exigirSite: boolean) => {
    const vistos = new Set<string>();
    const lojas: EstabelecimentoOverpass[] = [];
    for (const element of lista) {
      const tags = element.tags || {};
      const nome = String(tags.name || "").trim();
      const digital = urlDigital(tags);
      const osm =
        element.id && (element.type === "node" || element.type === "way")
          ? `https://www.openstreetmap.org/${element.type}/${element.id}`
          : "";
      const url = digital || (!exigirSite ? osm : "");
      if (nome.length < 2 || !url) continue;
      if (!digital && !telefoneDe(tags) && !enderecoDe(tags)) continue;
      const chave = url.replace(/\/+$/, "").toLowerCase();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      lojas.push({
        nome: nome.slice(0, 180),
        url,
        plataforma: digital ? classificarPlataforma(digital) : "Contato no mapa",
        telefone: telefoneDe(tags),
        endereco: enderecoDe(tags),
        cidade,
        nicho,
      });
      if (lojas.length >= limite) break;
    }
    return lojas;
  };

  let lojas = montar(elements, true);
  if (lojas.length === 0) {
    const contato = await primeiroEspelho(queryContato(ponto, filtros), 4000);
    if (contato) lojas = montar(contato, false);
  }
  return { lojas, mapaIndisponivel: false };
}

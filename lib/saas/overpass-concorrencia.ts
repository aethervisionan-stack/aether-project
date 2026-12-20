/**
 * Busca gratuita de estabelecimentos reais via OpenStreetMap (Overpass).
 * O Nominatim só localiza a cidade. A lista de lojas vem do Overpass.
 */

import { normalizarUrlConcorrente } from "@/lib/saas/hunter-concorrencia";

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
  "rio branco": { lat: -9.9754, lon: -67.8249 },
  maceio: { lat: -9.6498, lon: -35.7089 },
  macapa: { lat: 0.0356, lon: -51.0705 },
  cuiaba: { lat: -15.601, lon: -56.0974 },
  "campo grande": { lat: -20.4697, lon: -54.6201 },
  "sao luis": { lat: -2.5387, lon: -44.2825 },
  "joao pessoa": { lat: -7.1195, lon: -34.845 },
  teresina: { lat: -5.0892, lon: -42.8019 },
  "porto velho": { lat: -8.7612, lon: -63.9004 },
  "boa vista": { lat: 2.8235, lon: -60.6758 },
  aracaju: { lat: -10.9472, lon: -37.0731 },
  palmas: { lat: -10.2491, lon: -48.3243 },
  "sao jose do rio preto": { lat: -20.8113, lon: -49.3758 },
  piracicaba: { lat: -22.7253, lon: -47.6492 },
  jundiai: { lat: -23.1857, lon: -46.8978 },
  "sao bernardo do campo": { lat: -23.6914, lon: -46.5646 },
  osasco: { lat: -23.5325, lon: -46.7917 },
  "juiz de fora": { lat: -21.7642, lon: -43.3503 },
  contagem: { lat: -19.932, lon: -44.054 },
  uberaba: { lat: -19.7472, lon: -47.9381 },
  "montes claros": { lat: -16.7282, lon: -43.8578 },
  maringa: { lat: -23.4205, lon: -51.9333 },
  cascavel: { lat: -24.9578, lon: -53.4595 },
  "ponta grossa": { lat: -25.0945, lon: -50.1633 },
  blumenau: { lat: -26.9194, lon: -49.0661 },
  chapeco: { lat: -27.1004, lon: -52.6152 },
  "caxias do sul": { lat: -29.1634, lon: -51.1797 },
  pelotas: { lat: -31.7654, lon: -52.3376 },
  canoas: { lat: -29.9178, lon: -51.1839 },
  "feira de santana": { lat: -12.2664, lon: -38.9663 },
  "vitoria da conquista": { lat: -14.8619, lon: -40.8442 },
  "campos dos goytacazes": { lat: -21.7622, lon: -41.3181 },
  olinda: { lat: -8.0089, lon: -34.8553 },
  caruaru: { lat: -8.2824, lon: -35.976 },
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
  { nome: "99Food", hosts: ["99food.com", "99app.com"] },
  { nome: "Trinks", hosts: ["trinks.com"] },
  { nome: "Avec", hosts: ["avec.app"] },
  { nome: "Glovo", hosts: ["glovoapp.com"] },
  { nome: "Uber Eats", hosts: ["ubereats.com"] },
  { nome: "Just Eat", hosts: ["just-eat"] },
  { nome: "Deliveroo", hosts: ["deliveroo"] },
  { nome: "TheFork", hosts: ["thefork"] },
  { nome: "Carta.menu", hosts: ["carta.menu"] },
  { nome: "Instagram / Linktree", hosts: ["instagram.com", "linktr.ee", "linktree.com"] },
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
  semSite?: boolean;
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
  return "Site Externo";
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
  const raw = String(
    tags["contact:whatsapp"] ||
      tags["contact:mobile"] ||
      tags.mobile ||
      tags["contact:phone"] ||
      tags.phone ||
      tags["phone:mobile"] ||
      "",
  );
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

const ORGAO_PUBLICO = new Set([
  "school",
  "university",
  "college",
  "kindergarten",
  "bank",
  "atm",
  "courthouse",
  "police",
  "fire_station",
  "post_office",
  "townhall",
  "embassy",
  "library",
  "public_building",
  "government",
  "administrative",
  "tax",
  "customs",
  "prison",
  "ranger_station",
]);

function orgaoPublico(tags: Record<string, string>): boolean {
  const campos = [tags.amenity, tags.office, tags.shop, tags.craft, tags.building];
  if (campos.some((valor) => valor && ORGAO_PUBLICO.has(valor))) return true;
  return /prefeitura|escola municipal|escola estadual|banco do brasil|caixa economica|correios/i.test(
    String(tags.name || ""),
  );
}

function deslocar(ponto: Ponto, norteKm: number, lesteKm: number): Ponto {
  const lat = ponto.lat + norteKm / 111;
  const cos = Math.cos((ponto.lat * Math.PI) / 180);
  const lon = ponto.lon + lesteKm / (111 * Math.max(0.2, cos));
  return { lat, lon };
}

/** Centro e quatro pontos a 4km, 8km, 12km... conforme a rodada. */
function gradeDaCidade(ponto: Ponto, anel: number): Ponto[] {
  const km = 4 * (Math.max(0, anel) + 1);
  return [
    ponto,
    deslocar(ponto, km, 0),
    deslocar(ponto, -km, 0),
    deslocar(ponto, 0, km),
    deslocar(ponto, 0, -km),
  ];
}

function nichoComida(nicho: string): boolean {
  return /pizza|hambur|burger|lanche|restaur|sushi|a[cç]a[ií]|marmit|comida|delivery|pastel|esfiha|padaria|lanchonete/i.test(
    nicho,
  );
}

function queryGrade(ponto: Ponto, nicho = ""): string {
  const raio = `(around:12000,${ponto.lat},${ponto.lon})`;
  const contato = nichoComida(nicho)
    ? ""
    : '(if: t["phone"] || t["contact:phone"] || t["contact:whatsapp"] || t["website"] || t["contact:website"] || t["contact:instagram"] || t["url"] || t["addr:street"])';
  const linhas = nichoComida(nicho)
    ? [
        `  node["name"]["amenity"~"restaurant|fast_food|cafe"]${raio};`,
        `  way["name"]["amenity"~"restaurant|fast_food|cafe"]${raio};`,
        `  node["name"]["cuisine"]${raio};`,
        `  way["name"]["cuisine"]${raio};`,
      ]
    : ["amenity", "shop", "craft", "office"].flatMap((tipo) => [
        `  node["name"]["${tipo}"]${contato}${raio};`,
        `  way["name"]["${tipo}"]${contato}${raio};`,
      ]);
  return `[out:json][timeout:12];\n(\n${linhas.join("\n")}\n);\nout center 500;`;
}

function queryOverpass(ponto: Ponto, filtros: string[]): string {
  const raio = `(around:15000,${ponto.lat},${ponto.lon})`;
  const presenca =
    '(if: t["website"] || t["contact:website"] || t["contact:instagram"] || t["url"])';
  const linhas = filtros.map((filtro) => `  node["name"]${filtro}${presenca}${raio};`);
  return `[out:json][timeout:12];\n(\n${linhas.join("\n")}\n);\nout center 250;`;
}

function queryContato(ponto: Ponto, filtros: string[]): string {
  const raio = `(around:15000,${ponto.lat},${ponto.lon})`;
  const contato =
    '(if: t["phone"] || t["contact:phone"] || t["contact:whatsapp"] || t["addr:street"])';
  const usados = filtros.slice(0, 2);
  const linhas = usados.map((filtro) => `  node["name"]${filtro}${contato}${raio};`);
  if (usados[0]) linhas.push(`  way["name"]${usados[0]}${contato}${raio};`);
  return `[out:json][timeout:8];\n(\n${linhas.join("\n")}\n);\nout center 250;`;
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
  grade?: boolean;
  anel?: number;
  esperaMs?: number;
}): Promise<BuscaOverpass> {
  const cidade = opts.cidade.trim().slice(0, 80);
  const nicho = opts.nicho.trim().slice(0, 80);
  const teto = opts.grade ? 500 : 250;
  const limite = Math.min(teto, Math.max(1, Math.round(opts.limite || teto)));
  if (cidade.length < 2) throw new Error("Informe a cidade para buscar no mapa.");
  if (nicho.length < 2) throw new Error("Informe o nicho.");

  const ponto = await localizarCidade(cidade, opts.pais);
  if (!ponto) return { lojas: [], mapaIndisponivel: true };
  if (opts.grade) {
    const espera = Math.min(12000, Math.max(1500, opts.esperaMs || 8000));
    const zonas = gradeDaCidade(ponto, opts.anel || 0);
    const lotes = await Promise.all(
      zonas.map((zona) => primeiroEspelho(queryGrade(zona, nicho), espera)),
    );
    if (lotes.every((lote) => !lote)) return { lojas: [], mapaIndisponivel: true };
    const elements = lotes.flatMap((lote) => lote || []);
    const vistos = new Set<string>();
    const lojas: EstabelecimentoOverpass[] = [];
    const nichoFold = fold(nicho);
    const combinam: EstabelecimentoOverpass[] = [];
    const demais: EstabelecimentoOverpass[] = [];
    for (const element of elements) {
      const tags = element.tags || {};
      const nome = String(tags.name || "").trim();
      if (nome.length < 2 || orgaoPublico(tags)) continue;
      const digital = urlDigital(tags);
      const telefone = telefoneDe(tags);
      const endereco = enderecoDe(tags);
      if (!nichoComida(nicho) && !digital && !telefone && !endereco) continue;
      const plataforma = digital ? classificarPlataforma(digital) : "Sem site";
      const url = digital ? normalizarUrlConcorrente(digital, nome, cidade, plataforma) : "";
      const chave = (digital ? url : `sem:${fold(nome)}`).replace(/\/+$/, "").toLowerCase();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      const loja: EstabelecimentoOverpass = {
        nome: nome.slice(0, 180),
        url: digital ? url : "",
        plataforma: digital ? plataforma : "Sem site",
        telefone,
        endereco,
        cidade,
        nicho,
        semSite: !digital,
      };
      const texto = fold(`${nome} ${tags.cuisine || ""} ${tags.amenity || ""} ${tags.shop || ""} ${tags.craft || ""}`);
      const termos = nichoFold.split(/[^a-z0-9]+/).filter((parte) => parte.length >= 4);
      if (termos.some((termo) => texto.includes(termo))) combinam.push(loja);
      else demais.push(loja);
    }
    lojas.push(...combinam, ...demais);
    return { lojas: lojas.slice(0, limite), mapaIndisponivel: false };
  }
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
      if (nome.length < 2) continue;
      if (!digital && exigirSite) continue;
      if (!digital && !telefoneDe(tags) && !enderecoDe(tags)) continue;
      const plataforma = digital ? classificarPlataforma(digital) : "Contato no mapa";
      const url = normalizarUrlConcorrente(digital, nome, cidade, plataforma);
      const chave = (digital ? url : `sem:${fold(nome)}`).replace(/\/+$/, "").toLowerCase();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      lojas.push({
        nome: nome.slice(0, 180),
        url: digital ? url : "",
        plataforma: digital ? plataforma : "Sem site",
        telefone: telefoneDe(tags),
        endereco: enderecoDe(tags),
        cidade,
        nicho,
        semSite: !digital,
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

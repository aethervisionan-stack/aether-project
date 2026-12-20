/**
 * Busca direcionada a lojas ativas nos cardápios dos concorrentes.
 * Consultas por marca da plataforma, chaves pagas quando existirem e
 * fallback público (DuckDuckGo, Bing, Google, diretório MenuDino).
 */

import { buscarPlacesPaginado } from "@/lib/hunter/googlePlacesSearch";
import { googlePlacesApiKey, hasGooglePlacesKey } from "@/lib/saas/radar-clientes";
import "@/lib/saas/cidades-brasil";
import { inferirEstado } from "@/lib/saas/estado-loja";

const NAVEGADOR =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

export type LojaConcorrente = {
  nome: string;
  url: string;
  plataforma: string;
  telefone: string;
  endereco: string;
  cidade: string;
  segmento?: string;
  nicho?: string;
  semSite?: boolean;
};

type HitBusca = { href: string; titulo: string; snippet?: string };

export type HunterBuscaMeta = {
  serperAtiva: boolean;
  fonteUsada: string;
  totalBruto: number;
  erroExterno: string | null;
};

export type HunterBuscaDetalhe = {
  lojas: LojaConcorrente[];
  meta: HunterBuscaMeta;
};

type PlataformaAlvo = {
  id: string;
  nome: string;
  sites: string[];
};

const PLATAFORMAS: PlataformaAlvo[] = [
  { id: "anota", nome: "Anota AI", sites: ["pedido.anota.ai", "anota.ai"] },
  { id: "goomer", nome: "Goomer", sites: ["goomer.app"] },
  { id: "cardapioweb", nome: "Cardápio Web", sites: ["cardapioweb.com", "app.cardapioweb.com"] },
  { id: "menudino", nome: "MenuDino", sites: ["menudino.com"] },
  { id: "olaclick", nome: "OlaClick", sites: ["ola.click", "olaclick.com", "olaclick.app"] },
  { id: "pedirto", nome: "Pedir.to", sites: ["pedir.to"] },
  { id: "yooga", nome: "Yooga", sites: ["yooga.com.br"] },
  { id: "ifood", nome: "iFood", sites: ["ifood.com.br/delivery"] },
];

const HOSTS_INSTITUCIONAIS = new Set([
  "anota.ai",
  "www.anota.ai",
  "admin.anota.ai",
  "goomer.app",
  "www.goomer.app",
  "dashboard.goomer.app",
  "goomer.com.br",
  "www.goomer.com.br",
  "cardapioweb.com",
  "www.cardapioweb.com",
  "app.cardapioweb.com",
  "ajuda.cardapioweb.com",
  "menudino.com",
  "www.menudino.com",
  "olaclick.com",
  "www.olaclick.com",
  "olaclick.app",
  "admin.olaclick.app",
  "pedir.to",
  "www.pedir.to",
  "yooga.com.br",
  "www.yooga.com.br",
  "blog.yooga.com.br",
  "ajuda.yooga.com.br",
  "ifood.com.br",
  "www.ifood.com.br",
]);

function fold(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const TERMOS_SERVICO_HUNTER =
  /(clinica|estetica|salao|cabeleireir|manicure|pedicure|sobrancelha|cilios|barbearia|pet\s*shop|petshop|veterinari|banho e tosa|odonto|dentista|psicolog|fisioterapia|pilates|academia|oficina|lava rapido|advocacia|contabilidade|consultorio)/;

export function ehResultadoServicoHunter(
  titulo: string,
  snippet = "",
  url = "",
): boolean {
  const blob = fold(`${titulo} ${snippet} ${url}`).replace(/[_./-]+/g, " ");
  return TERMOS_SERVICO_HUNTER.test(blob);
}

export function ehNichoServicoHunter(nicho: string): boolean {
  return ehResultadoServicoHunter(nicho);
}

function envKey(name: string): string {
  return String(process.env[name] || "").trim();
}

export function nichoLimpoHunter(nicho: string): string {
  const n = fold(nicho).replace(/&/g, " ").replace(/\s+/g, " ").trim();
  if (/lanche|hot dog/.test(n)) return "lanche";
  if (/acai|sorvet/.test(n)) return "acai";
  if (/marmit|executivo/.test(n)) return "marmita";
  if (/sushi|japones/.test(n)) return "sushi";
  if (/pastel|salgad/.test(n)) return "pastel";
  if (/esfiha|arabe/.test(n)) return "esfiha";
  if (/frango|churrasco|espet/.test(n)) return "churrasco";
  if (/doce|bolo|doceria/.test(n)) return "doceria";
  if (/padaria|cafe/.test(n)) return "padaria";
  if (/bebida|adega/.test(n)) return "adega";
  if (/hambur|burger/.test(n)) return "burger";
  if (/pizza/.test(n)) return "pizza";
  return n.replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim() || "delivery";
}

function palavrasDoNicho(nicho: string): string {
  return nichoLimpoHunter(nicho);
}

function idConcorrenteHunter(concorrente?: string): string {
  const id = fold(concorrente || "");
  if (!id || id === "todos" || id === "todos os concorrentes") return "";
  if (id === "menudino_olaclick") return "menudino_olaclick";
  if (/anota/.test(id)) return "anota";
  if (/goomer/.test(id)) return "goomer";
  if (/cardapio/.test(id)) return "cardapioweb";
  if (/menudino/.test(id)) return "menudino";
  if (/ola/.test(id)) return "olaclick";
  if (/ifood/.test(id)) return "ifood";
  return id;
}

function plataformasDoFiltro(concorrente?: string): PlataformaAlvo[] {
  const id = idConcorrenteHunter(concorrente);
  if (!id) return PLATAFORMAS;
  if (id === "menudino_olaclick") {
    return PLATAFORMAS.filter((item) => item.id === "menudino" || item.id === "olaclick");
  }
  const hit = PLATAFORMAS.find((item) => item.id === id);
  return hit ? [hit] : PLATAFORMAS;
}

const MARCA_CONCORRENTE: Record<string, string> = {
  anota: "pedido anota ai",
  goomer: "goomer app",
  cardapioweb: "cardapio web",
  menudino: "menudino",
  olaclick: "olaclick",
  ifood: "ifood delivery",
};

export type ConsultaSerperHunter = { q: string; page: number };

export function consultasConcorrentes(
  cidade: string,
  nicho: string,
  concorrente?: string,
): string[] {
  return [...new Set(consultasSerperHunter(cidade, nicho, concorrente).map((item) => item.q))];
}

export function consultasSerperHunter(
  cidade: string,
  nicho: string,
  concorrente?: string,
): ConsultaSerperHunter[] {
  const local = cidade.trim();
  const tema = nichoLimpoHunter(nicho);
  const id = idConcorrenteHunter(concorrente);
  if (id === "menudino_olaclick") {
    return [
      { q: `menudino ${local} ${tema}`, page: 1 },
      { q: `menudino ${local} ${tema}`, page: 2 },
      { q: `olaclick ${local} cardapio`, page: 1 },
      { q: `olaclick ${local} cardapio`, page: 2 },
    ];
  }
  if (id && MARCA_CONCORRENTE[id]) {
    const marca = MARCA_CONCORRENTE[id];
    return [
      { q: `${marca} ${local} ${tema}`, page: 1 },
      { q: `${marca} ${local} ${tema}`, page: 2 },
      { q: `${marca} ${local} cardapio`, page: 1 },
      { q: `${marca} ${local} cardapio`, page: 2 },
    ];
  }
  return [
    { q: `pedido anota ai ${local} ${tema}`, page: 1 },
    { q: `pedido anota ai ${local} ${tema}`, page: 2 },
    { q: `goomer app ${local} ${tema}`, page: 1 },
    { q: `goomer app ${local} delivery`, page: 2 },
    { q: `cardapio web ${local} ${tema}`, page: 1 },
    { q: `menudino ${local} delivery`, page: 2 },
  ];
}

export function consultasFallbackCidade(cidade: string): ConsultaSerperHunter[] {
  const local = cidade.trim();
  return [
    { q: `pedido anota ai ${local} delivery`, page: 2 },
    { q: `goomer app ${local} cardapio`, page: 2 },
  ];
}

export function consultaAmplaConcorrentes(cidade: string): string {
  return `pedido anota ai ${cidade.trim()} delivery`;
}

function querySerperPermitida(q: string): boolean {
  return !/site:|&|\.(ai|app|com|br)\b|"[^"]*\.[^"]*"/i.test(q);
}

function hostDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function pathDe(url: string): string[] {
  try {
    return new URL(url).pathname.split("/").filter(Boolean);
  } catch {
    return [];
  }
}

export function plataformaDaUrlConcorrente(url: string): string | null {
  const host = hostDe(url);
  if (!host) return null;
  if (host === "pedido.anota.ai" || host.endsWith(".anota.ai")) {
    if (HOSTS_INSTITUCIONAIS.has(host)) return null;
    const path = pathDe(url);
    if (host === "pedido.anota.ai") {
      if (path[0] === "loja" && path[1]) return "Anota AI";
      return path[0] ? "Anota AI" : null;
    }
    return "Anota AI";
  }
  if (host.endsWith(".goomer.app") && !/^(www|dashboard|static|api|check-api-go)\./.test(host)) {
    return "Goomer";
  }
  if (host === "app.cardapioweb.com") {
    const slug = pathDe(url)[0] || "";
    if (slug && !/^(login|assets|api)$/i.test(slug)) return "Cardápio Web";
    return null;
  }
  if (host.endsWith(".cardapioweb.com") && !HOSTS_INSTITUCIONAIS.has(host)) {
    return "Cardápio Web";
  }
  if (host.endsWith(".menudino.com") && !/^(www|files|app)\./.test(host) && host !== "menudino.com") {
    return "MenuDino";
  }
  if (host === "app.menudino.com" && pathDe(url)[0]) return "MenuDino";
  if (host.endsWith(".ola.click") && host !== "ola.click" && host !== "pedido.ola.click") {
    return "OlaClick";
  }
  if (host === "pedido.ola.click" || host.endsWith(".olaclick.app")) return "OlaClick";
  if (host.endsWith(".pedir.to") || (host === "pedir.to" && pathDe(url)[0])) return "Pedir.to";
  if (host.endsWith(".yooga.com.br") && !/^(www|blog|ajuda|lp)\./.test(host)) return "Yooga";
  if (host === "ifood.com.br" || host.endsWith(".ifood.com.br")) {
    const path = pathDe(url);
    if (path[0] === "delivery" && path.length >= 3) return "iFood";
  }
  return null;
}

export function ehLojaConcorrente(url: string): boolean {
  const host = hostDe(url);
  if (!host || HOSTS_INSTITUCIONAIS.has(host) || HOSTS_INSTITUCIONAIS.has(`www.${host}`)) {
    return Boolean(plataformaDaUrlConcorrente(url));
  }
  return Boolean(plataformaDaUrlConcorrente(url));
}

export function limparNomeLojaConcorrente(titulo: string, cidade: string): string {
  let nome = String(titulo || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
  const cortes = [
    /\s*[-|–—]\s*card[aá]pio digital\b.*$/i,
    /\s*[-|–—]\s*card[aá]pio\b.*$/i,
    /\s+-\s+card[aá]pio\s*$/i,
    /^card[aá]pio\s+/i,
    /\s*[-|–—|]\s*(anota\.?ai|goomer|card[aá]pio web|menudino|olaclick|pedir\.to|yooga)\b.*$/i,
    /\s*[-|–—]\s*card[aá]pio e delivery em\b.*$/i,
    /\s*[-|–—]\s*informa[cç][oõ]es pe[cç]a online\b.*$/i,
    /\s*\|\s*pe[cç]a online\b.*$/i,
    /\s*[-|–—]\s*ifood\b.*$/i,
    /\s*[-|–—]\s*delivery em\b.*$/i,
  ];
  for (const corte of cortes) nome = nome.replace(corte, "");
  const cidadeRx = cidade.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  nome = nome.replace(new RegExp(`\\s*[-|–—]\\s*${cidadeRx}\\s*$`, "i"), "");
  nome = nome.replace(new RegExp(`\\s+em\\s+${cidadeRx}\\s*$`, "i"), "");
  return nome.replace(/\s+/g, " ").trim().slice(0, 120);
}

function nomeDoSlug(url: string): string {
  const host = hostDe(url);
  const path = pathDe(url);
  let slug = "";
  if (host === "pedido.anota.ai") slug = path[1] || "";
  else if (host === "app.cardapioweb.com" || host === "app.menudino.com") slug = path[0] || "";
  else slug = host.split(".")[0] || path[path.length - 1] || "";
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\p{L}/gu, (letra) => letra.toUpperCase())
    .slice(0, 120);
}

function normalizarUrlLoja(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    parsed.search = "";
    parsed.protocol = "https:";
    let href = parsed.toString();
    if (href.endsWith("/") && parsed.pathname === "/") href = href.slice(0, -1) + "/";
    return href.replace(/\/$/, (parsed.hostname.endsWith("goomer.app") ||
      parsed.hostname.endsWith("menudino.com") ||
      parsed.hostname.endsWith("ola.click")
      ? "/"
      : ""));
  } catch {
    return url;
  }
}

function digitosTelefone(raw: string): string {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) return digits.slice(0, 13);
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits.length >= 10 && digits.length <= 13 ? digits : "";
}

function extrairTelefone(blob: string): string {
  const texto = String(blob || "");
  const padroes = [
    /wa\.me\/(\d{10,15})/i,
    /(?:api\.)?whatsapp\.com\/send\?phone=(\d{10,15})/i,
    /whatsapp_phone_number"\s*:\s*"([^"]+)"/i,
    /"order_whatsapp"\s*:\s*"([^"]+)"/i,
    /"whatsApp"\s*:\s*"([^"]+)"/i,
    /WhatsApp:\s*([+\d\s()-]{10,20})/i,
    /"telephone"\s*:\s*"([^"]+)"/i,
    /"phone_number"\s*:\s*"([^"]+)"/i,
    /tel:\+?(\d{10,15})/i,
    /\((\d{2})\)\s*9?\d{4}-?\d{4}/,
    /\b(\d{2})\s*9?\d{4}-?\d{4}\b/,
  ];
  for (const padrao of padroes) {
    const match = texto.match(padrao);
    if (!match) continue;
    const bruto = match[1] && match[1].length <= 2 && match[0]
      ? match[0]
      : match[1] || match[0];
    const digits = digitosTelefone(bruto);
    if (digits.length >= 12) return digits;
  }
  return "";
}

function extrairJsonLd(html: string): Record<string, unknown> | null {
  const blocos = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const bloco of blocos) {
    try {
      const parsed = JSON.parse(bloco[1] || "");
      const item = Array.isArray(parsed) ? parsed[0] : parsed;
      if (item && typeof item === "object") return item as Record<string, unknown>;
    } catch {
      /* próximo bloco */
    }
  }
  return null;
}

function cidadeBate(blob: string, cidade: string): boolean {
  const alvo = fold(cidade);
  if (!alvo) return true;
  return fold(blob).includes(alvo);
}

async function fetchTexto(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<{ ok: boolean; status: number; text: string }> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "User-Agent": NAVEGADOR,
        Accept: "text/html,application/json,application/xhtml+xml",
        "Accept-Language": "pt-BR,pt;q=0.9",
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "follow",
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch {
    return { ok: false, status: 0, text: "" };
  }
}

function decodificarLink(href: string): string {
  let raw = href.replace(/&amp;/g, "&").trim();
  if (!raw || raw.startsWith("#") || raw.startsWith("javascript:")) return "";
  if (raw.startsWith("//")) raw = `https:${raw}`;
  try {
    const url = new URL(raw, "https://lite.duckduckgo.com");
    const uddg = url.searchParams.get("uddg");
    if (uddg) return decodeURIComponent(uddg);
    if (url.hostname.includes("bing.com") && url.pathname.includes("/ck/")) {
      const token = (url.searchParams.get("u") || "")
        .replace(/^a1/, "")
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      const padded = token + "=".repeat((4 - (token.length % 4)) % 4);
      const decoded = Buffer.from(padded, "base64").toString("utf8");
      if (decoded.startsWith("http")) return decoded;
    }
    if (
      url.hostname.includes("duckduckgo.com") ||
      url.hostname.includes("bing.com") ||
      url.hostname.includes("yahoo.com") ||
      url.hostname.includes("google.")
    ) {
      return "";
    }
    return url.toString();
  } catch {
    return "";
  }
}

function hitsDoHtml(html: string): HitBusca[] {
  const hits: HitBusca[] = [];
  const ancoras = [
    ...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi),
  ];
  for (const match of ancoras) {
    const href = decodificarLink(match[1] || "");
    if (!href || !ehLojaConcorrente(href)) continue;
    hits.push({
      href,
      titulo: String(match[2] || "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    });
  }
  const soltos = [
    ...html.matchAll(
      /https?:\/\/(?:pedido\.anota\.ai\/loja\/[a-z0-9-]+|[a-z0-9-]+\.goomer\.app\/?|app\.cardapioweb\.com\/[a-z0-9_]+|[a-z0-9-]+\.menudino\.com\/?|[a-z0-9-]+\.ola\.click\/?|[a-z0-9.-]+\.pedir\.to\/?[^\s"'<>]*|www\.ifood\.com\.br\/delivery\/[^\s"'<>]+)/gi,
    ),
  ];
  for (const match of soltos) {
    if (ehLojaConcorrente(match[0])) hits.push({ href: match[0], titulo: "" });
  }
  return hits;
}

function hitsDoRss(xml: string): HitBusca[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
    .map((item) => {
      const titulo = ((item[1].match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "")
        .replace(/<!\[CDATA\[|\]\]>/g, "")
        .trim();
      const href = ((item[1].match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || "")
        .replace(/<!\[CDATA\[|\]\]>/g, "")
        .trim();
      return { href, titulo };
    })
    .filter((hit) => ehLojaConcorrente(hit.href));
}

async function buscarSerper(
  q: string,
  page = 1,
): Promise<{ hits: HitBusca[]; erro: string | null }> {
  const apiKey = String(process.env.SERPER_API_KEY || "").trim();
  if (!apiKey) return { hits: [], erro: null };
  if (!querySerperPermitida(q)) {
    console.error("[Modo Hunter Error]", "serper", "query bloqueada", q);
    return {
      hits: [],
      erro: "A consulta da Serper foi bloqueada porque continha domínio ou operador restrito.",
    };
  }
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q, gl: "br", hl: "pt-br", num: 20, page }),
      signal: AbortSignal.timeout(4500),
    });
    const text = await res.text();
    if (!res.ok) {
      const corpo = text.replace(/\s+/g, " ").trim().slice(0, 300);
      console.error("[Modo Hunter Error]", "serper", res.status, corpo || "(sem corpo)");
      const creditoEsgotado =
        (res.status === 400 || res.status === 402 || res.status === 403) &&
        /credit|quota|not enough|insufficient|payment required|esgotad/i.test(corpo);
      const motivo = creditoEsgotado
        ? "Os créditos da Serper acabaram. Troque ou recarregue a SERPER_API_KEY."
        : res.status === 401 || res.status === 403
          ? "A Serper recusou a SERPER_API_KEY. Confira a chave no ambiente da Vercel."
          : `A Serper respondeu HTTP ${res.status}${corpo ? `: ${corpo}` : "."}`;
      return { hits: [], erro: motivo };
    }
    const json = JSON.parse(text) as {
      organic?: Array<{ link?: string; title?: string; snippet?: string }>;
      message?: string;
    };
    const hits = (json.organic || [])
      .map((item) => ({
        href: String(item.link || ""),
        titulo: String(item.title || ""),
        snippet: String(item.snippet || ""),
      }))
      .filter(
        (item) =>
          ehLojaConcorrente(item.href) &&
          !ehResultadoServicoHunter(item.titulo, item.snippet, item.href),
      );
    return { hits, erro: null };
  } catch (err) {
    const abortado = err instanceof Error && /abort|timeout/i.test(err.message);
    return {
      hits: [],
      erro: abortado
        ? "A Serper não respondeu em 4,5s."
        : "A busca da Serper falhou nesta consulta.",
    };
  }
}

async function buscarGoogleCse(q: string): Promise<HitBusca[]> {
  const key = envKey("GOOGLE_CSE_API_KEY");
  const cx = envKey("GOOGLE_CSE_CX");
  if (!key || !cx) return [];
  const url = new URL("https://www.googleapis.com/customsearch/v1");
  url.searchParams.set("key", key);
  url.searchParams.set("cx", cx);
  url.searchParams.set("q", q);
  url.searchParams.set("num", "10");
  url.searchParams.set("gl", "br");
  url.searchParams.set("hl", "pt-BR");
  const hit = await fetchTexto(url.toString(), {}, 8000);
  if (!hit.ok) return [];
  try {
    const json = JSON.parse(hit.text) as {
      items?: Array<{ link?: string; title?: string }>;
    };
    return (json.items || [])
      .map((item) => ({ href: String(item.link || ""), titulo: String(item.title || "") }))
      .filter(
        (item) =>
          ehLojaConcorrente(item.href) &&
          !ehResultadoServicoHunter(item.titulo, "", item.href),
      );
  } catch {
    return [];
  }
}

async function buscarDuckDuckGo(q: string): Promise<HitBusca[]> {
  const post = await fetchTexto(
    "https://lite.duckduckgo.com/lite/",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ q }),
    },
    4000,
  );
  if (post.text) {
    const hits = hitsDoHtml(post.text);
    if (hits.length) return hits;
  }
  const html = await fetchTexto(
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
    {},
    4000,
  );
  return html.text ? hitsDoHtml(html.text) : [];
}

async function buscarBing(q: string): Promise<HitBusca[]> {
  const rss = await fetchTexto(
    `https://www.bing.com/search?format=rss&q=${encodeURIComponent(q)}&setlang=pt-BR&cc=BR`,
    { headers: { Accept: "application/rss+xml,text/xml" } },
    4000,
  );
  const rssHits = rss.text ? hitsDoRss(rss.text) : [];
  if (rssHits.length) return rssHits;
  const html = await fetchTexto(
    `https://www.bing.com/search?q=${encodeURIComponent(q)}&setlang=pt-BR&cc=BR&count=20`,
    {},
    4000,
  );
  return html.text ? hitsDoHtml(html.text) : [];
}

async function buscarGooglePublico(q: string): Promise<HitBusca[]> {
  const html = await fetchTexto(
    `https://www.google.com/search?q=${encodeURIComponent(q)}&hl=pt-BR&num=10&gbv=1`,
    { headers: { "User-Agent": MOBILE_UA } },
    4000,
  );
  return html.text ? hitsDoHtml(html.text) : [];
}

async function buscarYahoo(q: string): Promise<HitBusca[]> {
  const html = await fetchTexto(
    `https://br.search.yahoo.com/search?p=${encodeURIComponent(q)}`,
    {},
    4000,
  );
  return html.text ? hitsDoHtml(html.text) : [];
}

async function buscarJinaGoogle(q: string): Promise<HitBusca[]> {
  const hit = await fetchTexto(
    `https://r.jina.ai/https://www.google.com/search?q=${encodeURIComponent(q)}&hl=pt-BR&num=10`,
    { headers: { Accept: "text/plain" } },
    6000,
  );
  return hit.text ? hitsDoHtml(hit.text) : [];
}

async function buscarCommonCrawl(
  cidade: string,
  concorrente?: string,
): Promise<HitBusca[]> {
  const cidadeSlug = fold(cidade).replace(/[^a-z0-9]+/g, "-");
  const cidadeToken = fold(cidade).replace(/[^a-z0-9]+/g, "");
  const hits: HitBusca[] = [];
  for (const plataforma of plataformasDoFiltro(concorrente)) {
    const dominio = plataforma.sites[0].split("/")[0];
    const url = new URL("https://index.commoncrawl.org/CC-MAIN-2026-51-index");
    url.searchParams.set("url", dominio);
    url.searchParams.set("matchType", "domain");
    url.searchParams.set("output", "json");
    url.searchParams.set("limit", "80");
    const hit = await fetchTexto(url.toString(), { headers: { Accept: "application/json" } }, 5000);
    if (!hit.ok || !hit.text) continue;
    for (const linha of hit.text.split("\n")) {
      try {
        const json = JSON.parse(linha) as { url?: string };
        const href = String(json.url || "");
        if (!ehLojaConcorrente(href)) continue;
        const blob = fold(href);
        if (blob.includes(cidadeSlug) || blob.includes(cidadeToken)) {
          hits.push({ href, titulo: "" });
        }
      } catch {
        /* linha inválida */
      }
    }
  }
  return hits;
}

async function buscarConsultaPublica(q: string): Promise<HitBusca[]> {
  const publicos = await Promise.allSettled([
    buscarDuckDuckGo(q),
    buscarBing(q),
  ]);
  return publicos.flatMap((item) => (item.status === "fulfilled" ? item.value : []));
}

async function buscarPlacesConcorrentes(
  cidade: string,
  nicho: string,
  concorrente?: string,
): Promise<LojaConcorrente[]> {
  if (!hasGooglePlacesKey()) return [];
  const plataformas = plataformasDoFiltro(concorrente);
  const tema = `${palavrasDoNicho(nicho)} ${cidade}`.trim();
  const lojas: LojaConcorrente[] = [];
  for (const plataforma of plataformas.slice(0, 4)) {
    const places = await buscarPlacesPaginado({
      textQuery: `${tema} ${plataforma.sites[0]}`,
      apiKey: googlePlacesApiKey(),
      paginas: 1,
      detalhes: true,
    });
    for (const place of places) {
      if (!place.website || !ehLojaConcorrente(place.website)) continue;
      const detectada = plataformaDaUrlConcorrente(place.website);
      if (!detectada) continue;
      lojas.push({
        nome: place.nome,
        url: normalizarUrlLoja(place.website),
        plataforma: detectada,
        telefone: digitosTelefone(place.telefone),
        endereco: place.endereco,
        cidade,
      });
    }
  }
  return lojas;
}

async function tokenMenuDino(): Promise<string> {
  const hit = await fetchTexto(
    "https://menudino.com/api/auth-token",
    { headers: { Accept: "application/json" } },
    8000,
  );
  if (!hit.ok) return "";
  try {
    const json = JSON.parse(hit.text) as { accessToken?: string };
    return String(json.accessToken || "").trim();
  } catch {
    return "";
  }
}

async function buscarMenuDinoCidade(
  cidade: string,
  nicho: string,
): Promise<LojaConcorrente[]> {
  const token = await tokenMenuDino();
  if (!token) return [];
  const uf = (inferirEstado(cidade) || "SP").toLowerCase();
  const cityName = fold(cidade).replace(/[^a-z0-9]+/g, " ").trim();
  const tema = fold(palavrasDoNicho(nicho));
  const buscaNicho =
    tema && !/delivery|comercio|todos|restaurante|comida/.test(tema)
      ? /pizza/.test(tema)
        ? "pizza"
        : tema
      : "";

  const lerPagina = async (page: number, search: string) => {
    const url = new URL("https://menudino-mktplace.consumerapis.com/api/v1/Merchants");
    url.searchParams.set("CityName", cityName);
    url.searchParams.set("StateAbbreviation", uf);
    url.searchParams.set("PageNumber", String(page));
    url.searchParams.set("PageSize", "60");
    if (search) url.searchParams.set("MerchantNameSearhText", search);
    const hit = await fetchTexto(
      url.toString(),
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          Origin: "https://menudino.com",
          Referer: "https://menudino.com/",
        },
      },
      10000,
    );
    if (!hit.ok) return [] as LojaConcorrente[];
    try {
      const json = JSON.parse(hit.text) as {
        merchants?: Array<{ name?: string; url?: string; segmentName?: string }>;
      };
      return (json.merchants || [])
        .filter((item) => item.url && ehLojaConcorrente(item.url))
        .map((item) => ({
          nome: limparNomeLojaConcorrente(String(item.name || "").trim(), cidade) ||
            nomeDoSlug(String(item.url)),
          url: normalizarUrlLoja(String(item.url)),
          plataforma: "MenuDino",
          telefone: "",
          endereco: "",
          cidade,
          segmento: String(item.segmentName || "").trim(),
        }));
    } catch {
      return [] as LojaConcorrente[];
    }
  };

  const nichoHits = buscaNicho ? await lerPagina(1, buscaNicho) : [];
  if (nichoHits.length >= 8) return nichoHits;
  const gerais = await lerPagina(1, "");
  const vistos = new Set(nichoHits.map((item) => item.url.replace(/\/+$/, "").toLowerCase()));
  return [
    ...nichoHits,
    ...gerais.filter((item) => !vistos.has(item.url.replace(/\/+$/, "").toLowerCase())),
  ];
}

async function buscarOlaClickDiretorio(
  cidade: string,
  nicho: string,
): Promise<LojaConcorrente[]> {
  const paginas = await Promise.all([
    fetchTexto("https://ola.click/pt/brasil", {}, 8000),
    fetchTexto(
      `https://ola.click/pt/brasil?search=${encodeURIComponent(cidade)}`,
      {},
      8000,
    ),
  ]);
  const html = paginas.map((item) => item.text).join("\n");
  const urls = [
    ...new Set(
      [...html.matchAll(/https?:\/\/[a-z0-9-]+\.ola\.click\/?/gi)].map((match) =>
        normalizarUrlLoja(match[0]),
      ),
    ),
  ].filter((url) => ehLojaConcorrente(url));
  const tema = fold(palavrasDoNicho(nicho));
  const preferidas = urls.filter((url) => {
    const blob = fold(url);
    if (/pizza/.test(tema)) return /pizza|pizzaria/.test(blob);
    if (/hambur|burger/.test(tema)) return /burger|hamburg/.test(blob);
    return true;
  });
  const escolhidas = (preferidas.length ? preferidas : urls).slice(0, 12);
  return escolhidas.map((url) => ({
    nome: nomeDoSlug(url),
    url,
    plataforma: "OlaClick",
    telefone: "",
    endereco: "",
    cidade: "",
  }));
}

async function lerPaginaLoja(url: string): Promise<string> {
  const direto = await fetchTexto(url, { headers: { "User-Agent": MOBILE_UA } }, 5000);
  if (direto.ok && direto.text && !/attention required|just a moment|cf-browser-verification/i.test(direto.text.slice(0, 800))) {
    return direto.text;
  }
  const jina = await fetchTexto(
    `https://r.jina.ai/${url}`,
    { headers: { Accept: "text/plain", "User-Agent": NAVEGADOR } },
    8000,
  );
  return jina.text || direto.text;
}

async function enriquecerCardapioWeb(url: string, html: string): Promise<{
  nome: string;
  telefone: string;
  endereco: string;
  cidade: string;
}> {
  const companyId = (html.match(/companyId",\{value:(\d+)/) || html.match(/"companyId"\s*:\s*(\d+)/) || [])[1];
  if (!companyId) {
    return { nome: "", telefone: extrairTelefone(html), endereco: "", cidade: "" };
  }
  const hit = await fetchTexto(
    "https://integracao.cardapioweb.com/api/menu/company/profile",
    {
      headers: {
        Accept: "application/json",
        "company-id": companyId,
        Origin: "https://app.cardapioweb.com",
        Referer: url,
      },
    },
    7000,
  );
  if (!hit.ok) {
    return { nome: "", telefone: extrairTelefone(html), endereco: "", cidade: "" };
  }
  try {
    const json = JSON.parse(hit.text) as {
      name?: string;
      phone_number?: string;
      order_whatsapp?: string;
      street?: string;
      address_number?: string;
      neighborhood?: string;
      city?: string;
      state?: string;
    };
    const endereco = [json.street, json.address_number, json.neighborhood, json.city, json.state]
      .filter(Boolean)
      .join(", ");
    return {
      nome: String(json.name || "").trim(),
      telefone: digitosTelefone(String(json.order_whatsapp || json.phone_number || "")),
      endereco,
      cidade: String(json.city || "").trim(),
    };
  } catch {
    return { nome: "", telefone: extrairTelefone(html), endereco: "", cidade: "" };
  }
}

function dadosGoomer(html: string): {
  nome: string;
  telefone: string;
  endereco: string;
  cidade: string;
} {
  const next = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!next?.[1]) {
    return { nome: "", telefone: extrairTelefone(html), endereco: "", cidade: "" };
  }
  try {
    const json = JSON.parse(next[1]) as {
      props?: {
        pageProps?: {
          settings?: {
            name?: string;
            whatsapp_phone_number?: string;
            address?: {
              street?: string;
              number?: string;
              neighborhood?: string;
              city?: string;
              state?: string;
            };
          };
        };
      };
    };
    const settings = json.props?.pageProps?.settings;
    const address = settings?.address;
    const endereco = [
      address?.street,
      address?.number,
      address?.neighborhood,
      address?.city,
      address?.state,
    ]
      .filter(Boolean)
      .join(", ");
    return {
      nome: String(settings?.name || "").trim(),
      telefone: digitosTelefone(String(settings?.whatsapp_phone_number || "")),
      endereco,
      cidade: String(address?.city || "").trim(),
    };
  } catch {
    return { nome: "", telefone: extrairTelefone(html), endereco: "", cidade: "" };
  }
}

async function enriquecerLoja(
  loja: LojaConcorrente,
  cidadeBusca: string,
): Promise<LojaConcorrente | null> {
  const html = await lerPaginaLoja(loja.url);
  const plataforma = plataformaDaUrlConcorrente(loja.url) || loja.plataforma;
  let nome = loja.nome;
  let telefone = loja.telefone;
  let endereco = loja.endereco;
  let cidade = loja.cidade || cidadeBusca;

  if (plataforma === "Goomer") {
    const dados = dadosGoomer(html);
    nome = dados.nome || nome;
    telefone = dados.telefone || telefone;
    endereco = dados.endereco || endereco;
    cidade = dados.cidade || cidade;
  } else if (plataforma === "Cardápio Web") {
    const dados = await enriquecerCardapioWeb(loja.url, html);
    nome = dados.nome || nome;
    telefone = dados.telefone || telefone;
    endereco = dados.endereco || endereco;
    cidade = dados.cidade || cidade;
  } else {
    const ld = extrairJsonLd(html);
    const titulo = (html.match(/<title[^>]*>([^<]+)/i) || [])[1] || "";
    nome =
      limparNomeLojaConcorrente(String(ld?.name || titulo || nome), cidadeBusca) ||
      nome;
    telefone =
      telefone ||
      digitosTelefone(String(ld?.telephone || "")) ||
      extrairTelefone(html);
    const address =
      ld?.address && typeof ld.address === "object"
        ? (ld.address as { streetAddress?: string; addressLocality?: string })
        : null;
    endereco = endereco || String(address?.streetAddress || "");
    cidade = String(address?.addressLocality || cidade);
  }

  if (!telefone) telefone = extrairTelefone(html);
  nome = limparNomeLojaConcorrente(nome, cidadeBusca) || nomeDoSlug(loja.url);
  if (nome.length < 2) return null;

  const veioDoDiretorio = plataforma === "MenuDino" && cidadeBate(loja.cidade, cidadeBusca);
  const paginaCidade = `${nome} ${endereco} ${cidade === cidadeBusca ? "" : cidade} ${html.slice(0, 8000)}`;
  if (html) {
    if (!veioDoDiretorio && !cidadeBate(paginaCidade, cidadeBusca)) return null;
  } else if (!veioDoDiretorio && !cidadeBate(loja.url, cidadeBusca)) {
    return null;
  }

  return {
    nome,
    url: normalizarUrlLoja(loja.url),
    plataforma,
    telefone,
    endereco,
    cidade: cidade || cidadeBusca,
    segmento: loja.segmento,
  };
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
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(concurrency, items.length || 1)) }, () => run()),
  );
  return out;
}

function juntarHits(hits: HitBusca[], cidade: string): LojaConcorrente[] {
  const lojas: LojaConcorrente[] = [];
  const vistos = new Set<string>();
    for (const hit of hits) {
    if (!ehLojaConcorrente(hit.href)) continue;
    if (ehResultadoServicoHunter(hit.titulo, hit.snippet || "", hit.href)) continue;
    const url = normalizarUrlLoja(hit.href);
    const chave = url.replace(/\/+$/, "").toLowerCase();
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const plataforma = plataformaDaUrlConcorrente(url);
    if (!plataforma) continue;
    const nome =
      limparNomeLojaConcorrente(hit.titulo, cidade) || nomeDoSlug(url);
    if (nome.length < 2) continue;
    lojas.push({
      nome,
      url,
      plataforma,
      telefone: extrairTelefone(`${hit.titulo} ${hit.snippet || ""}`),
      endereco: "",
      cidade,
    });
  }
  return lojas;
}

function nichoCombina(loja: LojaConcorrente, nicho: string): boolean {
  const tema = fold(nichoLimpoHunter(nicho));
  if (!tema || /delivery|comercio|todos|restaurante|comida/.test(tema)) return true;
  const blob = fold(`${loja.nome} ${loja.url} ${loja.segmento || ""}`);
  if (/pizza/.test(tema)) return /pizza|pizzaria|forneria|napoli/.test(blob);
  if (/hambur|burger|lanche/.test(tema)) return /hambur|burger|lanche|hot dog/.test(blob);
  if (/acai/.test(tema)) return /acai|sorvet/.test(blob);
  if (/sushi/.test(tema)) return /sushi|japa|temaki/.test(blob);
  if (/pastel/.test(tema)) return /pastel|salgad/.test(blob);
  if (/esfiha/.test(tema)) return /esfiha|arabe|kibe/.test(blob);
  if (/churrasco/.test(tema)) return /frango|churrasco|espet/.test(blob);
  if (/marmita/.test(tema)) return /marmit|executivo/.test(blob);
  if (/doceria/.test(tema)) return /doce|bolo|doceria/.test(blob);
  if (/padaria/.test(tema)) return /padaria|cafe/.test(blob);
  if (/adega/.test(tema)) return /adega|bebida/.test(blob);
  return blob.includes(tema.split(/\s+/)[0] || tema);
}

function ordenarPorNicho(lojas: LojaConcorrente[], nicho: string): LojaConcorrente[] {
  return [...lojas].sort((a, b) => {
    const na = nichoCombina(a, nicho) ? 1 : 0;
    const nb = nichoCombina(b, nicho) ? 1 : 0;
    if (nb !== na) return nb - na;
    const wa = a.telefone.replace(/\D/g, "").length >= 10 ? 1 : 0;
    const wb = b.telefone.replace(/\D/g, "").length >= 10 ? 1 : 0;
    return wb - wa;
  });
}

async function rasparWhatsappRapido(
  loja: LojaConcorrente,
  cidadeBusca: string,
): Promise<LojaConcorrente> {
  if (loja.telefone.replace(/\D/g, "").length >= 10) return loja;
  const hit = await fetchTexto(
    loja.url,
    { headers: { "User-Agent": MOBILE_UA } },
    1800,
  );
  if (!hit.ok || !hit.text) return loja;
  const telefone = loja.telefone || extrairTelefone(hit.text);
  const titulo = (hit.text.match(/<title[^>]*>([^<]+)/i) || [])[1] || "";
  const nome =
    limparNomeLojaConcorrente(titulo || loja.nome, cidadeBusca) || loja.nome;
  return {
    ...loja,
    nome: nome.length >= 2 ? nome : loja.nome,
    telefone,
  };
}

const OVERPASS_ESPELHOS = [
  "https://overpass.openstreetmap.fr/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
] as const;
const OVERPASS_FETCH_MS = 6500;
const OVERPASS_ORCAMENTO_MS = 8500;

const PLATAFORMA_OSM_SEM_SITE = "OpenStreetMap / Google Maps (Sem Site Próprio)";

type OsmElemento = {
  type?: string;
  id?: number;
  tags?: Record<string, string>;
};

function escaparOverpass(valor: string): string {
  return String(valor || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function todosOsNichosHunter(nicho: string): boolean {
  const n = fold(nicho);
  return !n || /todos os nichos|cidade completa|todos/.test(n);
}

function classificarNichoOsm(
  nome: string,
  cuisine: string,
  amenity: string,
  shop: string,
): string {
  const blob = fold(`${nome} ${cuisine} ${amenity} ${shop}`);
  if (/pizza/.test(blob)) return "Pizzaria";
  if (/burger|hambur/.test(blob)) return "Hamburgueria";
  if (/sushi|japanese|japones|temaki/.test(blob)) return "Japonesa & Sushi";
  if (/acai|ice_cream|sorvet/.test(blob)) return "Açaí & Sorveteria";
  if (/pastel|salgad/.test(blob)) return "Pastelaria & Salgados";
  if (/esfiha|arab|kibe/.test(blob)) return "Esfiharia & Árabe";
  if (/marmit|executivo/.test(blob)) return "Marmitex & Executivos";
  if (/beverages|adega|bebida|distribuidora/.test(blob) || shop === "beverages") {
    return "Bebidas & Adega";
  }
  if (/frango|churrasco|espet|barbecue|steak/.test(blob)) return "Frango Assado & Churrasco";
  if (/doce|bolo|confectionery|pastry|doceria/.test(blob) || shop === "confectionery" || shop === "pastry") {
    return "Doces & Bolos";
  }
  if (/bakery|padaria|cafe|coffee/.test(blob) || amenity === "cafe" || amenity === "bakery" || shop === "bakery" || shop === "coffee") {
    return "Padaria & Café";
  }
  if (/lanche|hot.?dog|sandwich|fast_food/.test(blob) || amenity === "fast_food") {
    return "Lanches & Hot Dog";
  }
  return "Lanches & Hot Dog";
}

function nichoOsmCombina(nichoLoja: string, nichoPedido: string): boolean {
  if (todosOsNichosHunter(nichoPedido)) return true;
  return fold(nichoLoja) === fold(nichoPedido) || nichoCombina(
    {
      nome: nichoLoja,
      url: "",
      plataforma: "",
      telefone: "",
      endereco: "",
      cidade: "",
      segmento: nichoLoja,
    },
    nichoPedido,
  );
}

function telefoneOsm(tags: Record<string, string>): string {
  return digitosTelefone(
    tags["contact:whatsapp"] ||
      tags.whatsapp ||
      tags["contact:phone"] ||
      tags.phone ||
      tags["contact:mobile"] ||
      "",
  );
}

function siteOsm(tags: Record<string, string>): string {
  const bruto = String(tags.website || tags["contact:website"] || tags.url || "").trim();
  if (!bruto) return "";
  try {
    const url = new URL(bruto.startsWith("http") ? bruto : `https://${bruto}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function enderecoOsm(tags: Record<string, string>): string {
  return [tags["addr:street"], tags["addr:housenumber"], tags["addr:suburb"]]
    .filter(Boolean)
    .join(", ");
}

function consultaOverpassCidade(
  cidade: string,
  uf: string,
  timeoutSec = 6,
  limite = 500,
): string {
  const nome = escaparOverpass(cidade);
  const ufLimpa = String(uf || "").trim().toUpperCase();
  const areaUf = ufLimpa
    ? `area["ISO3166-2"="BR-${escaparOverpass(ufLimpa)}"]->.uf; area["name"~"^${nome}$",i]["admin_level"~"^(7|8)$"](area.uf)->.cidade;`
    : `area["ISO3166-1"="BR"]->.br; area["name"~"^${nome}$",i]["admin_level"~"^(7|8)$"](area.br)->.cidade;`;
  return `[out:json][timeout:${timeoutSec}];
${areaUf}
(
  node["amenity"~"^(restaurant|fast_food|cafe|bakery|bar|pub|ice_cream|food_court)$"]["name"](area.cidade);
  way["amenity"~"^(restaurant|fast_food|cafe|bakery|bar|pub|ice_cream|food_court)$"]["name"](area.cidade);
  node["shop"~"^(bakery|confectionery|beverages|pastry|coffee)$"]["name"](area.cidade);
  way["shop"~"^(bakery|confectionery|beverages|pastry|coffee)$"]["name"](area.cidade);
);
out center ${limite};`;
}

function consultaOverpassBbox(
  bbox: { latMin: number; lonMin: number; latMax: number; lonMax: number },
  timeoutSec = 25,
  limite = 2500,
): string {
  const area = `${bbox.latMin},${bbox.lonMin},${bbox.latMax},${bbox.lonMax}`;
  return `[out:json][timeout:${timeoutSec}];
(
  node["amenity"~"^(restaurant|fast_food|cafe|bakery|bar|pub|ice_cream|food_court)$"]["name"](${area});
  way["amenity"~"^(restaurant|fast_food|cafe|bakery|bar|pub|ice_cream|food_court)$"]["name"](${area});
  node["shop"~"^(bakery|confectionery|beverages|pastry|coffee)$"]["name"](${area});
  way["shop"~"^(bakery|confectionery|beverages|pastry|coffee)$"]["name"](${area});
);
out center ${limite};`;
}

function lojasDeElementosOsm(
  elementos: OsmElemento[],
  cidadePadrao: string,
  nicho: string,
): LojaConcorrente[] {
  const lojas: LojaConcorrente[] = [];
  const vistos = new Set<string>();
  for (const elemento of elementos) {
    const tags = elemento.tags || {};
    const nome = String(tags.name || "").trim();
    if (nome.length < 2) continue;
    const cuisine = String(tags.cuisine || "");
    const amenity = String(tags.amenity || "");
    const shop = String(tags.shop || "");
    const site = siteOsm(tags);
    if (ehResultadoServicoHunter(nome, `${cuisine} ${amenity} ${shop}`, site)) continue;
    const nichoLoja = classificarNichoOsm(nome, cuisine, amenity, shop);
    if (!nichoOsmCombina(nichoLoja, nicho)) continue;
    const osmUrl =
      elemento.type && elemento.id
        ? `https://www.openstreetmap.org/${elemento.type}/${elemento.id}`
        : "";
    const plataformaDetectada = site ? plataformaDaUrlConcorrente(site) : null;
    const url = site || osmUrl;
    if (!url) continue;
    const chave = `${fold(nome)}|${url.replace(/\/+$/, "").toLowerCase()}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const semSite = !site;
    const cidade =
      String(tags["addr:city"] || tags["addr:municipality"] || cidadePadrao).trim() ||
      cidadePadrao;
    lojas.push({
      nome,
      url,
      plataforma: plataformaDetectada || (semSite ? PLATAFORMA_OSM_SEM_SITE : "Site próprio"),
      telefone: telefoneOsm(tags),
      endereco: enderecoOsm(tags),
      cidade,
      segmento: nichoLoja,
      nicho: nichoLoja,
      semSite,
    });
  }
  return lojas;
}

async function consultarEspelhoOverpass(
  espelho: string,
  query: string,
  timeoutMs: number,
): Promise<OsmElemento[]> {
  const res = await fetch(espelho, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      "User-Agent": "MYN-Hunter/1.0",
      Accept: "application/json",
    },
    body: `data=${encodeURIComponent(query)}`,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`O OpenStreetMap respondeu HTTP ${res.status}.`);
  }
  if (!text.trim().startsWith("{")) {
    throw new Error("O espelho do OpenStreetMap devolveu uma resposta inválida.");
  }
  const json = JSON.parse(text) as { elements?: OsmElemento[] };
  return Array.isArray(json.elements) ? json.elements : [];
}

async function consultarOverpass(
  query: string,
  opts?: { fetchMs?: number; orcamentoMs?: number; fallbackCompleto?: boolean },
): Promise<OsmElemento[]> {
  const fetchMs = opts?.fetchMs || OVERPASS_FETCH_MS;
  const orcamentoMs = opts?.orcamentoMs || OVERPASS_ORCAMENTO_MS;
  let ultimoErro = "O OpenStreetMap não respondeu a tempo.";
  const inicio = Date.now();
  for (let i = 0; i < OVERPASS_ESPELHOS.length; i += 1) {
    const restante = orcamentoMs - (Date.now() - inicio);
    if (i > 0 && restante <= 3000) break;
    const timeoutMs = Math.min(fetchMs, Math.max(1200, restante));
    const tentativaInicio = Date.now();
    try {
      return await consultarEspelhoOverpass(OVERPASS_ESPELHOS[i], query, timeoutMs);
    } catch (err) {
      ultimoErro =
        err instanceof Error
          ? err.message
          : "A consulta ao OpenStreetMap falhou neste espelho.";
      const falhouRapido = Date.now() - tentativaInicio < 2000;
      const aindaCabe = orcamentoMs - (Date.now() - inicio) > 3000;
      if (opts?.fallbackCompleto) {
        if (!aindaCabe) break;
        continue;
      }
      if (!falhouRapido || !aindaCabe) break;
    }
  }
  throw new Error(ultimoErro);
}

export async function buscarLojasOpenStreetMap(
  cidade: string,
  uf: string,
  nicho: string,
  opts?: { longo?: boolean; limite?: number },
): Promise<LojaConcorrente[]> {
  const elementos = await consultarOverpass(
    consultaOverpassCidade(cidade, uf, opts?.longo ? 25 : 6, opts?.limite || 500),
    opts?.longo ? { fetchMs: 25000, orcamentoMs: 75000, fallbackCompleto: true } : undefined,
  );
  return lojasDeElementosOsm(elementos, cidade, nicho);
}

export async function buscarLojasOpenStreetMapBbox(
  bbox: { latMin: number; lonMin: number; latMax: number; lonMax: number },
  cidadePadrao: string,
  nicho = "Todos os Nichos",
  opts?: { longo?: boolean; limite?: number },
): Promise<LojaConcorrente[]> {
  const elementos = await consultarOverpass(
    consultaOverpassBbox(bbox, opts?.longo ? 25 : 6, opts?.limite || 2500),
    opts?.longo ? { fetchMs: 25000, orcamentoMs: 75000, fallbackCompleto: true } : undefined,
  );
  return lojasDeElementosOsm(elementos, cidadePadrao, nicho);
}

export async function buscarLojasConcorrentesDetalhe(opts: {
  cidade: string;
  nicho: string;
  uf?: string;
  concorrente?: string;
  rodada?: number;
}): Promise<HunterBuscaDetalhe> {
  const cidade = String(opts.cidade || "").trim();
  const nicho = String(opts.nicho || "").trim() || "Todos os Nichos";
  const uf = String(opts.uf || inferirEstado(cidade) || "").trim().toUpperCase();
  const metaVazia: HunterBuscaMeta = {
    serperAtiva: false,
    fonteUsada: "overpass",
    totalBruto: 0,
    erroExterno: null,
  };
  if (cidade.length < 2) {
    return { lojas: [], meta: metaVazia };
  }
  if (ehNichoServicoHunter(nicho)) {
    return {
      lojas: [],
      meta: {
        ...metaVazia,
        erroExterno:
          "O Modo Hunter busca apenas delivery e venda de comida e bebidas.",
      },
    };
  }
  try {
    const filtro = String(opts.concorrente || "").trim();
    const plataformas = plataformasDoFiltro(filtro);
    const descobertas = await buscarLojasOpenStreetMap(cidade, uf, nicho);
    const filtradas = descobertas.filter((loja) => {
      if (!filtro) return true;
      const ids = new Set(plataformas.map((item) => item.nome));
      return ids.has(loja.plataforma);
    });
    const lojas = ordenarPorNicho(filtradas, nicho);
    return {
      lojas,
      meta: {
        serperAtiva: false,
        fonteUsada: "overpass",
        totalBruto: descobertas.length,
        erroExterno: lojas.length
          ? null
          : "Nenhum estabelecimento de comida ou bebida encontrado no OpenStreetMap para esta cidade.",
      },
    };
  } catch (err) {
    return {
      lojas: [],
      meta: {
        ...metaVazia,
        erroExterno:
          err instanceof Error
            ? err.message
            : "A busca no OpenStreetMap falhou nesta cidade.",
      },
    };
  }
}

export async function buscarLojasConcorrentes(opts: {
  cidade: string;
  nicho: string;
  concorrente?: string;
  rodada?: number;
}): Promise<LojaConcorrente[]> {
  const detalhe = await buscarLojasConcorrentesDetalhe(opts);
  return detalhe.lojas;
}

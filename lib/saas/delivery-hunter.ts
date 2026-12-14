/**
 * Busca pública de lojas no iFood, 99Food e cardápios digitais.
 * Sem chave de API: DuckDuckGo HTML e, se vier vazio, Bing.
 */

const NAVEGADOR =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const CATEGORIAS = new Set([
  "hamburguer",
  "hamburger",
  "hamburgues",
  "pizza",
  "pizzas",
  "pizzaria",
  "acai",
  "japonesa",
  "japones",
  "sushi",
  "sorvete",
  "sorvetes",
  "sorveteria",
  "marmita",
  "marmitas",
  "lanches",
  "lanche",
  "restaurante",
  "restaurantes",
  "bebidas",
  "doces",
  "salgados",
  "padaria",
  "mercado",
  "farmacia",
  "comida",
  "delivery",
  "comida-japonesa",
  "comida-brasileira",
]);

export type LojaDelivery = {
  nome: string;
  url: string;
  plataforma: string;
  cidade: string;
  nicho: string;
};

function fold(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function palavrasDoNicho(nicho: string): string {
  const n = fold(nicho);
  if (/acai/.test(n)) return "açaí";
  if (/hambur|burger/.test(n)) return "hamburguer";
  if (/pizza/.test(n)) return "pizzaria";
  if (/sushi|japones/.test(n)) return "sushi";
  if (/marmit/.test(n)) return "marmita";
  if (/barbear|barber/.test(n)) return "barbearia";
  if (/salao|beleza|estetica/.test(n)) return "salão";
  if (/bebida|adega|cervej/.test(n)) return "adega";
  if (/sorvet|gelato|cafeter|cafe/.test(n)) return "sorveteria";
  return nicho.trim();
}

/** Segunda tentativa quando a cidade não devolve o nicho exato. */
export function nichoAmpliado(nicho: string): string | null {
  const n = fold(nicho);
  if (/acai/.test(n)) return "Sorveteria";
  if (/hambur|burger/.test(n)) return "Lanche";
  if (/pizza/.test(n)) return "Pizza";
  if (/sushi|japones/.test(n)) return "Comida japonesa";
  if (/marmit/.test(n)) return "Restaurante";
  if (/sorvet|gelato/.test(n)) return "Delivery";
  if (n === "delivery") return null;
  return "Delivery";
}

function consultas(cidade: string, palavras: string): string[] {
  return [
    `site:ifood.com.br/delivery "${cidade}" ${palavras}`,
    `site:99food.com "${cidade}" ${palavras}`,
    `(site:anota.ai OR site:goomer.app OR site:cardapioweb.com OR site:menudino.com) "${cidade}" ${palavras}`,
  ];
}

function entidade(ponto: number): string {
  if (!Number.isFinite(ponto) || ponto < 32 || ponto > 0x10ffff) return "";
  try {
    return String.fromCodePoint(ponto);
  } catch {
    return "";
  }
}

function textoHtml(bruto: string): string {
  return bruto
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, codigo: string) => entidade(Number(codigo)))
    .replace(/&#x([0-9a-f]+);/gi, (_, codigo: string) => entidade(Number.parseInt(codigo, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

function decodificarLink(href: string): string {
  let raw = href.replace(/&amp;/g, "&").trim();
  if (!raw || raw.startsWith("#") || raw.startsWith("javascript:")) return "";
  if (raw.startsWith("//")) raw = `https:${raw}`;
  try {
    const url = new URL(raw, "https://html.duckduckgo.com");
    const uddg = url.searchParams.get("uddg");
    if (uddg) {
      try {
        return decodeURIComponent(uddg);
      } catch {
        return uddg;
      }
    }
    if (url.hostname.includes("bing.com") && url.pathname.includes("/ck/")) {
      const token = (url.searchParams.get("u") || "").replace(/^a1/, "").replace(/-/g, "+").replace(/_/g, "/");
      const padded = token + "=".repeat((4 - (token.length % 4)) % 4);
      const decoded = Buffer.from(padded, "base64").toString("utf8");
      if (decoded.startsWith("http")) return decoded;
      return "";
    }
    if (url.hostname.includes("duckduckgo.com")) return "";
    return url.toString();
  } catch {
    return "";
  }
}

function ancoras(html: string, modo: "ddg" | "bing"): Array<{ href: string; titulo: string }> {
  const encontrados: Array<{ href: string; titulo: string }> = [];
  const re =
    modo === "ddg"
      ? /<a\b(?=[^>]*\bclass="[^"]*\bresult__a\b)[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
      : /<li[^>]*\bb_algo\b[^>]*>[\s\S]*?<h2[^>]*>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const href = decodificarLink(match[1] || "");
    const titulo = textoHtml(match[2] || "");
    if (href) encontrados.push({ href, titulo });
  }
  return encontrados;
}

async function paginaBusca(url: string, init: RequestInit = {}): Promise<string> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "User-Agent": NAVEGADOR,
      "Accept-Language": "pt-BR,pt;q=0.9",
      Accept: "text/html,application/xhtml+xml",
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(2800),
    redirect: "follow",
  });
  if (!res.ok || res.status === 202) return "";
  const html = await res.text();
  if (/anomaly|captcha|bot challenge/i.test(html.slice(0, 800))) return "";
  return html;
}

async function buscarDuckDuckGo(q: string): Promise<Array<{ href: string; titulo: string }>> {
  const body = new URLSearchParams({ q });
  let html = await paginaBusca("https://html.duckduckgo.com/html/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!html) {
    html = await paginaBusca(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`);
  }
  return html ? ancoras(html, "ddg") : [];
}

async function buscarBing(q: string): Promise<Array<{ href: string; titulo: string }>> {
  const url = new URL("https://www.bing.com/search");
  url.searchParams.set("q", q);
  url.searchParams.set("setlang", "pt-BR");
  const html = await paginaBusca(url.toString(), { method: "GET" });
  return html ? ancoras(html, "bing") : [];
}

function partes(url: string): { host: string; path: string[] } | null {
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname.replace(/^www\./, "").toLowerCase(),
      path: parsed.pathname.split("/").filter(Boolean).map((parte) => decodeURIComponent(parte)),
    };
  } catch {
    return null;
  }
}

function ehCategoria(slug: string): boolean {
  return CATEGORIAS.has(fold(slug).replace(/[^a-z0-9]+/g, ""));
}

export function plataformaDaUrlDelivery(url: string): string | null {
  const info = partes(url);
  if (!info) return null;
  const { host, path } = info;
  if (host === "ifood.com.br" || host.endsWith(".ifood.com.br")) {
    if (path[0] !== "delivery" || path.length < 3) return null;
    const ultimo = path[path.length - 1];
    if (/^[0-9a-f]{8}-[0-9a-f-]{20,}$/i.test(ultimo)) return "iFood (Taxa ~27%)";
    if (path.length === 3 && (ehCategoria(path[2]) || /^[a-z]+-[a-z]{2}$/i.test(path[2]))) {
      return null;
    }
    if (path.length >= 3 && !ehCategoria(path[2])) return "iFood (Taxa ~27%)";
    return null;
  }
  if (host.includes("99food.com") || host.includes("99app.com")) {
    const temLoja = path.some((parte) => {
      if (/^(pt-br|pt|br|en|es|food|home|search|login|blog|store|menu|app)$/i.test(parte)) {
        return false;
      }
      if (ehCategoria(parte) || /^[a-z]+-[a-z]{2}$/i.test(parte)) return false;
      return parte.length >= 5;
    });
    if (!temLoja) return null;
    return "99Food (Taxa ~27%)";
  }
  const raizes = [
    { host: "anota.ai", nome: "Anota AI" },
    { host: "goomer.app", nome: "Goomer" },
    { host: "cardapioweb.com", nome: "Cardápio Web" },
    { host: "menudino.com", nome: "MenuDino" },
  ];
  const raiz = raizes.find((item) => host === item.host || host.endsWith(`.${item.host}`));
  if (!raiz) return null;
  if (host === raiz.host) {
    const slug = path.find((parte) => !/^(menu|cardapio|home|index|app)$/i.test(parte));
    if (!slug || ehCategoria(slug)) return null;
    return raiz.nome;
  }
  const sub = host.slice(0, -(raiz.host.length + 1));
  if (!sub || /^(www|app|api|blog|ajuda|help|admin|cdn)$/i.test(sub)) return null;
  return raiz.nome;
}

export function limparNomeLoja(titulo: string, cidade: string): string {
  let nome = textoHtml(titulo)
    .replace(/^(?:ifood|99\s*food)\s*[-|–—:]\s*/i, "");
  const cortes = [
    /\s*[-|–—]\s*delivery em\b.*$/i,
    /\s*[-|–—]\s*ifood\b.*$/i,
    /\s*[-|–—]\s*99\s*food\b.*$/i,
    /\s*\|\s*pe[cç]a online\b.*$/i,
    /\s*[-|–—]\s*card[aá]pio digital\b.*$/i,
    /\s*[-|–—|]\s*(anota\.?ai|goomer|card[aá]pio web|menudino)\b.*$/i,
    /\s*[-|–—]\s*pedido(?:s)? online\b.*$/i,
    /\s+[-–—]\s+(?:pizzas?|hamb[uú]rguers?|lanches|a[cç]a[ií]|sushi|marmitas?|sorvetes?)\s*$/i,
  ];
  for (const corte of cortes) nome = nome.replace(corte, "");
  const cidadeRx = cidade.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  nome = nome.replace(new RegExp(`\\s*\\|\\s*${cidadeRx}\\s*$`, "i"), "");
  nome = nome.replace(new RegExp(`\\s+[-–—]\\s+${cidadeRx}\\s*$`, "i"), "");
  nome = nome.replace(/^(?:pizzaria|hamburgueria|lanchonete)\s+-\s+/i, "");
  const cidadeFold = fold(cidade);
  nome = nome.replace(new RegExp(`\\s+em\\s+${cidade.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"), "");
  if (cidadeFold && fold(nome) === cidadeFold) return "";
  return nome.replace(/\s+/g, " ").trim().slice(0, 120);
}

function nomeDoSlug(url: string): string {
  const info = partes(url);
  if (!info) return "";
  const ignorar = /^(delivery|food|menu|cardapio|home|index|pt-br|pt|br|store)$/i;
  const slug = [...info.path]
    .reverse()
    .find((parte) => !ignorar.test(parte) && !/^[0-9a-f-]{16,}$/i.test(parte) && !ehCategoria(parte));
  if (!slug) return "";
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\p{L}/gu, (letra) => letra.toUpperCase())
    .slice(0, 120);
}

function qualificarHit(
  hit: { href: string; titulo: string },
  cidade: string,
  nicho: string,
): LojaDelivery | null {
  const plataforma = plataformaDaUrlDelivery(hit.href.split("#")[0]);
  if (!plataforma) return null;
  const limpa = limparNomeLoja(hit.titulo, cidade);
  const nome = limpa.length >= 2 ? limpa : nomeDoSlug(hit.href);
  if (nome.length < 2) return null;
  let url = hit.href.split("#")[0];
  try {
    const parsed = new URL(url);
    parsed.search = "";
    url = parsed.toString();
  } catch {
    return null;
  }
  return { nome, url, plataforma, cidade, nicho };
}

export async function buscarLojasAppsDelivery(
  cidade: string,
  nicho: string,
): Promise<LojaDelivery[]> {
  const local = cidade.trim().slice(0, 80);
  const tema = nicho.trim().slice(0, 80);
  if (local.length < 2 || tema.length < 2) return [];
  const palavras = palavrasDoNicho(tema);
  const termos = consultas(local, palavras);
  const montar = (hits: Array<{ href: string; titulo: string }>) => {
    const lojas: LojaDelivery[] = [];
    const vistos = new Set<string>();
    for (const hit of hits) {
      const loja = qualificarHit(hit, local, tema);
      if (!loja) continue;
      const chave = loja.url.replace(/\/+$/, "").toLowerCase();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      lojas.push(loja);
      if (lojas.length >= 15) break;
    }
    return lojas;
  };
  const ddg = await Promise.allSettled(termos.map((q) => buscarDuckDuckGo(q)));
  const hitsDdg: Array<{ href: string; titulo: string }> = [];
  for (const item of ddg) {
    if (item.status === "fulfilled") hitsDdg.push(...item.value);
  }
  const doDdg = montar(hitsDdg);
  if (doDdg.length > 0) return doDdg;
  const bing = await Promise.allSettled(termos.map((q) => buscarBing(q)));
  const hitsBing: Array<{ href: string; titulo: string }> = [];
  for (const item of bing) {
    if (item.status === "fulfilled") hitsBing.push(...item.value);
  }
  return montar(hitsBing);
}

/**
 * Busca pública de lojas no iFood, 99Food e cardápios digitais.
 * Sem chave de API: DuckDuckGo HTML e, se vier vazio, Bing.
 */

import { normalizarUrlConcorrente } from "@/lib/saas/hunter-concorrencia";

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

const UF_CIDADE: Record<string, string> = {
  bauru: "sp",
  "sao paulo": "sp",
  campinas: "sp",
  "ribeirao preto": "sp",
  santos: "sp",
  sorocaba: "sp",
  "sao jose dos campos": "sp",
  guarulhos: "sp",
  "rio de janeiro": "rj",
  niteroi: "rj",
  curitiba: "pr",
  londrina: "pr",
  "belo horizonte": "mg",
  uberlandia: "mg",
  salvador: "ba",
  recife: "pe",
  fortaleza: "ce",
  brasilia: "df",
  goiania: "go",
  "porto alegre": "rs",
  manaus: "am",
  belem: "pa",
  florianopolis: "sc",
  joinville: "sc",
  vitoria: "es",
  natal: "rn",
};

/** Slug de cidade no iFood. "Bauru" vira `bauru-sp`. */
export function slugCidadeDelivery(cidade: string): string {
  const chave = fold(cidade);
  const base = chave.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const uf = UF_CIDADE[chave];
  return uf ? `${base}-${uf}` : base;
}

function consultas(cidade: string, palavras: string, plataforma: string, flexivel: boolean): string[] {
  const slug = slugCidadeDelivery(cidade);
  const ifood = flexivel
    ? [`site:ifood.com.br/delivery ${cidade} ${palavras}`, `site:ifood.com.br/delivery/${slug} ${palavras}`]
    : [`site:ifood.com.br/delivery "${cidade}" ${palavras}`];
  const food99 = flexivel
    ? [`site:99food.com ${cidade} ${palavras}`]
    : [`site:99food.com "${cidade}" ${palavras}`];
  const menus = flexivel
    ? [`(site:anota.ai OR site:goomer.app OR site:cardapioweb.com OR site:menudino.com) ${cidade} ${palavras}`]
    : [`(site:anota.ai OR site:goomer.app OR site:cardapioweb.com OR site:menudino.com) "${cidade}" ${palavras}`];
  const local = flexivel ? `${cidade} ${palavras}` : `"${cidade}" ${palavras}`;
  if (plataforma === "ifood") return ifood;
  if (plataforma === "99food") return food99;
  if (plataforma === "anota") {
    return [`(site:pedido.anota.ai OR site:anota.ai) ${local}`];
  }
  if (plataforma === "goomer") return [`site:goomer.app ${local}`];
  if (plataforma === "cardapioweb") return [`site:cardapioweb.com ${local}`];
  if (plataforma === "menudino") return [`site:menudino.com ${local}`];
  if (plataforma === "olaclick") {
    return [`(site:olaclick.app OR site:olaclick.com) ${local}`];
  }
  if (plataforma === "menudino_olaclick") {
    return [`(site:menudino.com OR site:olaclick.app OR site:olaclick.com) ${local}`];
  }
  return [...ifood, ...food99, ...menus];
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

function decodificarUmaVez(valor: string): string {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

function decodificarLink(href: string): string {
  let raw = href.replace(/&amp;/g, "&").trim();
  if (!raw || raw.startsWith("#") || raw.startsWith("javascript:")) return "";
  if (raw.startsWith("//")) raw = `https:${raw}`;
  const ru = raw.match(/(?:^|[?&/])RU=([^/&]+)/i);
  if (ru?.[1]) return decodificarUmaVez(ru[1]);
  try {
    const url = new URL(raw, "https://lite.duckduckgo.com");
    const uddg = url.searchParams.get("uddg");
    if (uddg) return decodificarUmaVez(uddg);
    if (url.hostname.includes("bing.com") && url.pathname.includes("/ck/")) {
      const token = (url.searchParams.get("u") || "").replace(/^a1/, "").replace(/-/g, "+").replace(/_/g, "/");
      const padded = token + "=".repeat((4 - (token.length % 4)) % 4);
      const decoded = Buffer.from(padded, "base64").toString("utf8");
      if (decoded.startsWith("http")) return decoded;
      return "";
    }
    if (
      url.hostname.includes("duckduckgo.com") ||
      url.hostname.includes("bing.com") ||
      url.hostname.includes("yahoo.com") ||
      url.hostname.includes("yahoo.net")
    ) {
      return "";
    }
    return url.toString();
  } catch {
    return "";
  }
}

function extrairAncoras(
  html: string,
  re: RegExp,
): Array<{ href: string; titulo: string }> {
  const encontrados: Array<{ href: string; titulo: string }> = [];
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const href = decodificarLink(match[1] || "");
    if (!href) continue;
    if (!/ifood\.com|99food\.com|99app\.com|anota\.ai|goomer\.app|cardapioweb\.com|menudino\.com|instagram\.com/i.test(href)) {
      continue;
    }
    encontrados.push({ href, titulo: textoHtml(match[2] || "") });
  }
  return encontrados;
}

function ancoras(html: string): Array<{ href: string; titulo: string }> {
  return [
    ...extrairAncoras(html, /<h2[^>]*>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi),
    ...extrairAncoras(
      html,
      /<a\b(?=[^>]*\b(?:result-link|result__a)\b)[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,
    ),
    ...extrairAncoras(html, /<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi),
  ];
}

function sinalBusca(externo?: AbortSignal): AbortSignal {
  const prazo = AbortSignal.timeout(2800);
  if (!externo) return prazo;
  if (typeof AbortSignal.any === "function") return AbortSignal.any([prazo, externo]);
  return externo.aborted ? externo : prazo;
}

async function paginaBusca(
  url: string,
  init: RequestInit = {},
  externo?: AbortSignal,
): Promise<string> {
  if (externo?.aborted) return "";
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        "User-Agent": NAVEGADOR,
        "Accept-Language": "pt-BR,pt;q=0.9",
        Accept: "text/html,application/xhtml+xml",
        ...(init.headers || {}),
      },
      signal: sinalBusca(externo),
      redirect: "follow",
    });
    if (!res.ok || res.status === 202) return "";
    const html = await res.text();
    if (/anomaly|captcha|bot challenge/i.test(html.slice(0, 800))) return "";
    return html;
  } catch {
    return "";
  }
}

async function buscarDuckDuckGoLite(
  q: string,
  sinal?: AbortSignal,
  inicio = 1,
): Promise<Array<{ href: string; titulo: string }>> {
  const salto = String(Math.max(0, inicio - 1));
  const body = new URLSearchParams({ q, s: salto });
  let html = await paginaBusca(
    "https://lite.duckduckgo.com/lite/",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
    sinal,
  );
  if (!html) {
    html = await paginaBusca(
      `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(q)}&s=${salto}`,
      { method: "GET" },
      sinal,
    );
  }
  return html ? ancoras(html) : [];
}

async function buscarBing(
  q: string,
  sinal?: AbortSignal,
  inicio = 1,
): Promise<Array<{ href: string; titulo: string }>> {
  const url = new URL("https://www.bing.com/search");
  url.searchParams.set("q", q);
  url.searchParams.set("setlang", "pt-BR");
  url.searchParams.set("first", String(Math.max(1, inicio)));
  url.searchParams.set("count", "10");
  const html = await paginaBusca(url.toString(), { method: "GET" }, sinal);
  return html ? ancoras(html) : [];
}

async function buscarYahoo(
  q: string,
  sinal?: AbortSignal,
  inicio = 1,
): Promise<Array<{ href: string; titulo: string }>> {
  const html = await paginaBusca(
    `https://br.search.yahoo.com/search?p=${encodeURIComponent(q)}&b=${Math.max(1, inicio)}`,
    { method: "GET" },
    sinal,
  );
  return html ? ancoras(html) : [];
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
    { host: "olaclick.app", nome: "OlaClick" },
    { host: "olaclick.com", nome: "OlaClick" },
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
    /\s*[|•·]\s*instagram\b.*$/i,
    /\s*\(@[^)]+\)\s*$/,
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

function perfilInstagram(url: string): string | null {
  const info = partes(url.split("?")[0]);
  if (!info || info.host !== "instagram.com") return null;
  const slug = info.path[0] || "";
  if (!slug || info.path.length > 1) return null;
  if (/^(p|reel|reels|stories|explore|accounts|about|legal|directory|developer|tv)$/i.test(slug)) {
    return null;
  }
  if (slug.length < 2) return null;
  return slug;
}

function qualificarHit(
  hit: { href: string; titulo: string },
  cidade: string,
  nicho: string,
): LojaDelivery | null {
  const bruto = hit.href.split("#")[0];
  const instagram = perfilInstagram(bruto);
  const plataforma = instagram ? "Instagram" : plataformaDaUrlDelivery(bruto);
  if (!plataforma) return null;
  const limpa = limparNomeLoja(hit.titulo, cidade);
  const tituloRuim = /https?:|www\.|›|ifood\.com|99food\.com/i.test(limpa);
  const nome = !tituloRuim && limpa.length >= 2
    ? limpa
    : instagram
      ? instagram.replace(/[._]+/g, " ")
      : nomeDoSlug(hit.href);
  if (nome.length < 2) return null;
  const url = normalizarUrlConcorrente(
    instagram ? `https://www.instagram.com/${instagram}` : bruto,
    nome,
    cidade,
    plataforma,
  );
  return { nome, url, plataforma, cidade, nicho };
}

function juntarLojas(listas: LojaDelivery[][]): LojaDelivery[] {
  const lojas: LojaDelivery[] = [];
  const vistos = new Set<string>();
  for (const lista of listas) {
    for (const loja of lista) {
      const chave = loja.url.replace(/\/+$/, "").toLowerCase();
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      lojas.push(loja);
      if (lojas.length >= 400) return lojas;
    }
  }
  return lojas;
}

const VARIACOES_COMIDA = [
  "lanche",
  "esfiha",
  "pastel",
  "espetinho",
  "churrasco",
  "marmitex",
  "poke",
  "temaki",
  "doceria",
  "confeitaria",
  "padaria",
  "sorveteria",
  "adega",
  "conveniencia",
  "petiscos",
];

const VARIACOES_SERVICO = [
  "salao de beleza",
  "barbearia",
  "manicure",
  "sobrancelha",
  "estetica",
  "clinica",
  "pet shop",
  "banho e tosa",
  "oficina",
  "auto eletrica",
];

function variacoesDaRodada(nicho: string, rodada: number): string[] {
  const n = fold(nicho);
  const servico = /salao|barbear|manicure|sobrancelha|estetica|clinica|pet|oficina|auto|beleza|tosa/.test(n);
  const amplo = !n || /delivery|comercio|todos|restaurante|loja|servico|comida/.test(n);
  const base = amplo ? [...VARIACOES_COMIDA, ...VARIACOES_SERVICO] : servico ? VARIACOES_SERVICO : VARIACOES_COMIDA;
  const tamanho = 6;
  const inicio = (Math.max(0, rodada) * tamanho) % base.length;
  return Array.from({ length: tamanho }, (_, i) => base[(inicio + i) % base.length]);
}

/** Clique 1: first 1 e 11. Clique 2: 21 e 31. Clique 3: 41 e 51. */
export function offsetsDaRodada(rodada: number): number[] {
  const base = Math.max(0, Math.round(rodada) || 0) * 20;
  return [base + 1, base + 11];
}

async function motoresEmParalelo(
  q: string,
  cidade: string,
  nicho: string,
  inicio = 1,
): Promise<LojaDelivery[]> {
  const ctrl = new AbortController();
  const correr = async (
    buscar: (
      consulta: string,
      sinal: AbortSignal,
      salto: number,
    ) => Promise<Array<{ href: string; titulo: string }>>,
  ) => {
    const hits = await buscar(q, ctrl.signal, inicio);
    const lojas: LojaDelivery[] = [];
    for (const hit of hits) {
      const loja = qualificarHit(hit, cidade, nicho);
      if (loja) lojas.push(loja);
    }
    if (lojas.length === 0) throw new Error("vazio");
    ctrl.abort();
    return lojas;
  };
  try {
    return await Promise.any([
      correr(buscarDuckDuckGoLite),
      correr(buscarBing),
      correr(buscarYahoo),
    ]);
  } catch {
    return [];
  }
}

async function buscarRodada(
  cidade: string,
  palavras: string,
  plataforma: string,
  nicho: string,
  rodada: number,
): Promise<LojaDelivery[]> {
  const offsets = offsetsDaRodada(rodada);
  const principais = consultas(cidade, palavras, plataforma, rodada > 0);
  const tarefas: Array<Promise<LojaDelivery[]>> = [];
  for (const q of principais) {
    for (const inicio of offsets) {
      tarefas.push(motoresEmParalelo(q, cidade, nicho, inicio));
    }
  }
  const salto = offsets[0];
  const focado =
    plataforma === "anota" ||
    plataforma === "goomer" ||
    plataforma === "cardapioweb" ||
    plataforma === "menudino" ||
    plataforma === "olaclick" ||
    plataforma === "menudino_olaclick" ||
    plataforma === "ifood" ||
    plataforma === "99food";
  if (!focado) {
    for (const termo of variacoesDaRodada(nicho, rodada)) {
      const q = `(site:ifood.com.br/delivery OR site:99food.com OR site:anota.ai OR site:goomer.app OR site:cardapioweb.com OR site:menudino.com) ${cidade} ${termo}`;
      tarefas.push(motoresEmParalelo(q, cidade, nicho, salto));
    }
    const instagram = `site:instagram.com "${cidade}" ("delivery" OR "peça pelo link" OR "agende seu horário" OR "cardápio")`;
    for (const inicio of offsets) {
      tarefas.push(motoresEmParalelo(instagram, cidade, nicho, inicio));
    }
  } else if (rodada > 0) {
    for (const termo of variacoesDaRodada(nicho, rodada)) {
      for (const q of consultas(cidade, termo, plataforma, true)) {
        tarefas.push(motoresEmParalelo(q, cidade, nicho, salto));
      }
    }
  }
  return juntarLojas(await Promise.all(tarefas));
}

export async function buscarLojasAppsDelivery(
  cidade: string,
  nicho: string,
  plataforma?: string,
  rodada = 0,
): Promise<LojaDelivery[]> {
  const local = cidade.trim().slice(0, 80);
  const tema = nicho.trim().slice(0, 80);
  if (local.length < 2 || tema.length < 2) return [];
  const palavras = palavrasDoNicho(tema);
  const marca = fold(plataforma || "");
  const focos = new Set([
    "ifood",
    "99food",
    "anota",
    "goomer",
    "cardapioweb",
    "menudino",
    "olaclick",
    "menudino_olaclick",
  ]);
  const foco = focos.has(marca) ? marca : "";
  return buscarRodada(local, palavras, foco, tema, Math.max(0, Math.round(rodada) || 0));
}

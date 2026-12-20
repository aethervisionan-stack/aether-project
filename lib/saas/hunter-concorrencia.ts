/** Hunter na Concorrência — national scan of marketplace/cardápio platforms. */

import { GoogleGenAI } from "@google/genai";
import {
  HUNTER_GEMINI_MODELS,
  listAffiliateGeminiModels,
} from "@/lib/saas/hunter-gemini-models";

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
    host: "olaclick.app",
    hosts: ["olaclick.app", "olaclick.com", "ola.click"],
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
  jaExibida?: boolean;
  semSite?: boolean;
  plataformaDetectada?: string;
  nicho?: string;
  /** 55–96. Calculado pelos sinais do lead. */
  chanceMigracao?: number;
  siteExpirado?: boolean;
  linkVivo?: boolean;
  plataformaAtiva?: boolean;
  whatsappStatus?: WhatsappHunterStatus;
};

const PLATAFORMAS_MENSALIDADE_ALTA = /anota\.ai|goomer\.app|cardapioweb\.com|anota ai|goomer|card[aá]pio web/;

function whatsappValido(telefone: string): boolean {
  const digitos = String(telefone || "").replace(/\D/g, "");
  return digitos.length >= 10 && digitos.length <= 15;
}

/** Score de migração entre 55% e 96% a partir dos sinais do lead. */
export function chanceMigracaoLead(lead: {
  concorrenteUrl?: string;
  concorrenteNome?: string;
  plataformaDetectada?: string;
  telefoneWhatsapp?: string;
  motivoOportunidade?: string;
  semSite?: boolean;
}): number {
  const blob = `${lead.concorrenteUrl || ""} ${lead.concorrenteNome || ""} ${lead.plataformaDetectada || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const usaConcorrente =
    !lead.semSite &&
    /anota|goomer|cardapioweb|menudino|olaclick|ifood|99food/.test(blob);
  let score = 55;
  if (PLATAFORMAS_MENSALIDADE_ALTA.test(blob)) score += 20;
  if (whatsappValido(lead.telefoneWhatsapp || "")) score += 12;
  const texto = `${lead.motivoOportunidade || ""} ${blob}`.toLowerCase();
  if (
    usaConcorrente ||
    /cardapio simples|sem ia|4k|improvisad|sem site|oportunidade visual/.test(texto)
  ) {
    score += 9;
  }
  return Math.min(96, Math.max(55, score));
}

export function detectarPlataformaUrl(url: string): string {
  const bruto = String(url || "").trim();
  if (!bruto) return "Sem site";
  let host = bruto.toLowerCase();
  try {
    host = new URL(bruto.startsWith("http") ? bruto : `https://${bruto}`).hostname
      .replace(/^www\./, "")
      .toLowerCase();
  } catch {
    host = bruto.toLowerCase();
  }
  if (host.includes("anota.ai")) return "Anota AI";
  if (host.includes("goomer.")) return "Goomer";
  if (host.includes("cardapioweb")) return "Cardápio Web";
  if (host.includes("ifood.com")) return "iFood";
  if (host.includes("99food") || host.includes("99app.com")) return "99Food";
  if (host.includes("menudino")) return "MenuDino";
  if (host.includes("olaclick") || host.includes("ola.click")) return "OlaClick";
  if (host.includes("yooga")) return "Yooga";
  if (host.includes("pedir.to")) return "Pedir.to";
  if (host.includes("neemo")) return "Neemo";
  if (host.includes("saipos")) return "Saipos";
  if (host.includes("wabiz")) return "Wabiz";
  if (
    host.includes("instagram.com") ||
    host.includes("linktr.ee") ||
    host.includes("linktree.com")
  ) {
    return "Instagram / Linktree";
  }
  if (
    host.includes("google.") ||
    host.includes("openstreetmap") ||
    host.includes("duckduckgo") ||
    host.includes("bing.com")
  ) {
    return "Sem site";
  }
  return "Site Externo";
}

const PLATAFORMAS_MARKETPLACE = /ifood|99food|99app/;

export type EconomiaHunterTipo = "mensalidade" | "taxas";

function blobLeadEconomia(lead: {
  concorrenteUrl?: string;
  concorrenteNome?: string;
  plataformaDetectada?: string;
  websiteAtual?: string | null;
}): string {
  return `${lead.concorrenteUrl || ""} ${lead.websiteAtual || ""} ${lead.concorrenteNome || ""} ${lead.plataformaDetectada || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export type WhatsappHunterStatus = "valido" | "fixo" | "sem_numero";

const DDDS_BRASIL = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37,
  38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66,
  67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92,
  93, 94, 95, 96, 97, 98, 99,
]);

const PLATAFORMAS_ATIVAS =
  /anota\.ai|goomer\.app|goomer\.com\.br|goomer|cardapioweb\.com|cardapioweb|ifood\.com\.br|ifood\.com|99food\.com|99app\.com|menudino\.com|menudino|olaclick\.com|olaclick\.app|ola\.click|olaclick|pedir\.to|yooga\.com\.br|yooga|neemo\.com\.br|neemo|saipos\.com|saipos|wabiz\.delivery|wabiz|instagram\.com|linktr\.ee|linktree\.com/;

export const HOSTS_CARDAPIO_WHITELIST = [
  "anota.ai",
  "goomer.app",
  "goomer.com.br",
  "cardapioweb.com",
  "menudino.com",
  "olaclick.com",
  "olaclick.app",
  "ola.click",
  "ifood.com.br",
  "ifood.com",
  "99food.com",
  "pedir.to",
  "yooga.com.br",
  "neemo.com.br",
  "saipos.com",
  "wabiz.delivery",
  "instagram.com",
  "linktr.ee",
  "linktree.com",
] as const;

export function hostCardapioWhitelist(url: string): boolean {
  const host = dominioLeadSafe(url);
  if (!host) return false;
  return HOSTS_CARDAPIO_WHITELIST.some(
    (item) => host === item || host.endsWith(`.${item}`),
  );
}

export function plataformaAtivaHunter(url: string): boolean {
  const host = dominioLeadSafe(url);
  return Boolean(host && (hostCardapioWhitelist(url) || PLATAFORMAS_ATIVAS.test(host)));
}

export function prioridadeLeadHunter(lead: {
  concorrenteUrl?: string;
  websiteAtual?: string | null;
  telefoneWhatsapp?: string;
  telefone?: string;
  semSite?: boolean;
  semSiteProprio?: boolean;
  siteExpirado?: boolean;
  linkVivo?: boolean;
  plataformaAtiva?: boolean;
  whatsappStatus?: WhatsappHunterStatus;
}): number {
  const telefone = String(lead.telefoneWhatsapp || lead.telefone || "");
  const celular =
    lead.whatsappStatus === "valido" || classificarWhatsappBrasil(telefone) === "valido";
  const cardapio = leadTemLinkCardapio(lead);
  if (cardapio && celular) return 3;
  if (celular) return 2;
  return 1;
}

function dominioLeadSafe(url: string): string {
  const bruto = String(url || "").trim();
  if (!bruto) return "";
  try {
    return new URL(bruto.startsWith("http") ? bruto : `https://${bruto}`).hostname
      .replace(/^www\./, "")
      .toLowerCase();
  } catch {
    return "";
  }
}

export function classificarWhatsappBrasil(telefone: string): WhatsappHunterStatus {
  let digitos = String(telefone || "").replace(/\D/g, "");
  if (!digitos) return "sem_numero";
  if (digitos.startsWith("55") && digitos.length >= 12) digitos = digitos.slice(2);
  if (digitos.length !== 10 && digitos.length !== 11) return "sem_numero";
  const ddd = Number(digitos.slice(0, 2));
  if (!DDDS_BRASIL.has(ddd)) return "sem_numero";
  const local = digitos.slice(2);
  if (local.length === 9 && local.startsWith("9")) return "valido";
  if (local.length === 8 && /^[2-5]/.test(local)) return "fixo";
  return "sem_numero";
}

export function buscaWhatsappInstagram(nome: string, cidade: string): string {
  const consulta = `${String(nome || "").trim()} ${String(cidade || "").trim()} instagram whatsapp`
    .replace(/\s+/g, " ")
    .trim();
  return `https://www.google.com/search?q=${encodeURIComponent(consulta || "instagram whatsapp")}`;
}

export function leadTemLinkCardapio(lead: {
  concorrenteUrl?: string;
  websiteAtual?: string | null;
  semSite?: boolean;
  semSiteProprio?: boolean;
  siteExpirado?: boolean;
  linkVivo?: boolean;
  plataformaAtiva?: boolean;
}): boolean {
  if (lead.semSite || lead.semSiteProprio || lead.siteExpirado) return false;
  const url = String(lead.concorrenteUrl || lead.websiteAtual || "").trim();
  if (!url) return false;
  if (/google\.[^/]+\/search|sem site/i.test(url)) return false;
  return true;
}

export function dominioLeadCardapio(url: string): string {
  const bruto = String(url || "").trim();
  if (!bruto) return "";
  try {
    return new URL(bruto.startsWith("http") ? bruto : `https://${bruto}`).hostname
      .replace(/^www\./, "")
      .toLowerCase();
  } catch {
    return bruto.replace(/^https?:\/\//i, "").split("/")[0] || "";
  }
}

export function buscaCardapioGoogle(nome: string, cidade: string): string {
  const consulta = `${String(nome || "").trim()} ${String(cidade || "").trim()} cardápio`
    .replace(/\s+/g, " ")
    .trim();
  return `https://www.google.com/search?q=${encodeURIComponent(consulta || "cardápio")}`;
}

export function tipoEconomiaHunter(lead: {
  concorrenteUrl?: string;
  concorrenteNome?: string;
  plataformaDetectada?: string;
  websiteAtual?: string | null;
  semSite?: boolean;
  semSiteProprio?: boolean;
}): EconomiaHunterTipo {
  if (lead.semSite || lead.semSiteProprio) return "taxas";
  const blob = blobLeadEconomia(lead);
  if (PLATAFORMAS_MARKETPLACE.test(blob)) return "taxas";
  if (
    PLATAFORMAS_MENSALIDADE_ALTA.test(blob) ||
    /menudino|olaclick|brendi|cardapio web|anota|goomer/.test(blob)
  ) {
    return "mensalidade";
  }
  if (leadTemLinkCardapio(lead)) return "mensalidade";
  return "taxas";
}

export function textoEconomiaHunter(lead: {
  concorrenteUrl?: string;
  concorrenteNome?: string;
  plataformaDetectada?: string;
  websiteAtual?: string | null;
  semSite?: boolean;
  semSiteProprio?: boolean;
}): string {
  return tipoEconomiaHunter(lead) === "mensalidade"
    ? "Economia ~R$ 150–300/mês em mensalidade"
    : "Economia ~R$ 700+/mês em taxas (0% comissão)";
}

export function valorEconomiaHunter(lead: {
  concorrenteUrl?: string;
  concorrenteNome?: string;
  plataformaDetectada?: string;
  websiteAtual?: string | null;
  semSite?: boolean;
  semSiteProprio?: boolean;
}): number {
  return tipoEconomiaHunter(lead) === "mensalidade" ? 225 : 700;
}

export type HunterConcorrenciaKpis = {
  lojasEncontradas: number;
  economiaTotalMes: number;
  ticketMedioEconomia: number;
  plataformas: number;
  pais: HunterPaisCode;
  paisLabel: string;
};

export type HunterConcorrenciaResult = {
  source: "gemini_search" | "public_search" | "gemini";
  oportunidades: OportunidadeConcorrencia[];
  kpis: HunterConcorrenciaKpis;
  diagnostico?: string | null;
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

/** URL estável para deduplicar: sem espaços, sem UTM e sem barra final. */
export function canonicalStoreUrl(raw: string): string {
  let v = String(raw || "").replace(/\s+/g, "");
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const url = new URL(v);
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      const lower = key.toLowerCase();
      if (
        lower.startsWith("utm_") ||
        lower === "fbclid" ||
        lower === "gclid" ||
        lower === "igshid" ||
        lower === "igsh" ||
        lower === "mc_eid"
      ) {
        url.searchParams.delete(key);
      }
    }
    url.hostname = url.hostname.toLowerCase();
    const path = url.pathname.replace(/\/+$/, "");
    const search = url.searchParams.toString();
    const base = `${url.protocol}//${url.hostname}${path}`;
    return search ? `${base}?${search}` : base;
  } catch {
    return "";
  }
}

function decodeUmaVez(valor: string): string {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

function bingDestino(token: string): string {
  const limpo = token.replace(/^a1/, "").replace(/-/g, "+").replace(/_/g, "/");
  const padded = limpo + "=".repeat((4 - (limpo.length % 4)) % 4);
  try {
    const binario = atob(padded);
    const bytes = Uint8Array.from(binario, (char) => char.charCodeAt(0));
    const texto = new TextDecoder().decode(bytes);
    return texto.startsWith("http") ? texto : "";
  } catch {
    return "";
  }
}

function desembrulharBuscador(bruto: string): string {
  let atual = bruto;
  for (let volta = 0; volta < 3; volta += 1) {
    const ru = atual.match(/(?:^|[?&/])RU=([^/&]+)/i);
    if (ru?.[1]) {
      atual = decodeUmaVez(ru[1]);
      continue;
    }
    let url: URL;
    try {
      url = new URL(atual);
    } catch {
      break;
    }
    const host = url.hostname.toLowerCase();
    const uddg = url.searchParams.get("uddg");
    if (uddg && host.includes("duckduckgo.com")) {
      atual = decodeUmaVez(uddg);
      continue;
    }
    if (host.includes("bing.com") && url.pathname.includes("/ck/")) {
      const destino = bingDestino(url.searchParams.get("u") || "");
      if (!destino) break;
      atual = destino;
      continue;
    }
    break;
  }
  return atual;
}

function buscaCardapio(nomeLoja: string, cidade: string, plataforma: string): string {
  const consulta = [nomeLoja, cidade, plataforma, "cardapio"]
    .map((parte) => String(parte || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ");
  return `https://www.google.com/search?q=${encodeURIComponent(consulta || "cardapio")}`;
}

function hostLimpo(hostname: string): string {
  return hostname.replace(/^www\./, "").toLowerCase();
}

/** URL que abre o cardápio no navegador, sem redirecionamento de buscador. */
export function normalizarUrlConcorrente(
  rawUrl: string,
  nomeLoja: string,
  cidade: string,
  plataforma: string,
): string {
  const reserva = buscaCardapio(nomeLoja, cidade, plataforma);
  let raw = String(rawUrl || "").trim().replace(/&amp;/g, "&");
  if (!raw || raw.startsWith("#") || /^javascript:/i.test(raw)) return reserva;
  if (/^@[\w.]+$/.test(raw)) return `https://www.instagram.com/${raw.slice(1)}`;
  if (/^ifood:\/\//i.test(raw)) raw = raw.replace(/^ifood:\/\//i, "https://www.ifood.com.br/");
  if (raw.startsWith("//")) raw = `https:${raw}`;
  if (!/^https?:\/\//i.test(raw)) {
    if (/^[\w.-]+\.[a-z]{2,}([/:?#]|$)/i.test(raw)) raw = `https://${raw}`;
    else return reserva;
  }
  raw = desembrulharBuscador(raw);
  try {
    const url = new URL(raw);
    const host = hostLimpo(url.hostname);
    if (
      host.includes("duckduckgo.com") ||
      host.includes("bing.com") ||
      host.includes("yahoo.com") ||
      host.includes("yahoo.net") ||
      host === "openstreetmap.org" ||
      host.endsWith(".openstreetmap.org") ||
      host === "google.com" ||
      host === "google.com.br"
    ) {
      return reserva;
    }
    url.hash = "";
    url.protocol = "https:";
    for (const key of [...url.searchParams.keys()]) {
      const lower = key.toLowerCase();
      if (
        lower.startsWith("utm_") ||
        lower === "fbclid" ||
        lower === "gclid" ||
        lower === "igshid" ||
        lower === "igsh" ||
        lower === "mc_eid" ||
        lower === "prato"
      ) {
        url.searchParams.delete(key);
      }
    }
    if (host === "ifood.com.br" || host.endsWith(".ifood.com.br")) {
      if (!url.pathname.includes("/delivery/")) return reserva;
      url.hostname = "www.ifood.com.br";
    } else if (host === "instagram.com") {
      url.hostname = "www.instagram.com";
    } else {
      url.hostname = url.hostname.toLowerCase();
    }
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const search = url.searchParams.toString();
    return search ? `https://${url.hostname}${path}?${search}` : `https://${url.hostname}${path}`;
  } catch {
    return reserva;
  }
}

function normalizeUrl(raw: string): string {
  return canonicalStoreUrl(raw);
}

function isQualifiedLead(nome: string, url: string): boolean {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  if (/tripadvisor\.|guiamais\.|yelp\.|econodata\./i.test(host)) return false;
  if (/mcdonald|burger\s*king|domino'?s|habib'?s?\b/i.test(nome)) return false;
  return true;
}

function parseHunterArray(text: string): unknown[] {
  const match = text.match(/\[[\s\S]*\]/);
  if (!match) throw new Error("JSON de oportunidades não encontrado.");
  const parsed = JSON.parse(match[0]) as unknown;
  if (!Array.isArray(parsed)) throw new Error("JSON de oportunidades não encontrado.");
  return parsed;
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

  const cidadeUF =
    String(row.cidadeUF || row.cidade_uf || "").trim() ||
    String(row.cidade || row.city || "").trim() ||
    paisMeta.region;
  const cidade = String(row.cidade || row.city || cidadeUF).trim() || cidadeUF;

  const motivo =
    String(row.motivoOportunidade || row.motivo || "").trim() ||
    `Paga ~27% em ${concorrenteNome}; no MYN R$ 70/mês fixos, 0% por pedido e 10% off no cardápio próprio.`;

  return {
    nome,
    cidade,
    cidadeUF,
    pais: paisMeta.code,
    concorrenteNome,
    concorrenteUrl: url,
    telefoneWhatsapp: telefone,
    economiaEstimadaMes: valorEconomiaHunter({
      concorrenteUrl: url,
      concorrenteNome,
    }),
    motivoOportunidade: motivo.slice(0, 280),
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
  const cities = rotated.slice(0, cidadeHint?.trim() ? 1 : 3);
  const platformBatch = platforms.slice(0, 4);

  await Promise.all(
    platformBatch.flatMap((platform) =>
      cities.map(async (city) => {
        const q = encodeURIComponent(
          `site:${platform.host} ${nicheLabel} ${city}`,
        );
        const url = `https://html.duckduckgo.com/html/?q=${q}`;
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 2800);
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
            let path = "";
            try {
              path = new URL(found).pathname;
            } catch {
              path = "";
            }
            const pathBits = path.split("/").filter(Boolean);
            if (pathBits.length === 0) continue;
            let slug = pathBits[pathBits.length - 1] || "";
            if (/^[0-9a-f-]{16,}$/i.test(slug)) {
              slug = pathBits[pathBits.length - 2] || "";
            }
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
  apiKey?: string;
  model?: string;
}): Promise<OportunidadeConcorrencia[]> {
  const apiKey = (opts.apiKey || process.env.GEMINI_API_KEY)?.trim();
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
    : rotated.slice(0, 4);
  const target = Math.min(Math.max(opts.targetCount || 16, 8), 24);

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const prompt = `Você é um hunter B2B NACIONAL PROFUNDO em ${opts.paisMeta.label} (${opts.paisMeta.lang}).
Varra polos regionais em PARALELO (NÃO fique só em São Paulo): ${cities.join("; ")}.
Encontre estabelecimentos REAIS (restaurantes/delivery/food) nas 8 plataformas: ${platformList}.

Nicho: ${opts.nicho || "delivery / pizza / burger / comida"}
Seeds (podem estar incompletos — complete e amplie):
${JSON.stringify(opts.seeds.slice(0, 24))}

Devolva APENAS um JSON array (sem markdown) com até ${target} objetos VARIADOS (cidades/UF diferentes):
[
  {
    "nome": string,
    "cidadeUF": string,
    "cidade": string,
    "concorrenteNome": string,
    "concorrenteUrl": string,
    "telefoneWhatsapp": string,
    "economiaEstimadaMes": number,
    "motivoOportunidade": string
  }
]

Regras OBRIGATÓRIAS:
- Máximo ${target} itens. Prefira menos lojas reais a uma lista inventada.
- Diversifique cidades quando a busca for nacional. Se houver cidade informada, fique nela.
- Cubra o máximo de plataformas: ${platforms.map((p) => p.nome).join(", ")}.
- Priorize hosts reais: ${platforms.flatMap((p) => p.hosts).join(", ")}.
- telefoneWhatsapp só dígitos (DDI ${opts.paisMeta.ddi}) se confiante; senão "".
- economiaEstimadaMes: 900–2800 (economia vs ~27% de marketplace).
- motivoOportunidade: 1 frase pt-BR (MYN R$ 70/mês, 0% pedido, afiliado R$ 20 eterno, 10% off no cardápio).
- Não invente hosts fora da lista.`;

  const config: Record<string, unknown> = {
    maxOutputTokens: 4096,
  };
  if (opts.withSearch) {
    config.tools = [{ googleSearch: {} }];
  }

  const response = await ai.models.generateContent({
    model: opts.model || GEMINI_MODEL,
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

const FAST_BUDGET_MS = 2500;
const TOTAL_BUDGET_MS = 8200;

const CITY_COORDS: Array<{ name: string; coords: [number, number] }> = [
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
  { name: "madrid", coords: [40.4168, -3.7038] },
  { name: "new york", coords: [40.7128, -74.006] },
  { name: "mexico", coords: [19.4326, -99.1332] },
];

function foldCity(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function coordsForCity(
  cidade: string | undefined,
  pais: HunterPaisCode,
): [number, number] {
  const folded = foldCity(cidade || "");
  for (const row of CITY_COORDS) {
    if (folded.includes(row.name)) return row.coords;
  }
  if (pais === "PT") return [38.7223, -9.1393];
  if (pais === "US") return [40.7128, -74.006];
  if (pais === "ES") return [40.4168, -3.7038];
  if (pais === "MX") return [19.4326, -99.1332];
  return [-23.5505, -46.6333];
}

/** Used only when the platform search and Gemini both come back empty. */
async function estabelecimentosDaCidade(opts: {
  paisMeta: (typeof HUNTER_PAISES)[number];
  nicho: string;
  cidade?: string;
}): Promise<OportunidadeConcorrencia[]> {
  const [lat, lon] = coordsForCity(opts.cidade, opts.paisMeta.code);
  const round2 = (n: number) => n.toFixed(2);
  const viewbox = `${round2(lon - 0.09)},${round2(lat + 0.07)},${round2(lon + 0.08)},${round2(lat - 0.09)}`;
  const url =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&addressdetails=1` +
    `&limit=24&bounded=1&viewbox=${viewbox}&q=${encodeURIComponent(opts.nicho)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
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
    const cidade = opts.cidade?.trim() || opts.paisMeta.region;
    const out: OportunidadeConcorrencia[] = [];
    for (const row of rows) {
      const nome = String(row.name || "").trim();
      if (nome.length < 2) continue;
      const tags = row.extratags || {};
      const website = normalizeUrl(
        tags.website || tags["contact:website"] || "",
      );
      const platform = CONCORRENTES.find(
        (c) => website && hostMatches(website, c),
      );
      const addr = row.address || {};
      const cidadeNome = addr.city || addr.town || addr.village || cidade;
      const cidadeUF =
        [cidadeNome, addr.state].filter(Boolean).join(", ") || cidade;
      const osmUrl = row.osm_id
        ? `https://www.openstreetmap.org/${row.osm_type || "node"}/${row.osm_id}`
        : "";
      out.push({
        nome,
        cidade: cidadeNome,
        cidadeUF,
        pais: opts.paisMeta.code,
        concorrenteNome: platform?.nome || (website ? "Site próprio" : "Sem site"),
        concorrenteUrl: website || osmUrl,
        telefoneWhatsapp: normalizePhone(
          tags.phone || tags["contact:phone"] || "",
          opts.paisMeta.ddi,
        ),
        economiaEstimadaMes: estimateEconomia(opts.nicho, opts.paisMeta.code),
        motivoOportunidade: platform
          ? `Listado em ${platform.nome}. No MYN: R$ 70/mês, 0% por pedido.`
          : website
            ? `Já tem site próprio. No MYN a mensalidade é R$ 70, 0% por pedido.`
            : `Sem site próprio em ${cidadeNome}. No MYN: R$ 70/mês, 0% por pedido.`,
      });
    }
    return dedupe(out, 24);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        if (err instanceof HunterQuotaError) {
          reject(err);
          return;
        }
        resolve(fallback);
      },
    );
  });
}

function diagnosticoExterno(err: unknown): string | null {
  const message = err instanceof Error ? err.message : String(err || "");
  if (!message.trim()) return null;
  if (/quota|resource_exhausted|429|rate limit|billing|exceeded/i.test(message)) {
    return "A cota da API externa (Gemini) acabou. As lojas encontradas nas plataformas foram mantidas.";
  }
  if (/api[_ ]?key|invalid key|permission denied|unauthenticated|401|403/i.test(message)) {
    return "A chave da API externa (Gemini) foi recusada. As lojas encontradas nas plataformas foram mantidas.";
  }
  return null;
}

/**
 * Competitor scan on the marketplace platforms (iFood, 99Food and the rest).
 * The platform query returns first. Gemini only replaces it when it finishes
 * inside the Hobby budget, so the function always answers before 10s.
 */
export class HunterGeminiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "HunterGeminiError";
    this.status = status;
  }
}

const HUNTER_KEY_MISSING =
  "Chave API do Modo Hunter não encontrada ou inválida. Salve sua chave novamente.";

function redactGeminiBody(raw: string): string {
  return raw.replace(/AIza[A-Za-z0-9_-]+/g, "[chave]").slice(0, 500);
}

function geminiTextFromPayload(payload: unknown): string {
  const data = payload as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      };
    }>;
  };
  const parts = data.candidates?.[0]?.content?.parts || [];
  return parts.map((part) => part.text || "").join("\n").trim();
}

function geminiChunksFromPayload(payload: unknown): OportunidadeConcorrencia[] {
  const data = payload as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      };
    }>;
  };
  const chunks =
    data.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const out: OportunidadeConcorrencia[] = [];
  for (const chunk of chunks) {
    const nome = String(chunk.web?.title || "").trim();
    const url = normalizeUrl(String(chunk.web?.uri || ""));
    if (nome.length < 2 || !url) continue;
    out.push({
      nome,
      cidade: "",
      cidadeUF: "",
      pais: "BR",
      concorrenteNome: "Google",
      concorrenteUrl: url,
      telefoneWhatsapp: "",
      economiaEstimadaMes: 1200,
      motivoOportunidade: "Encontrado na busca do Google para o Modo Hunter.",
    });
  }
  return out;
}

function googleReason(raw: string, status: number): string {
  try {
    const data = JSON.parse(raw) as {
      error?: { status?: string; message?: string };
    };
    const name = data.error?.status || String(status);
    const message = redactGeminiBody(String(data.error?.message || ""));
    return message ? `${name}: ${message}` : name;
  } catch {
    return String(status);
  }
}

function friendlyGeminiStatus(status: number): string {
  if (status === 400) {
    return "O Google recusou a busca. Confira se a chave está ativa no AI Studio e tente de novo.";
  }
  if (status === 403) {
    return "Acesso negado. Gere uma nova chave selecionando 'Create API key in new project' no Google AI Studio.";
  }
  if (status === 429) {
    return "Pausa rápida para respeitar o limite gratuito do Google. Aguarde alguns segundos e tente de novo.";
  }
  if (status === 504) {
    return "A busca no Google passou do tempo. Tente de novo informando a cidade.";
  }
  return "Falha de conexão com os servidores do Google. Verifique sua internet e tente novamente.";
}

async function geminiGenerateContent(
  model: string,
  apiKey: string,
  prompt: string,
  tool: "googleSearch" | "google_search" = "googleSearch",
): Promise<unknown> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ [tool]: {} }],
        generationConfig: { maxOutputTokens: 4096 },
      }),
    });
  } catch (err) {
    const aborted = err instanceof Error && /abort|timeout/i.test(err.message);
    console.error(
      "[Modo Hunter Error]",
      aborted ? 504 : 0,
      err instanceof Error ? err.name : "rede",
    );
    throw new HunterGeminiError(
      aborted ? 504 : 502,
      `${friendlyGeminiStatus(aborted ? 504 : 502)} Motivo: ${aborted ? "tempo esgotado" : "rede"}.`,
    );
  }
  const raw = await res.text();
  if (!res.ok) {
    const safe = redactGeminiBody(raw);
    console.error("[Modo Hunter Error]", model, res.status, safe);
    const toolRejected =
      /google_search|googleSearch|unknown name|Cannot find field|Invalid JSON payload/i.test(
        safe,
      );
    const modelMissing =
      !toolRejected &&
      (res.status === 404 ||
        (res.status === 400 &&
          /not found|is not supported|unknown model|not available|does not exist|no longer available|discontinued|invalid model/i.test(
            safe,
          )));
    if (!modelMissing && res.status === 400 && tool === "googleSearch" && toolRejected) {
      return geminiGenerateContent(model, apiKey, prompt, "google_search");
    }
    throw new HunterGeminiError(
      modelMissing ? 404 : res.status,
      `${friendlyGeminiStatus(modelMissing ? 400 : res.status)} Motivo: ${googleReason(raw, res.status)}`,
    );
  }
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    console.error("[Modo Hunter Error]", "parse-body", redactGeminiBody(raw));
    throw new HunterGeminiError(
      502,
      "A busca do Google respondeu, mas as lojas não vieram em um formato legível. Tente novamente.",
    );
  }
}

function lojasFromGeminiPayload(
  payload: unknown,
  paisMeta: (typeof HUNTER_PAISES)[number],
  nicho: string,
  cidadeHint: string | undefined,
): OportunidadeConcorrencia[] {
  const text = geminiTextFromPayload(payload);
  const parsed: OportunidadeConcorrencia[] = [];
  if (text) {
    let rows: unknown[] = [];
    try {
      rows = parseHunterArray(text);
    } catch (err) {
      console.error(
        "[Modo Hunter Error]",
        "parse-json",
        err instanceof Error ? err.message : "json",
      );
      try {
        rows = extractJsonArray(text);
      } catch {
        rows = [];
      }
    }
    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const record = row as Record<string, unknown>;
      const nome = String(record.nome || record.nomeLoja || record.title || "").trim();
      const cidade =
        String(record.cidade || record.city || cidadeHint || paisMeta.region).trim();
      const url = normalizeUrl(
        String(record.url || record.concorrenteUrl || record.link || ""),
      );
      if (nome.length < 2 || !url || !isQualifiedLead(nome, url)) continue;
      const plataforma = String(
        record.plataforma || record.concorrenteNome || "Google",
      ).trim();
      const analise = String(
        record.analise_ia || record.motivoOportunidade || record.motivo || "",
      ).trim();
      parsed.push({
        nome,
        cidade,
        cidadeUF: String(record.cidadeUF || cidade),
        pais: paisMeta.code,
        concorrenteNome: plataforma || "Google",
        concorrenteUrl: url,
        telefoneWhatsapp: normalizePhone(
          String(record.telefoneWhatsapp || record.telefone || ""),
          paisMeta.ddi,
        ),
        economiaEstimadaMes: estimateEconomia(nicho, paisMeta.code),
        motivoOportunidade: (
          analise ||
          "Vende sem site próprio; oportunidade de migrar clientes para Pix sem taxa."
        ).slice(0, 280),
      });
    }
  }
  if (parsed.length > 0) return dedupe(parsed, 15);
  const chunks = geminiChunksFromPayload(payload)
    .filter((item) => isQualifiedLead(item.nome, item.concorrenteUrl))
    .map((item) => ({
    ...item,
    cidade: item.cidade || cidadeHint || paisMeta.region,
    cidadeUF: item.cidadeUF || cidadeHint || paisMeta.region,
    pais: paisMeta.code,
    economiaEstimadaMes: estimateEconomia(nicho, paisMeta.code),
  }));
  return dedupe(chunks, 15);
}

/**
 * Caça ao vivo com a chave do afiliado. Erros do Google sobem; não devolve [].
 */
export async function buscarLojasComGemini(opts: {
  apiKey: string;
  pais?: string;
  cidade?: string;
  nicho: string;
  concorrente?: string;
}): Promise<HunterConcorrenciaResult> {
  const paisMeta = resolveHunterPais(opts.pais);
  const nicho = opts.nicho.trim().replace(/\s+/g, " ").slice(0, 80);
  const cidadeHint = String(opts.cidade || "").trim() || undefined;
  const cidade = (cidadeHint || paisMeta.region).replace(/\s+/g, " ").slice(0, 80);
  const prompt = `Atue como um pesquisador comercial B2B especialista em prospecção local no Brasil.
Use a busca do Google para encontrar de 12 a 15 negócios reais e ativos do nicho "${nicho}" na cidade de "${cidade}" que são potenciais clientes para criar um site próprio sem taxas.

CRITÉRIOS DE BUSCA E QUALIFICAÇÃO:
- Priorize negócios locais reais que vendem pelo Instagram, WhatsApp, Linktree, iFood, Anota AI, Goomer, Cardápio Web, MenuDino ou plataformas que cobram comissão/mensalidade engessada.
- IGNORE grandes redes nacionais/franquias (ex: McDonald's, Burger King, Domino's, Habibs), diretórios genéricos (ex: TripAdvisor, GuiaMais, Yelp, Econodata) e perfis sem nome comercial claro.
- Cada loja deve ter uma URL real encontrada na busca (perfil do Instagram, link de cardápio digital, site atual ou WhatsApp).

FORMATO DE SAÍDA OBRIGATÓRIO:
Retorne EXCLUSIVAMENTE um array JSON válido (sem markdown, sem \`\`\`json e sem texto antes ou depois), onde cada objeto tenha exatamente estas chaves:
[
  {
    "nome": "Nome comercial da loja",
    "url": "URL real encontrada (Instagram, cardápio digital ou site)",
    "plataforma": "Onde vende hoje (ex: iFood, Instagram, Anota AI, Goomer, Site Antigo)",
    "nicho": "${nicho}",
    "cidade": "${cidade}",
    "analise_ia": "1 frase curta explicando a oportunidade de venda (ex: 'Vende pelo iFood e Instagram sem site próprio; oportunidade de migrar clientes para Pix 0% taxa.')"
  }
]`;

  const listed = await listAffiliateGeminiModels(opts.apiKey);
  if (!listed.ok && listed.status !== 0 && listed.status !== 502) {
    console.error("[Modo Hunter Error]", listed.status, listed.reason);
    throw new HunterGeminiError(
      listed.status === 429 ? 429 : listed.status === 403 ? 403 : 400,
      `${friendlyGeminiStatus(listed.status === 429 ? 429 : listed.status === 403 ? 403 : 400)} Motivo: ${listed.reason}`,
    );
  }
  const models =
    listed.ok && listed.models.length > 0
      ? listed.models
      : [...HUNTER_GEMINI_MODELS];

  let payload: unknown = null;
  let lastModelError: HunterGeminiError | null = null;
  for (const model of models) {
    try {
      payload = await geminiGenerateContent(model, opts.apiKey, prompt);
      lastModelError = null;
      break;
    } catch (err) {
      if (err instanceof HunterGeminiError && err.status === 404) {
        lastModelError = err;
        continue;
      }
      throw err;
    }
  }
  if (!payload) {
    console.error(
      "[Modo Hunter Error]",
      "todos os modelos falharam",
      models.join(", "),
    );
    throw (
      lastModelError ||
      new HunterGeminiError(
        400,
        "Nenhum modelo do Gemini disponível nesta chave aceitou a busca. Tente de novo em instantes.",
      )
    );
  }

  const oportunidades = lojasFromGeminiPayload(
    payload,
    paisMeta,
    nicho,
    cidadeHint || cidade,
  );
  if (oportunidades.length === 0) {
    console.error("[Modo Hunter Error]", "sem-lojas", "resposta sem array e sem fontes");
    throw new HunterGeminiError(
      502,
      "A busca do Google respondeu, mas as lojas não vieram em um formato legível. Tente novamente.",
    );
  }
  return {
    source: "gemini_search",
    oportunidades,
    kpis: buildKpis(oportunidades, paisMeta),
    diagnostico: null,
  };
}

export { HUNTER_KEY_MISSING };

export class HunterQuotaError extends Error {
  readonly code = "quota" as const;
  constructor() {
    super(
      "Pausa rápida para respeitar o limite gratuito do Google. Aguarde alguns segundos e tente de novo.",
    );
    this.name = "HunterQuotaError";
  }
}

export async function searchHunterConcorrencia(opts: {
  pais?: string;
  cidade?: string;
  nicho?: string;
  concorrente?: string;
  offset?: number;
  /** Chave do próprio afiliado. Não usa a chave da plataforma. */
  apiKey?: string;
  model?: string;
  byok?: boolean;
}): Promise<HunterConcorrenciaResult> {
  const paisMeta = resolveHunterPais(opts.pais);
  const nicho = String(opts.nicho || "").trim();
  if (!nicho) throw new Error("Informe o nicho.");
  const concorrente = String(opts.concorrente || "").trim().toLowerCase();
  const cidadeHint = String(opts.cidade || "").trim() || undefined;
  const poleOffset = Math.max(0, Number(opts.offset) || 0);
  const started = Date.now();

  const seeds = await withTimeout(
    publicSearchSeeds(
      paisMeta,
      nicho,
      concorrente || undefined,
      cidadeHint,
      poleOffset,
    ),
    opts.byok ? 1500 : FAST_BUDGET_MS,
    [] as OportunidadeConcorrencia[],
  );

  let diagnostico: string | null = null;
  let best = seeds;
  let source: HunterConcorrenciaResult["source"] =
    seeds.length > 0 ? "public_search" : "gemini";

  const apiKey = (opts.byok ? opts.apiKey : process.env.GEMINI_API_KEY)?.trim();
  if (opts.byok && isPlaceholderKey(apiKey)) {
    throw new Error("GEMINI_KEY_REQUIRED");
  }
  if (isPlaceholderKey(apiKey)) {
    diagnostico =
      "A chave da API externa (Gemini) não está configurada. As lojas encontradas nas plataformas foram mantidas.";
  } else {
    const remaining = TOTAL_BUDGET_MS - (Date.now() - started);
    const geminiBudget = opts.byok
      ? Math.min(Math.max(remaining - 200, 0), 7000)
      : Math.min(Math.max(remaining - 3200, 0), 4500);
    if (geminiBudget > 1200) {
      const askGemini = () =>
        geminiFindOportunidades({
          paisMeta,
          nicho,
          concorrenteFilter: concorrente || undefined,
          cidadeHint,
          seeds,
          withSearch: true,
          poleOffset,
          targetCount: 16,
          apiKey,
          model: opts.model,
        });
      const deep = await withTimeout(
        askGemini()
          .then((list) => ({ list, diagnostico: null as string | null }))
          .catch(async (err: unknown) => {
            const quota =
              opts.byok &&
              /cota|quota|429|resource_exhausted|rate limit/i.test(
                err instanceof Error ? err.message : String(err || ""),
              );
            if (!quota) {
              return {
                list: [] as OportunidadeConcorrencia[],
                diagnostico: diagnosticoExterno(err),
              };
            }
            await new Promise((resolve) => setTimeout(resolve, 4000));
            try {
              const list = await askGemini();
              return {
                list,
                diagnostico:
                  "Pausa rápida para respeitar o limite gratuito do Google. A busca continuou.",
              };
            } catch (retryErr) {
              const stillQuota = /cota|quota|429|resource_exhausted|rate limit/i.test(
                retryErr instanceof Error ? retryErr.message : String(retryErr || ""),
              );
              if (stillQuota) throw new HunterQuotaError();
              return {
                list: [] as OportunidadeConcorrencia[],
                diagnostico: diagnosticoExterno(retryErr),
              };
            }
          }),
        geminiBudget,
        {
          list: [] as OportunidadeConcorrencia[],
          diagnostico:
            "O scan profundo passou do tempo da Vercel. As lojas encontradas nas plataformas foram mantidas.",
        },
      );
      if (deep.diagnostico) diagnostico = deep.diagnostico;
      if (deep.list.length > best.length) {
        best = deep.list;
        source = "gemini_search";
      }
    }
  }

  if (!opts.byok && best.length === 0) {
    const left = TOTAL_BUDGET_MS - (Date.now() - started);
    if (left > 700) {
      const locais = await withTimeout(
        estabelecimentosDaCidade({ paisMeta, nicho, cidade: cidadeHint }),
        left - 150,
        [] as OportunidadeConcorrencia[],
      );
      if (locais.length > 0) {
        best = locais;
        source = "public_search";
        const motivo = (diagnostico || "A busca nas plataformas não retornou links.")
          .replace(/As lojas encontradas nas plataformas foram mantidas\.?/gi, "")
          .trim();
        diagnostico = `${motivo} A lista mostra os estabelecimentos reais da cidade.`;
      }
    }
  }

  const oportunidades = best.slice(0, MAX_RESULTS);
  return {
    source,
    oportunidades,
    kpis: buildKpis(oportunidades, paisMeta),
    diagnostico,
  };
}

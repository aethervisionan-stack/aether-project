/**
 * Hunter lead validation: live URLs (HEAD/GET, NXDOMAIN) and Brazilian WhatsApp.
 * Server-only — uses fetch + optional WhatsApp/Evolution APIs.
 */

import {
  classificarWhatsappBrasil,
  hostCardapioWhitelist,
  plataformaAtivaHunter,
  type WhatsappHunterStatus,
} from "@/lib/saas/hunter-concorrencia";

export type UrlVivaResult = {
  url: string;
  vivo: boolean;
  siteExpirado: boolean;
  status?: number;
};

const LIVE_TIMEOUT_MS = 4000;
const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

function isDnsMiss(err: unknown): boolean {
  const blob = [
    err instanceof Error ? err.message : String(err || ""),
    err instanceof Error && err.cause && typeof err.cause === "object"
      ? String((err.cause as { code?: string; message?: string }).code || "")
      : "",
    err instanceof Error && err.cause && typeof err.cause === "object"
      ? String((err.cause as { message?: string }).message || "")
      : "",
  ]
    .join(" ")
    .toUpperCase();
  return /ENOTFOUND|NXDOMAIN|ERR_NAME_NOT_RESOLVED/.test(blob);
}

function urlPublica(raw: string): string | null {
  const value = String(raw || "").trim();
  if (!value) return null;
  try {
    const url = new URL(value.startsWith("http") ? value : `https://${value}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".local") ||
      /google\.[^/]+$/.test(host)
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

async function probeUrl(
  url: string,
  method: "HEAD" | "GET",
): Promise<{ ok: boolean; status: number; dnsMiss: boolean }> {
  try {
    const res = await fetch(url, {
      method,
      redirect: "follow",
      signal: AbortSignal.timeout(LIVE_TIMEOUT_MS),
      headers: {
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
        "User-Agent": MOBILE_UA,
      },
    });
    return {
      ok: res.status > 0 && res.status < 400,
      status: res.status,
      dnsMiss: false,
    };
  } catch (err) {
    return { ok: false, status: 0, dnsMiss: isDnsMiss(err) };
  }
}

function expiradoPorStatus(status: number): boolean {
  return status === 404 || status === 410;
}

export async function checarUrlViva(raw: string): Promise<UrlVivaResult> {
  const url = urlPublica(raw);
  if (!url) {
    return { url: String(raw || ""), vivo: false, siteExpirado: false };
  }
  if (hostCardapioWhitelist(url) || plataformaAtivaHunter(url)) {
    return { url, vivo: true, siteExpirado: false, status: 200 };
  }
  const head = await probeUrl(url, "HEAD");
  if (head.dnsMiss) {
    return { url, vivo: false, siteExpirado: true, status: head.status };
  }
  if (head.ok) {
    return { url, vivo: true, siteExpirado: false, status: head.status };
  }
  const get = await probeUrl(url, "GET");
  if (get.dnsMiss || expiradoPorStatus(get.status) || expiradoPorStatus(head.status)) {
    return { url, vivo: false, siteExpirado: true, status: get.status || head.status };
  }
  if (get.ok) {
    return { url, vivo: true, siteExpirado: false, status: get.status };
  }
  return { url, vivo: false, siteExpirado: false, status: get.status || head.status };
}

export async function checarUrlsVivas(
  urls: string[],
): Promise<Map<string, UrlVivaResult>> {
  const unique = [...new Set(urls.map((item) => String(item || "").trim()).filter(Boolean))];
  const settled = await Promise.allSettled(unique.map((url) => checarUrlViva(url)));
  const map = new Map<string, UrlVivaResult>();
  unique.forEach((url, idx) => {
    const hit = settled[idx];
    if (hit.status === "fulfilled") map.set(url, hit.value);
    else {
      map.set(url, {
        url,
        vivo: false,
        siteExpirado: isDnsMiss(hit.reason),
      });
    }
  });
  return map;
}

function evolutionConfig(): { base: string; key: string; instance: string } | null {
  const base = String(process.env.EVOLUTION_API_URL || "").trim().replace(/\/$/, "");
  const key = String(
    process.env.EVOLUTION_API_KEY || process.env.EVOLUTION_API_TOKEN || "",
  ).trim();
  const instance = String(
    process.env.EVOLUTION_INSTANCE ||
      process.env.EVOLUTION_INSTANCE_NAME ||
      "myn",
  ).trim();
  if (!base) return null;
  return { base, key, instance };
}

function metaWhatsappConfig(): { token: string; phoneNumberId: string } | null {
  const token = String(process.env.WHATSAPP_ACCESS_TOKEN || "").trim();
  const phoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  if (!token || !phoneNumberId) return null;
  return { token, phoneNumberId };
}

async function checarWhatsappEvolution(
  numeros: string[],
): Promise<Map<string, boolean> | null> {
  const cfg = evolutionConfig();
  if (!cfg || numeros.length === 0) return null;
  try {
    const res = await fetch(
      `${cfg.base}/chat/whatsappNumbers/${encodeURIComponent(cfg.instance)}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(4000),
        headers: {
          "Content-Type": "application/json",
          ...(cfg.key ? { apikey: cfg.key } : {}),
        },
        body: JSON.stringify({ numbers: numeros }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as
      | Array<{ exists?: boolean; number?: string; jid?: string }>
      | { numbers?: Array<{ exists?: boolean; number?: string; jid?: string }> }
      | null;
    const rows = Array.isArray(data)
      ? data
      : Array.isArray(data?.numbers)
        ? data.numbers
        : [];
    const map = new Map<string, boolean>();
    for (const row of rows) {
      const digits = String(row.number || row.jid || "").replace(/\D/g, "");
      if (digits) map.set(digits, Boolean(row.exists));
    }
    return map.size ? map : null;
  } catch {
    return null;
  }
}

async function checarWhatsappMeta(
  numeros: string[],
): Promise<Map<string, boolean> | null> {
  const cfg = metaWhatsappConfig();
  if (!cfg || numeros.length === 0) return null;
  const map = new Map<string, boolean>();
  const settled = await Promise.allSettled(
    numeros.map(async (numero) => {
      const res = await fetch(
        `https://graph.facebook.com/v19.0/${encodeURIComponent(cfg.phoneNumberId)}/contacts`,
        {
          method: "POST",
          signal: AbortSignal.timeout(4000),
          headers: {
            Authorization: `Bearer ${cfg.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            blocking: "wait",
            contacts: [numero.startsWith("+") ? numero : `+${numero}`],
            force_check: true,
          }),
        },
      );
      if (!res.ok) return { numero, exists: null as boolean | null };
      const data = (await res.json().catch(() => null)) as {
        contacts?: Array<{ status?: string; wa_id?: string; input?: string }>;
      } | null;
      const contact = data?.contacts?.[0];
      const status = String(contact?.status || "").toLowerCase();
      if (status === "valid" || contact?.wa_id) return { numero, exists: true };
      if (status === "invalid") return { numero, exists: false };
      return { numero, exists: null };
    }),
  );
  let any = false;
  for (const hit of settled) {
    if (hit.status !== "fulfilled" || hit.value.exists == null) continue;
    any = true;
    map.set(hit.value.numero.replace(/\D/g, ""), hit.value.exists);
  }
  return any ? map : null;
}

export async function checarWhatsappExistencia(
  telefones: string[],
): Promise<Map<string, boolean> | null> {
  const numeros = [
    ...new Set(
      telefones
        .map((item) => String(item || "").replace(/\D/g, ""))
        .filter((item) => item.length >= 12),
    ),
  ];
  if (!numeros.length) return null;
  const evolution = await checarWhatsappEvolution(numeros);
  if (evolution) return evolution;
  return checarWhatsappMeta(numeros);
}

export function statusWhatsappComApi(
  telefone: string,
  existencia: Map<string, boolean> | null,
): WhatsappHunterStatus {
  const estrutural = classificarWhatsappBrasil(telefone);
  if (estrutural !== "valido" || !existencia) return estrutural;
  const digits = String(telefone || "").replace(/\D/g, "");
  const comDdi = digits.startsWith("55") ? digits : `55${digits}`;
  if (existencia.has(comDdi) && existencia.get(comDdi) === false) return "fixo";
  if (existencia.has(digits) && existencia.get(digits) === false) return "fixo";
  return "valido";
}

export async function enriquecerOportunidadesHunter<
  T extends {
    concorrenteUrl?: string;
    telefoneWhatsapp?: string;
    semSite?: boolean;
  },
>(items: T[]): Promise<
  Array<
    T & {
      siteExpirado: boolean;
      linkVivo: boolean;
      plataformaAtiva: boolean;
      whatsappStatus: WhatsappHunterStatus;
    }
  >
> {
  const urls = items
    .map((item) => String(item.concorrenteUrl || "").trim())
    .filter(Boolean);
  const [vivos, existencia] = await Promise.all([
    checarUrlsVivas(urls),
    checarWhatsappExistencia(items.map((item) => String(item.telefoneWhatsapp || ""))),
  ]);
  return items.map((item) => {
    const url = String(item.concorrenteUrl || "").trim();
    const check = url ? vivos.get(url) : undefined;
    const siteExpirado = Boolean(url && check?.siteExpirado);
    const linkVivo = Boolean(url && !siteExpirado);
    return {
      ...item,
      siteExpirado,
      linkVivo,
      plataformaAtiva: Boolean(
        url && plataformaAtivaHunter(url) && !siteExpirado,
      ),
      whatsappStatus: statusWhatsappComApi(
        String(item.telefoneWhatsapp || ""),
        existencia,
      ),
    };
  });
}

export async function enriquecerRadarClientes<
  T extends {
    telefone?: string;
    websiteAtual?: string | null;
    semSiteProprio?: boolean;
  },
>(items: T[]): Promise<
  Array<
    T & {
      siteExpirado: boolean;
      linkVivo: boolean;
      plataformaAtiva: boolean;
      whatsappStatus: WhatsappHunterStatus;
    }
  >
> {
  const urls = items
    .map((item) => String(item.websiteAtual || "").trim())
    .filter(Boolean);
  const [vivos, existencia] = await Promise.all([
    checarUrlsVivas(urls),
    checarWhatsappExistencia(items.map((item) => String(item.telefone || ""))),
  ]);
  return items.map((item) => {
    const url = String(item.websiteAtual || "").trim();
    const check = url ? vivos.get(url) : undefined;
    const siteExpirado = Boolean(url && check?.siteExpirado);
    const linkVivo = Boolean(url && !siteExpirado);
    return {
      ...item,
      siteExpirado,
      linkVivo,
      plataformaAtiva: Boolean(
        url && plataformaAtivaHunter(url) && !siteExpirado,
      ),
      whatsappStatus: statusWhatsappComApi(String(item.telefone || ""), existencia),
    };
  });
}

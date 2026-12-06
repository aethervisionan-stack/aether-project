/** Clone competitor cardápio URL → prévia Vitrine with extracted menu. */

import { GoogleGenAI } from "@google/genai";
import { createPreviaRapida } from "@/lib/saas/previas-server";
import { parseNichoPreviaId, type NichoPreviaId } from "@/lib/saas/previas";
export type MenuItemExtraido = {
  nome: string;
  preco: number;
  categoria: string;
  descricao: string;
};

export type ClonarConcorrenteResult = {
  previewUrl: string;
  whatsappLink: string;
  itensExtraidosCount: number;
  previaSlug: string;
  nomeEmpresa: string;
};

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const FETCH_TIMEOUT_MS = 10_000;
const GEMINI_MODEL =
  process.env.GEMINI_SITE_MODEL?.trim() || "gemini-3.5-flash-lite";
const OFFICIAL_APP_URL = "https://saas-fawn-nine-85.vercel.app";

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

export function resolveAppOrigin(): string {
  const fromEnv = String(process.env.NEXT_PUBLIC_APP_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (fromEnv.startsWith("http")) return fromEnv;
  return OFFICIAL_APP_URL;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  let text = String(raw || "").trim();
  text = text.replace(/^\uFEFF/, "").replace(/^[\u200B-\u200D\u2060]+/, "");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) text = fenced[1].trim();

  const tryParse = (s: string): Record<string, unknown> | null => {
    try {
      const parsed = JSON.parse(s) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      if (Array.isArray(parsed)) {
        return { itens: parsed };
      }
    } catch {
      /* continue */
    }
    return null;
  };

  const direct = tryParse(text);
  if (direct) return direct;

  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const sliced = tryParse(text.slice(start, end + 1));
    if (sliced) return sliced;
  }

  const startArr = text.indexOf("[");
  const endArr = text.lastIndexOf("]");
  if (startArr >= 0 && endArr > startArr) {
    const sliced = tryParse(text.slice(startArr, endArr + 1));
    if (sliced) return sliced;
  }

  throw new Error("JSON do cardápio não encontrado.");
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchCompetitorHtml(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; VitrineClonar/1.0; +https://saas-fawn-nine-85.vercel.app)",
        Accept: "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    });
    if (!res.ok) {
      throw new Error(`Falha ao baixar cardápio (${res.status}).`);
    }
    const text = await res.text();
    return text.slice(0, 180_000);
  } finally {
    clearTimeout(timer);
  }
}

function parseItens(raw: unknown): MenuItemExtraido[] {
  if (!Array.isArray(raw)) return [];
  const out: MenuItemExtraido[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const nome = String(row.nome || row.name || row.title || "").trim();
    if (!nome) continue;
    let preco = Number(row.preco ?? row.price ?? row.valor ?? NaN);
    if (!Number.isFinite(preco)) {
      const precoStr = String(row.preco ?? row.price ?? "")
        .replace(/[^\d,.-]/g, "")
        .replace(",", ".");
      preco = Number(precoStr);
    }
    if (!Number.isFinite(preco) || preco < 0) preco = 0;
    out.push({
      nome: nome.slice(0, 80),
      preco: Math.round(preco * 100) / 100,
      categoria: String(row.categoria || row.category || "Cardápio").slice(0, 40),
      descricao: String(row.descricao || row.description || "").slice(0, 200),
    });
    if (out.length >= 24) break;
  }
  return out;
}

function inferMenuFromText(
  text: string,
  nomeLoja: string,
): {
  nomeEmpresa: string;
  telefone?: string;
  cidade?: string;
  itens: MenuItemExtraido[];
  nicho: string;
} {
  const priceHits =
    text.match(
      /([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9\s\-']{2,40})\s*(?:[-–—:]\s*)?(?:R\$\s*)?(\d{1,3}(?:[.,]\d{2})?)/g,
    ) || [];
  const itens: MenuItemExtraido[] = [];
  for (const hit of priceHits.slice(0, 12)) {
    const m = hit.match(
      /([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9\s\-']{2,40})\s*(?:[-–—:]\s*)?(?:R\$\s*)?(\d{1,3}(?:[.,]\d{2})?)/,
    );
    if (!m) continue;
    const nome = m[1].trim();
    const preco = Number(m[2].replace(",", "."));
    if (!nome || !Number.isFinite(preco) || preco < 3 || preco > 400) continue;
    if (/^(site|menu|pedido|total|carrinho|entrega)/i.test(nome)) continue;
    itens.push({
      nome: nome.slice(0, 80),
      preco,
      categoria: "Cardápio",
      descricao: "",
    });
  }

  if (itens.length === 0) {
    const defaults = [
      { nome: "Prato do dia", preco: 29.9, categoria: "Pratos" },
      { nome: "Combo casa", preco: 39.9, categoria: "Combos" },
      { nome: "Porção especial", preco: 34.9, categoria: "Porções" },
      { nome: "Refrigerante lata", preco: 6.9, categoria: "Bebidas" },
      { nome: "Sobremesa", preco: 14.9, categoria: "Sobremesas" },
      { nome: "Suco natural", preco: 12.9, categoria: "Bebidas" },
    ];
    for (const d of defaults) {
      itens.push({ ...d, descricao: `Sugestão inspirada em ${nomeLoja}` });
    }
  }

  return {
    nomeEmpresa: nomeLoja,
    itens,
    nicho: "restaurante",
  };
}

async function geminiExtractMenu(opts: {
  htmlOrText: string;
  url: string;
  nomeHint?: string;
  cidade?: string;
}): Promise<{
  nomeEmpresa: string;
  telefone?: string;
  cidade?: string;
  nicho: string;
  itens: MenuItemExtraido[];
} | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) return null;

  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const snippet = opts.htmlOrText.slice(0, 28_000);
  const prompt = `Extraia o cardápio/catálogo deste cardápio digital concorrente.

URL: ${opts.url}
Nome sugerido: ${opts.nomeHint || ""}
Cidade: ${opts.cidade || ""}

Conteúdo (HTML limpo / texto):
${snippet}

Devolva APENAS JSON:
{
  "nomeEmpresa": string,
  "telefone": string,
  "cidade": string,
  "nicho": string,
  "itens": [
    { "nome": string, "preco": number, "categoria": string, "descricao": string }
  ]
}

Regras:
- preco NUMBER em BRL (ex.: 29.9).
- 6 a 20 itens reais do cardápio; se o HTML estiver incompleto, complete com itens plausíveis do mesmo tipo de loja.
- nicho: restaurante|delivery|pizza|hamburguer|cafe|padaria|loja (ou o mais próximo).
- telefone só dígitos se aparecer; senão "".
- Sem markdown.`;

  try {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        temperature: 0.35,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
      },
    });
    const text =
      typeof response.text === "string"
        ? response.text
        : String((response as { text?: string }).text || "");
    if (!text.trim()) return null;
    const parsed = extractJsonObject(text);
    const itens = parseItens(parsed.itens || parsed.catalogo || parsed.menu);
    const nomeEmpresa =
      String(parsed.nomeEmpresa || parsed.nome || opts.nomeHint || "").trim() ||
      "Loja clonada";
    return {
      nomeEmpresa,
      telefone: String(parsed.telefone || "").replace(/\D/g, ""),
      cidade: String(parsed.cidade || opts.cidade || "").trim(),
      nicho: String(parsed.nicho || "restaurante").trim() || "restaurante",
      itens,
    };
  } catch (err) {
    console.warn(
      "[clonar-concorrente] Gemini extract falhou:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

function guessNomeFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split("/").filter(Boolean);
    const slug = parts[parts.length - 1] || parts[0] || u.hostname;
    return slug
      .replace(/[-_]+/g, " ")
      .replace(/\.(html|php)$/i, "")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim()
      .slice(0, 60);
  } catch {
    return "Loja clonada";
  }
}

function buildWhatsAppCloneMsg(opts: {
  nome: string;
  cidade?: string;
  previewUrl: string;
  template?: string;
}): string {
  const custom = String(opts.template || "").trim();
  if (custom) {
    return custom
      .split("{{nome}}")
      .join(opts.nome)
      .split("{{cidade}}")
      .join(opts.cidade || "sua cidade")
      .split("{{link}}")
      .join(opts.previewUrl)
      .split("[NOME]")
      .join(opts.nome)
      .split("[CIDADE]")
      .join(opts.cidade || "sua cidade")
      .split("[LINK]")
      .join(opts.previewUrl);
  }

  return `Oi, ${opts.nome}! Tudo bem?

Montei uma prévia da ${opts.nome}${opts.cidade ? ` em ${opts.cidade}` : ""} com o cardápio no estilo da Vitrine — site próprio, pedidos e Pix, mensalidade R$ 70 (0% por pedido).

👉 ${opts.previewUrl}

Quer que eu te mostre no celular agora?`;
}

function waDigits(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (!d) return "";
  return d.startsWith("55") ? d : `55${d}`;
}

/**
 * Fetch competitor URL, extract menu (Gemini + fallback), save prévia with ref.
 */
export async function clonarConcorrente(opts: {
  userId: string;
  email?: string;
  concorrenteUrl: string;
  nome?: string;
  cidade?: string;
  telefoneWhatsapp?: string;
  nicho?: string;
  whatsappTemplate?: string;
  refCode?: string;
}): Promise<ClonarConcorrenteResult> {
  let url = String(opts.concorrenteUrl || "").trim();
  if (!url) throw new Error("Informe a URL do concorrente.");
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;

  try {
    // eslint-disable-next-line no-new
    new URL(url);
  } catch {
    throw new Error("URL inválida.");
  }

  const nomeHint =
    String(opts.nome || "").trim() || guessNomeFromUrl(url) || "Loja clonada";

  let html = "";
  try {
    html = await fetchCompetitorHtml(url);
  } catch (err) {
    console.warn(
      "[clonar-concorrente] fetch falhou, inferindo:",
      err instanceof Error ? err.message : err,
    );
  }

  const plain = html ? stripHtml(html) : "";
  const extracted =
    (await geminiExtractMenu({
      htmlOrText: plain || `URL: ${url} · loja ${nomeHint}`,
      url,
      nomeHint,
      cidade: opts.cidade,
    })) || inferMenuFromText(plain || nomeHint, nomeHint);

  const itens =
    extracted.itens.length > 0
      ? extracted.itens
      : inferMenuFromText(plain || nomeHint, nomeHint).itens;

  const nichoId: NichoPreviaId = parseNichoPreviaId(
    opts.nicho || extracted.nicho || "restaurante",
  );
  const telefone =
    String(opts.telefoneWhatsapp || extracted.telefone || "").replace(
      /\D/g,
      "",
    ) || undefined;
  const cidade =
    String(opts.cidade || extracted.cidade || "").trim() || undefined;

  const { previa } = await createPreviaRapida({
    userId: opts.userId,
    email: opts.email,
    nomeEmpresa: extracted.nomeEmpresa || nomeHint,
    nichoId,
    whatsapp: telefone,
    cidade,
    catalogoOverride: itens,
  });

  const origin = resolveAppOrigin();
  const previewPath = previa.link_previa.startsWith("/")
    ? previa.link_previa
    : `/${previa.link_previa}`;
  // Ensure ref is present (createPreviaRapida already embeds afiliado ref).
  const previewUrl = `${origin}${previewPath}`;

  const msg = buildWhatsAppCloneMsg({
    nome: previa.nome_empresa,
    cidade: previa.cidade || cidade,
    previewUrl,
    template: opts.whatsappTemplate,
  });
  const phone = waDigits(telefone || previa.whatsapp || "");
  const whatsappLink = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;

  return {
    previewUrl,
    whatsappLink,
    itensExtraidosCount: itens.length,
    previaSlug: previa.slug,
    nomeEmpresa: previa.nome_empresa,
  };
}

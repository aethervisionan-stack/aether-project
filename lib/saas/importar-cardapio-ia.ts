import { GoogleGenAI } from "@google/genai";
import type {
  CardapioImportado,
  MenuImageBox,
} from "@/lib/saas/cardapio-importado";
import {
  getNichePhotoPack,
  matchExactDishPhoto,
} from "@/lib/saas/niche-photos";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MODELS = ["gemini-2.5-flash", "gemini-3.5-flash-lite"] as const;
const MAX_FILES = 5;
const MAX_BASE64_CHARS = 4_500_000;
const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

export type MenuImportFile = {
  base64: string;
  mimeType: string;
  nome?: string;
};

export type MenuImportResult =
  | { ok: true; menu: CardapioImportado; model: string; totalItens: number }
  | { ok: false; error: string; code: string };

function isPlaceholderKey(key: string | undefined | null): boolean {
  const k = String(key || "").trim();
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

function stripDataUrl(input: string, fallbackMime: string): { mime: string; base64: string } {
  const m = input.match(/^data:([^;]+);base64,(.+)$/i);
  if (m) return { mime: m[1].toLowerCase(), base64: m[2].replace(/\s+/g, "") };
  return { mime: fallbackMime, base64: input.replace(/\s+/g, "") };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  let text = String(raw || "").trim();
  text = text.replace(/^\uFEFF/, "");
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) text = fenced[1].trim();
  if (!text.startsWith("{") || !text.endsWith("}")) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) text = text.slice(start, end + 1);
  }
  const parsed = JSON.parse(text) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("JSON inválido");
  }
  return parsed as Record<string, unknown>;
}

function parsePrice(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(Math.max(0, value) * 100) / 100;
  }
  const raw = String(value ?? "")
    .trim()
    .replace(/r\$\s*/i, "")
    .replace(/\s/g, "");
  if (!raw) return 0;
  const normalized = raw.includes(",")
    ? raw.replace(/\./g, "").replace(",", ".")
    : raw;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100) / 100;
}

function clip(value: unknown, max: number): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function fallbackDescricao(nome: string, nicho: string): string {
  const niche = nicho.toLowerCase();
  const service =
    /salao|salão|beleza|unha|barbear|clinic|estetic|pet|serviço|servico/.test(
      niche,
    );
  if (service) {
    return `${nome} com atendimento caprichado, hora combinada e resultado que o cliente percebe na hora.`;
  }
  return `${nome} feito na hora, com sabor de casa e o capricho que faz o cliente pedir de novo.`;
}

function parseImageBox(value: unknown): MenuImageBox | null {
  if (value == null || value === "") return null;
  let nums: number[] = [];
  if (Array.isArray(value) && value.length >= 4) {
    nums = value.slice(0, 4).map((n) => Number(n));
  } else if (typeof value === "object") {
    const box = value as Record<string, unknown>;
    nums = [box.ymin, box.xmin, box.ymax, box.xmax].map((n) => Number(n));
  }
  if (nums.length < 4 || nums.some((n) => !Number.isFinite(n))) return null;
  let [ymin, xmin, ymax, xmax] = nums;
  const maxAbs = Math.max(Math.abs(ymin), Math.abs(xmin), Math.abs(ymax), Math.abs(xmax));
  if (maxAbs <= 1) {
    ymin *= 1000;
    xmin *= 1000;
    ymax *= 1000;
    xmax *= 1000;
  }
  const clamp = (n: number) => Math.min(1000, Math.max(0, Math.round(n)));
  ymin = clamp(ymin);
  xmin = clamp(xmin);
  ymax = clamp(ymax);
  xmax = clamp(xmax);
  if (ymax - ymin < 12 || xmax - xmin < 12) return null;
  return [ymin, xmin, ymax, xmax];
}

function parseArquivoIndex(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(4, Math.floor(n));
}

function photoForItem(
  nome: string,
  nicho: string,
  used: Set<string>,
): string {
  const exact = matchExactDishPhoto(nome, nicho);
  if (exact?.photoUrl && !used.has(exact.photoUrl)) {
    used.add(exact.photoUrl);
    return exact.photoUrl;
  }
  const pack = getNichePhotoPack(nicho);
  const next = pack.items.find(
    (item) => item.photoUrl && !used.has(item.photoUrl),
  );
  if (next?.photoUrl) {
    used.add(next.photoUrl);
    return next.photoUrl;
  }
  return pack.heroUrl;
}

function asRecordArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row) => row && typeof row === "object" && !Array.isArray(row),
  ) as Record<string, unknown>[];
}

function sanitizeMenu(raw: Record<string, unknown>, nicho: string): CardapioImportado {
  const nomeLoja = clip(raw.nomeLoja || raw.nome_loja || raw.loja, 80);
  let groups = asRecordArray(raw.categorias);
  if (groups.length === 0 && Array.isArray(raw.itens)) {
    groups = [{ nome: "Cardápio", itens: raw.itens }];
  }
  const usedPhotos = new Set<string>();
  const categorias: CardapioImportado["categorias"] = [];
  let total = 0;
  for (const group of groups.slice(0, 20)) {
    if (total >= 80) break;
    const nome = clip(group.nome || group.categoria, 48) || "Geral";
    const itens = asRecordArray(group.itens)
      .slice(0, 40)
      .flatMap((item) => {
        if (total >= 80) return [];
        const itemNome = clip(item.nome || item.titulo, 80);
        if (!itemNome) return [];
        const descricaoBruta = clip(item.descricao || item.detalhe, 220);
        const imagemFallback = photoForItem(itemNome, nicho, usedPhotos);
        const adicionais = asRecordArray(item.adicionais)
          .slice(0, 8)
          .flatMap((addon) => {
            const addonNome = clip(addon.nome, 48);
            if (!addonNome) return [];
            return [{ nome: addonNome, preco: parsePrice(addon.preco) }];
          });
        total += 1;
        return [
          {
            nome: itemNome,
            descricao: descricaoBruta || fallbackDescricao(itemNome, nicho),
            preco: parsePrice(item.preco),
            imagemUrl: imagemFallback,
            imagemFallback,
            imageBox: parseImageBox(
              item.imageBox ?? item.image_box ?? item.box_2d ?? item.box2d,
            ),
            arquivoIndex: parseArquivoIndex(
              item.arquivoIndex ?? item.arquivo_index ?? item.imageIndex ?? item.image_index,
            ),
            adicionais,
          },
        ];
      });
    if (!itens.length) continue;
    categorias.push({ nome, itens });
  }
  return { nomeLoja, categorias };
}

function buildPrompt(nicho: string): string {
  return [
    "Você extrai cardápios e tabelas de serviços de fotos, prints e PDFs de negócios brasileiros da marca M Y N.",
    `Nicho informado: ${nicho || "negócio local"}.`,
    "Leia todos os arquivos juntos. Una páginas e prints do mesmo cardápio sem duplicar o mesmo item.",
    "Responda só JSON neste formato:",
    '{"nomeLoja":"","categorias":[{"nome":"","itens":[{"nome":"","descricao":"","preco":0,"imageBox":[0,0,1000,1000],"arquivoIndex":0,"adicionais":[{"nome":"","preco":0}]}]}]}',
    "Regras:",
    "- nomeLoja: nome visível no cabeçalho, logo ou título. String vazia se não aparecer.",
    "- preco em reais, número decimal (32.9), nunca centavos e nunca texto.",
    "- Se o item não tiver descrição escrita, escreva uma descrição curta, apetitosa e comercial, em português do Brasil, com no máximo 160 caracteres. Não invente preço.",
    "- imageBox: se o item tiver uma fotografia ou miniatura visível na imagem, retorne [ymin, xmin, ymax, xmax] com inteiros de 0 a 1000, no padrão box_2d. O retângulo deve fechar só a foto daquele prato ou produto, sem o nome e sem o preço. Se o item for apenas texto, sem foto, retorne null. Não marque logo, ícone, emoji ou faixa decorativa.",
    "- arquivoIndex: índice da imagem enviada em que essa foto aparece. A primeira imagem é 0. Em PDF, imageBox deve ser null.",
    "- adicionais só quando a imagem mostrar complemento, adicional, borda, molho ou extra com ou sem preço. Se não houver, use [].",
    "- Não invente itens que não estejam na imagem ou no PDF.",
    "- Não inclua URLs, markdown nem comentários.",
  ].join("\n");
}

export function readMenuFiles(input: unknown): MenuImportFile[] | { error: string } {
  const rows = Array.isArray(input) ? input : [];
  if (rows.length === 0) return { error: "Envie ao menos uma foto, print ou PDF." };
  if (rows.length > MAX_FILES) {
    return { error: "Envie no máximo 5 arquivos por vez." };
  }
  const files: MenuImportFile[] = [];
  for (const row of rows) {
    const record = (row || {}) as Record<string, unknown>;
    const nome = clip(record.nome, 120);
    const hinted = clip(record.mimeType || record.mime, 80).toLowerCase();
    const stripped = stripDataUrl(String(record.base64 || record.data || ""), hinted || "image/jpeg");
    let mime = stripped.mime || hinted || "image/jpeg";
    if (mime === "image/jpg") mime = "image/jpeg";
    if (nome.toLowerCase().endsWith(".pdf")) mime = "application/pdf";
    if (!ALLOWED_MIME.has(mime)) {
      return { error: "Use fotos (JPG, PNG, WebP) ou PDF." };
    }
    if (!stripped.base64 || stripped.base64.length < 32) {
      return { error: "Um dos arquivos chegou vazio ou inválido." };
    }
    if (stripped.base64.length > MAX_BASE64_CHARS) {
      return { error: "Um arquivo passou de 4 MB. Envie um print mais leve." };
    }
    files.push({ base64: stripped.base64, mimeType: mime, nome });
  }
  return files;
}

export async function extrairCardapio(input: {
  nicho?: string;
  arquivos: MenuImportFile[];
}): Promise<MenuImportResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    return {
      ok: false,
      code: "MISSING_API_KEY",
      error: "A leitura de cardápio está indisponível: configure GEMINI_API_KEY no servidor.",
    };
  }
  const nicho = clip(input.nicho, 60) || "negócio local";
  const ai = new GoogleGenAI({ apiKey: apiKey! });
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: buildPrompt(nicho) }];
  for (const file of input.arquivos) {
    parts.push({ inlineData: { mimeType: file.mimeType, data: file.base64 } });
  }

  let lastError: unknown = null;
  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          temperature: 0.2,
          maxOutputTokens: 16384,
          responseMimeType: "application/json",
        },
      });
      const rawText = typeof response.text === "string" ? response.text.trim() : "";
      if (!rawText) {
        lastError = new Error("empty");
        continue;
      }
      const menu = sanitizeMenu(extractJsonObject(rawText), nicho);
      const totalItens = menu.categorias.reduce((sum, cat) => sum + cat.itens.length, 0);
      if (totalItens === 0) {
        return {
          ok: false,
          code: "EMPTY_MENU",
          error: "Não encontrei itens legíveis nesse arquivo. Tente um print mais nítido.",
        };
      }
      return { ok: true, menu, model, totalItens };
    } catch (err) {
      lastError = err;
    }
  }
  console.error("[importar-cardapio]", lastError);
  return {
    ok: false,
    code: "GEMINI_ERROR",
    error: "Não consegui ler o cardápio agora. Tente de novo em instantes.",
  };
}

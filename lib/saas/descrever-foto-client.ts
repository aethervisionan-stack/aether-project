/** Client helpers: resize photo → base64 → Gemini Vision name/caption. */

const GENERIC_NAMES = new Set(
  [
    "novo item",
    "produto",
    "item sem nome",
    "item",
    "sem nome",
    "produto sem nome",
    "novo produto",
  ].map((s) => s.toLowerCase()),
);

export function isGenericProductName(nome: string | null | undefined): boolean {
  const n = String(nome || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!n) return true;
  return GENERIC_NAMES.has(n);
}

export function shouldFillDescricaoFromIa(
  descricao: string | null | undefined,
): boolean {
  return !String(descricao || "").trim();
}

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler esta imagem."));
    };
    img.src = url;
  });
}

/** Canvas resize max 800px → JPEG base64 (no data: prefix). */
export async function imageFileToJpegBase64Max800(
  file: File | Blob,
  options?: { quality?: number },
): Promise<{ base64: string; mimeType: "image/jpeg"; dataUrl: string }> {
  const img = await loadImage(file);
  const max = 800;
  const scale = Math.max(img.width, img.height) > max
    ? max / Math.max(img.width, img.height)
    : img.width > max
      ? max / img.width
      : 1;
  // Prefer width-capped resize (matches product thumbnails).
  const widthScale = img.width > max ? max / img.width : 1;
  const useScale = widthScale;
  const width = Math.max(1, Math.round(img.width * useScale));
  const height = Math.max(1, Math.round(img.height * useScale));
  void scale;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível.");
  ctx.drawImage(img, 0, 0, width, height);

  const quality = options?.quality ?? 0.82;
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/i, "");
  return { base64, mimeType: "image/jpeg", dataUrl };
}

export type DescreverFotoClientResult = {
  ok: boolean;
  nome?: string;
  descricao?: string;
  error?: string;
};

export async function requestDescreverFoto(opts: {
  imageBase64: string;
  mimeType?: string;
  nicho?: string;
  nomeAtual?: string;
  signal?: AbortSignal;
}): Promise<DescreverFotoClientResult> {
  try {
    const res = await fetch("/api/ia/descrever-foto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: opts.signal,
      body: JSON.stringify({
        imageBase64: opts.imageBase64,
        mimeType: opts.mimeType || "image/jpeg",
        nicho: opts.nicho || undefined,
        nomeAtual: opts.nomeAtual || undefined,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      nome?: string;
      descricao?: string;
      error?: string;
    };
    if (!data?.ok) {
      return {
        ok: false,
        error:
          friendlyIaError(data?.error) ||
          "Não conseguimos sugerir nome agora — você pode digitar à mão.",
      };
    }
    return {
      ok: true,
      nome: String(data.nome || "").trim() || undefined,
      descricao: String(data.descricao || "").trim() || undefined,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, error: "cancelado" };
    }
    return {
      ok: false,
      error:
        "Não conseguimos analisar a foto agora. Sua imagem já foi salva — preencha nome e descrição quando quiser.",
    };
  }
}

function friendlyIaError(raw?: string): string {
  const t = String(raw || "").trim();
  if (!t) return "";
  if (/GEMINI|API_KEY|MISSING|indispon/i.test(t)) {
    return "IA temporariamente indisponível. Sua foto já está no cardápio — edite nome e descrição à mão.";
  }
  if (/JSON|payload|vazia|nome/i.test(t)) {
    return "A IA não entendeu bem esta foto. Tente outra imagem ou digite o nome.";
  }
  return t.length > 120
    ? "Não conseguimos sugerir nome agora — você pode digitar à mão."
    : t;
}

/** Analyze file for name/caption. Never throws — safe for upload flows. */
export async function analyzeProductPhotoSafe(opts: {
  file: File | Blob;
  nicho?: string;
  nomeAtual?: string;
  signal?: AbortSignal;
}): Promise<DescreverFotoClientResult> {
  try {
    const { base64, mimeType } = await imageFileToJpegBase64Max800(opts.file);
    return requestDescreverFoto({
      imageBase64: base64,
      mimeType,
      nicho: opts.nicho,
      nomeAtual: opts.nomeAtual,
      signal: opts.signal,
    });
  } catch {
    return {
      ok: false,
      error:
        "Não conseguimos preparar a foto para a IA. Sua imagem já foi salva — preencha nome e descrição à mão.",
    };
  }
}

export const IA_ANALISANDO_LABEL = "IA analisando sua foto...";

export const IA_GERAR_BOTAO_LABEL = "Gerar nome e descrição com IA";

/** Fila do plano gratuito. A chave nova pode não ter todos; a lista da API decide. */
export const HUNTER_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3-flash-preview",
] as const;

const SKIP_MODEL = /tts|image|audio|embedding/i;

export function orderHunterModels(names: string[]): string[] {
  const ids = [
    ...new Set(
      names
        .map((name) => name.replace(/^models\//, "").trim())
        .filter((id) => id && !SKIP_MODEL.test(id)),
    ),
  ];
  const flash = ids.filter((id) => /flash/i.test(id));
  const preferred = HUNTER_GEMINI_MODELS.filter((id) => flash.includes(id));
  const lite = flash.filter(
    (id) =>
      /flash-lite/i.test(id) &&
      !preferred.includes(id as (typeof HUNTER_GEMINI_MODELS)[number]),
  );
  const otherFlash = flash.filter(
    (id) =>
      !preferred.includes(id as (typeof HUNTER_GEMINI_MODELS)[number]) &&
      !lite.includes(id),
  );
  const rest = ids.filter((id) => !flash.includes(id));
  return [...preferred, ...lite, ...otherFlash, ...rest];
}

type ListedModel = {
  name?: string;
  supportedGenerationMethods?: string[];
};

/** Modelos generateContent desta chave, Flash primeiro. Não devolve a chave. */
export async function listAffiliateGeminiModels(
  plain: string,
): Promise<
  { ok: true; models: string[] } | { ok: false; status: number; reason: string }
> {
  const key = plain.trim();
  const names: string[] = [];
  let pageToken = "";
  for (let page = 0; page < 2; page += 1) {
    const url = new URL(
      "https://generativelanguage.googleapis.com/v1beta/models",
    );
    url.searchParams.set("key", key);
    url.searchParams.set("pageSize", "100");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    } catch {
      return { ok: false, status: 0, reason: "GEMINI_NETWORK" };
    }
    const raw = await res.text();
    if (!res.ok) {
      const safe = raw.replace(/AIza[A-Za-z0-9_-]+/g, "[chave]");
      let reason = String(res.status);
      try {
        const data = JSON.parse(safe) as {
          error?: { status?: string; message?: string };
        };
        const name = data.error?.status || reason;
        const message = String(data.error?.message || "").slice(0, 180);
        reason = message ? `${name}: ${message}` : name;
      } catch {
        reason = safe.slice(0, 180) || reason;
      }
      return { ok: false, status: res.status, reason };
    }
    let data: { models?: ListedModel[]; nextPageToken?: string };
    try {
      data = JSON.parse(raw) as {
        models?: ListedModel[];
        nextPageToken?: string;
      };
    } catch {
      return { ok: false, status: 502, reason: "lista de modelos ilegível" };
    }
    for (const model of data.models || []) {
      const methods = model.supportedGenerationMethods || [];
      if (!methods.includes("generateContent")) continue;
      if (model.name) names.push(model.name);
    }
    pageToken = String(data.nextPageToken || "");
    if (!pageToken) break;
  }
  return { ok: true, models: orderHunterModels(names) };
}

import type { HunterPaisCode } from "@/lib/saas/hunter-concorrencia";

const MODELOS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"] as const;

export function analiseTemplate(plataforma: string, pais: HunterPaisCode): string {
  const nome = plataforma || "Site Concorrente";
  if (pais === "ES" || pais === "MX") {
    return `Usa ${nome} — oportunidad de migrar a una vitrina 4K M Y N con Pix directo y R$ 70/mes con 30 días gratis`;
  }
  if (pais === "US") {
    return `Uses ${nome} — chance to move to an M Y N 4K storefront with direct payout and R$ 70/month after 30 free days`;
  }
  return `Usa ${nome} — oportunidade de migrar para vitrine 4K M Y N com Pix direto e R$ 70/mês com 30 dias grátis`;
}

function idioma(pais: HunterPaisCode): string {
  if (pais === "ES" || pais === "MX") return "espanhol";
  if (pais === "US") return "inglês";
  return "português";
}

type LojaFrase = { nome: string; plataforma: string; cidade: string; url: string };

/** Uma chamada de texto, sem googleSearch. Qualquer falha devolve mapa vazio. */
export async function frasesComerciais(opts: {
  apiKey: string;
  pais: HunterPaisCode;
  lojas: LojaFrase[];
}): Promise<Map<string, string>> {
  const vazio = new Map<string, string>();
  const key = opts.apiKey.trim();
  if (!key || opts.lojas.length === 0) return vazio;
  const lista = opts.lojas.slice(0, 25).map((loja) => ({
    url: loja.url,
    nome: loja.nome,
    plataforma: loja.plataforma,
    cidade: loja.cidade,
  }));
  const prompt = `Escreva uma frase curta de abordagem comercial em ${idioma(opts.pais)} para cada loja.
Não use busca na web. Não invente telefone.
Cada frase cita a plataforma e convida a migrar para a vitrine M Y N (R$ 70/mês, 30 dias grátis).
Responda APENAS um JSON array: [{"url":"","analise_ia":""}]
Lojas:
${JSON.stringify(lista)}`;

  for (const model of MODELOS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 2048 },
        }),
      });
      const raw = await res.text();
      if (!res.ok) {
        const safe = raw.replace(/AIza[A-Za-z0-9_-]+/g, "[chave]").slice(0, 180);
        console.error("[Modo Hunter]", model, res.status, safe);
        const modelMissing =
          res.status === 404 ||
          /not found|not available|unknown model|is not supported/i.test(safe);
        if (modelMissing) continue;
        return vazio;
      }
      const payload = JSON.parse(raw) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = (payload.candidates || [])
        .flatMap((item) => item.content?.parts || [])
        .map((part) => part.text || "")
        .join("\n");
      const match = text.match(/\[[\s\S]*\]/);
      if (!match) return vazio;
      const rows = JSON.parse(match[0]) as unknown;
      if (!Array.isArray(rows)) return vazio;
      const frases = new Map<string, string>();
      rows.forEach((row, index) => {
        if (!row || typeof row !== "object") return;
        const record = row as { url?: string; analise_ia?: string };
        const frase = String(record.analise_ia || "").trim().slice(0, 280);
        if (!frase) return;
        const alvo = String(record.url || lista[index]?.url || "").trim();
        if (alvo) frases.set(alvo, frase);
      });
      return frases;
    } catch (err) {
      console.error("[Modo Hunter]", model, err instanceof Error ? err.name : "falha");
    }
  }
  return vazio;
}

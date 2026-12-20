/**
 * Completa telefone/WhatsApp e cardápio de lojas reais via busca pública.
 * Usado quando o mapa aberto devolve o nome, mas sem contato.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function fold(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function extrairTelefoneBr(texto: string): string {
  const blob = String(texto || "");
  const matches = blob.match(
    /(?:\+?55\s*)?(?:\(?\d{2}\)?\s*)?(?:9\d{4}|\d{4})[-\s]?\d{4}/g,
  );
  if (!matches) return "";
  for (const raw of matches) {
    let digits = raw.replace(/\D/g, "");
    if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
    if (digits.length === 11 && digits[2] === "9") return `55${digits}`;
    if (digits.length === 10) return `55${digits}`;
  }
  return "";
}

function extrairUrlCardapio(texto: string): string {
  const hits = String(texto || "").match(
    /https?:\/\/(?:[\w-]+\.)?(?:anota\.ai|goomer\.app|goomer\.com\.br|cardapioweb\.com|menudino\.com|olaclick\.com|olaclick\.app|ifood\.com\.br|instagram\.com|linktr\.ee)[^\s"'<>]*/gi,
  );
  return hits?.[0]?.replace(/[),.;]+$/, "") || "";
}

async function buscarHtml(consulta: string): Promise<string> {
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(consulta)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) return "";
  return res.text();
}

async function mapPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      await worker(items[idx]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(concurrency, items.length || 1)) }, () =>
      run(),
    ),
  );
}

export async function enriquecerContatosHunter<
  T extends {
    nome: string;
    cidade: string;
    telefoneWhatsapp?: string;
    concorrenteUrl?: string;
    semSite?: boolean;
  },
>(items: T[], limite = 40): Promise<T[]> {
  const inicio = Date.now();
  const alvo = items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      const tel = String(item.telefoneWhatsapp || "").replace(/\D/g, "");
      const url = String(item.concorrenteUrl || "").trim();
      return tel.length < 10 || !url;
    })
    .slice(0, limite);

  await mapPool(alvo, 6, async ({ item }) => {
    if (Date.now() - inicio > 14000) return;
    try {
      const html = await buscarHtml(
        `${item.nome} ${item.cidade} whatsapp cardápio telefone`,
      );
      if (!html) return;
      const texto = `${html} ${fold(html)}`;
      if (String(item.telefoneWhatsapp || "").replace(/\D/g, "").length < 10) {
        const tel = extrairTelefoneBr(html);
        if (tel) item.telefoneWhatsapp = tel;
      }
      if (!String(item.concorrenteUrl || "").trim()) {
        const url = extrairUrlCardapio(texto);
        if (url) {
          item.concorrenteUrl = url;
          item.semSite = false;
        }
      }
    } catch {
      /* keep original lead */
    }
  });
  return items;
}

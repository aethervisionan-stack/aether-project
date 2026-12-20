/**
 * Coleta lojas reais com telefone e cardápio a partir de páginas públicas
 * do Restaurant Guru, quando a Places API não está configurada.
 */

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export type LojaGuru = {
  nome: string;
  url: string;
  telefone: string;
  endereco: string;
  cidade: string;
};

function fold(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function slugCidade(cidade: string): string {
  return fold(cidade)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1))
    .join("-");
}

function nichoPizza(nicho: string): boolean {
  return /pizza/i.test(nicho);
}

function nichoBurger(nicho: string): boolean {
  return /hambur|burger|lanche/i.test(nicho);
}

function decodeHtml(value: string): string {
  return value
    .replace(/\\u([\dA-Fa-f]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .trim();
}

async function pagina(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return "";
  return res.text();
}

function linksDaLista(html: string, cidadeSlug: string): string[] {
  const cidade = fold(cidadeSlug);
  const hrefs = [
    ...html.matchAll(/href="(https:\/\/restaurantguru\.com\.br\/[A-Za-z0-9._-]+)"/g),
  ].map((m) => m[1]);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const href of hrefs) {
    const path = href.replace("https://restaurantguru.com.br/", "");
    const pathFold = fold(path);
    if (!pathFold.includes(cidade)) continue;
    if (pathFold === cidade || /\/\d+$/.test(path)) continue;
    if (/^(pizza|hamburger|fast-food)-/i.test(path)) continue;
    if (seen.has(href)) continue;
    seen.add(href);
    out.push(href);
  }
  return out;
}

function jsonRestaurant(html: string): Record<string, unknown> | null {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block[1]) as Record<string, unknown>;
      if (String(parsed["@type"] || "") === "Restaurant") return parsed;
    } catch {
      /* next block */
    }
  }
  return null;
}

function telefoneDaPagina(html: string, ld: Record<string, unknown> | null): string {
  const fromLd = String(ld?.telephone || "").replace(/\D/g, "");
  if (fromLd.length >= 10) return fromLd;
  const tel = html.match(/tel:\+?(\d{10,15})/i);
  return tel?.[1] || "";
}

function urlDaPagina(html: string, ld: Record<string, unknown> | null): string {
  const same = Array.isArray(ld?.sameAs) ? ld.sameAs.map((item) => String(item || "")) : [];
  const prefer =
    same.find((item) =>
      /instagram\.com|anota\.ai|goomer|cardapioweb|ifood|menudino|olaclick|linktr\.ee/i.test(item),
    ) ||
    same.find(
      (item) =>
        /^https?:/i.test(item) &&
        !/restaurantguru|facebook\.com|tripadvisor|wa\.me|whatsapp\.com/i.test(item),
    );
  if (prefer) return prefer;
  const insta = html.match(/https?:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9._]+\/?/i);
  return insta?.[0] || "";
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      out[idx] = await worker(items[idx]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.max(1, Math.min(concurrency, items.length || 1)) }, () => run()),
  );
  return out;
}

export async function buscarLojasRestaurantGuru(
  cidade: string,
  nicho: string,
  limite = 60,
): Promise<LojaGuru[]> {
  const slug = slugCidade(cidade);
  if (slug.length < 2) return [];
  const listas: string[] = [];
  if (nichoPizza(nicho)) {
    listas.push(
      `https://restaurantguru.com.br/pizza-${slug}-c97`,
      `https://restaurantguru.com.br/pizza-${slug}-c97/2`,
      `https://restaurantguru.com.br/pizza-${slug}-c97/3`,
      `https://restaurantguru.com.br/pizza-${slug}-c97/4`,
      `https://restaurantguru.com.br/pizza-${slug}-c97/5`,
    );
  }
  listas.push(
    `https://restaurantguru.com.br/${slug}`,
    `https://restaurantguru.com.br/${slug}/2`,
    `https://restaurantguru.com.br/${slug}/3`,
    `https://restaurantguru.com.br/${slug}/4`,
    `https://restaurantguru.com.br/${slug}/5`,
  );

  const htmls = await Promise.all(listas.map((url) => pagina(url).catch(() => "")));
  const links: string[] = [];
  const seen = new Set<string>();
  for (const html of htmls) {
    for (const href of linksDaLista(html, slug)) {
      if (seen.has(href)) continue;
      seen.add(href);
      links.push(href);
    }
  }

  const detalhes = await mapPool(links.slice(0, 80), 8, async (href) => {
    try {
      const html = await pagina(href);
      if (!html) return null;
      const ld = jsonRestaurant(html);
      const nome = decodeHtml(String(ld?.name || "")) || decodeHtml(href.split("/").pop() || "");
      const enderecoObj =
        ld?.address && typeof ld.address === "object"
          ? (ld.address as { streetAddress?: string })
          : null;
      return {
        nome: nome.slice(0, 180),
        url: urlDaPagina(html, ld),
        telefone: telefoneDaPagina(html, ld),
        endereco: decodeHtml(String(enderecoObj?.streetAddress || "")),
        cidade,
      } satisfies LojaGuru;
    } catch {
      return null;
    }
  });

  const lojas = detalhes.filter((item): item is LojaGuru => Boolean(item && item.nome.length >= 2));
  const ranked = [...lojas].sort((a, b) => {
    const score = (item: LojaGuru) => {
      const blob = `${item.nome} ${item.url}`;
      if (nichoPizza(nicho) && /pizza/i.test(blob)) return 3;
      if (nichoBurger(nicho) && /burger|hamburg|lanche/i.test(blob)) return 3;
      if (item.telefone) return 2;
      return 1;
    };
    return score(b) - score(a);
  });
  return ranked.slice(0, limite);
}

/** Sanitize domain slug: strip accents/spaces/invalid chars. */
export function sanitizeDomainSlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\.com\.br$/i, "")
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

const GENERIC_TOKENS = new Set([
  "empresa",
  "negocio",
  "loja",
  "site",
  "minhaloja",
  "meunegocio",
  "minhaempresa",
  "comercio",
  "servicos",
  "oficial",
  "brasil",
  "store",
  "shop",
]);

export function looksGenericDomain(slug: string, nomeEmpresa?: string): boolean {
  const s = sanitizeDomainSlug(slug);
  if (!s) return true;
  if (s.length < 4) return true;
  if (GENERIC_TOKENS.has(s)) return true;
  if (/^(empresa|loja|site|negocio)\d*$/i.test(s)) return true;

  if (nomeEmpresa) {
    const brand = sanitizeDomainSlug(nomeEmpresa);
    if (brand && (s === "empresa" || s === brand.slice(0, 3))) return true;
  }
  return false;
}

/** Suggest stronger .com.br variations when the slug looks weak/generic. */
export function suggestDomainVariations(
  slug: string,
  nomeEmpresa: string,
  cidade: string,
): string[] {
  const brand = sanitizeDomainSlug(nomeEmpresa) || sanitizeDomainSlug(slug);
  const city = sanitizeDomainSlug(cidade.split(",")[0] || "");
  const base = brand || sanitizeDomainSlug(slug) || "suaempresa";

  const ideas = [
    base,
    `${base}oficial`,
    city ? `${base}${city}` : "",
    `${base}br`,
    city ? `${base}em${city}` : "",
    `studio${base}`,
  ]
    .map(sanitizeDomainSlug)
    .filter(Boolean);

  return Array.from(new Set(ideas))
    .filter((d) => d !== sanitizeDomainSlug(slug))
    .slice(0, 4);
}

export const RESERVED_STORE_SLUGS = [
  "admin",
  "api",
  "login",
  "painel",
  "parceiros",
  "entregador",
  "suporte",
  "seguranca",
  "pix",
  "banco",
  "stripe",
  "asaas",
  "whatsapp",
  "meta",
  "google",
  "www",
  "app",
  "checkout",
  "privacidade",
  "termos",
  "exclusao-de-dados",
] as const;

const RESERVED = new Set<string>(RESERVED_STORE_SLUGS);

export function normalizeStoreSlug(raw: string): string {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

export function isReservedStoreSlug(raw: string): boolean {
  const slug = normalizeStoreSlug(raw);
  if (!slug) return false;
  if (RESERVED.has(slug)) return true;
  const parts = slug.split("-").filter(Boolean);
  return parts.some((part) => RESERVED.has(part));
}

export function storeSlugError(raw: string): string | null {
  const slug = normalizeStoreSlug(raw);
  if (!/^[a-z0-9-]+$/.test(slug) || slug.length < 3 || slug.length > 50) {
    return "O endereço da loja precisa ter de 3 a 50 caracteres, só letras, números e hífen.";
  }
  if (isReservedStoreSlug(slug)) {
    return `O endereço “${slug}” é reservado. Escolha outro nome para a loja.`;
  }
  return null;
}

export function assertSafeStoreSlug(raw: string): string {
  const error = storeSlugError(raw);
  if (error) throw new Error(error);
  return normalizeStoreSlug(raw);
}

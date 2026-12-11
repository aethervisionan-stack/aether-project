/** Local sanitize — keep independent of domain.ts to avoid circular imports. */
function sanitizeSlug(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 48);
}

/**
 * Reserved / sensitive slugs blocked for stores, prévias and subdomains
 * (anti-phishing / brand impersonation).
 */
export const RESERVED_SENSITIVE_SLUGS = [
  "admin",
  "suporte",
  "myn",
  "mystore",
  "mynewstore",
  "stripe",
  "pix",
  "banco",
  "gov",
  "pagamento",
  "pagamentos",
  "seguranca",
  "oficial",
  "vercel",
  "www",
  "app",
  "api",
  "painel",
  "parceiros",
  "loja",
  "login",
  "checkout",
  "webhook",
  "webhooks",
  "root",
  "security",
  "support",
  "help",
  "conta",
  "billing",
  "finance",
  "financeiro",
] as const;

/** Tokens that also block prefixed variants (admin-*, pix-*, gov-*). */
const PHISHING_PREFIX_TOKENS = new Set(
  [
    "admin",
    "suporte",
    "myn",
    "mystore",
    "mynewstore",
    "stripe",
    "pix",
    "banco",
    "gov",
    "pagamento",
    "pagamentos",
    "seguranca",
    "oficial",
    "vercel",
    "login",
    "checkout",
    "webhook",
    "webhooks",
    "security",
    "support",
    "billing",
    "financeiro",
  ].map((s) => sanitizeSlug(s)),
);

const RESERVED_SET = new Set(
  RESERVED_SENSITIVE_SLUGS.map((s) => sanitizeSlug(s)).filter(Boolean),
);

export function isReservedSensitiveSlug(slugRaw: string): boolean {
  const slug = sanitizeSlug(slugRaw);
  if (!slug) return false;
  if (RESERVED_SET.has(slug)) return true;

  const hyphenated = String(slugRaw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/(^-|-$)/g, "");

  for (const reserved of PHISHING_PREFIX_TOKENS) {
    if (
      hyphenated === reserved ||
      hyphenated.startsWith(`${reserved}-`) ||
      hyphenated.endsWith(`-${reserved}`) ||
      hyphenated.includes(`-${reserved}-`)
    ) {
      return true;
    }
  }
  return false;
}

export function reservedSlugErrorMessage(slugRaw: string): string {
  const slug = sanitizeSlug(slugRaw) || String(slugRaw || "").trim();
  return `O endereço “${slug}” é reservado ou sensível (anti-phishing). Escolha outro nome para a loja.`;
}

/** Returns a safe alternative when the preferred slug is blocked. */
export function nextSafeStoreSlug(
  preferredRaw: string,
  fallback = "negocio",
): string {
  const preferred = sanitizeSlug(preferredRaw);
  if (preferred && !isReservedSensitiveSlug(preferredRaw)) return preferred;
  const baseRaw = sanitizeSlug(fallback) || "negocio";
  const safeBase = isReservedSensitiveSlug(baseRaw) ? "negocio" : baseRaw;
  const alphabet = "abcdefghijklmnopqrstuvwxyz23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  const candidate = `${safeBase}${suffix}`;
  return isReservedSensitiveSlug(candidate) ? `negocio${suffix}` : candidate;
}

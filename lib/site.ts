/**
 * Official production host (apex). Never a dead alias (saas-az5i / saas-77iq).
 * Also allowed: saas-fawn-nine-85.vercel.app via NEXT_PUBLIC_*, localhost:3010 / :3000.
 */
export const OFFICIAL_APP_URL = "https://mynewstore.com.br";

/** Retired / non-canonical Vercel project aliases that return DEPLOYMENT_NOT_FOUND. */
const DEAD_VERCEL_HOST_RE =
  /(?:^|\.)(saas-az5i|saas-77iq|saas-novo|aether-project-eight)(?:\.vercel\.app)?$/i;

export function isLocalHostUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.hostname === "localhost" ||
      u.hostname === "127.0.0.1" ||
      u.hostname === "0.0.0.0" ||
      u.hostname.endsWith(".local")
    );
  } catch {
    return /localhost|127\.0\.0\.1/i.test(url);
  }
}

export function isDeadVercelAppUrl(url: string): boolean {
  try {
    return DEAD_VERCEL_HOST_RE.test(new URL(url).hostname);
  } catch {
    return DEAD_VERCEL_HOST_RE.test(url);
  }
}

/** Public https host suitable for canonical / share URLs (not localhost, not dead aliases). */
export function isUsablePublicAppUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (isLocalHostUrl(url) || isDeadVercelAppUrl(url)) return false;
    return Boolean(u.hostname);
  } catch {
    return false;
  }
}

function resolveSiteUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (explicit) {
    const cleaned = explicit.replace(/\/$/, "");
    // Local docs/dev may set http://localhost:3010 — keep that for local metadata.
    if (isLocalHostUrl(cleaned)) return cleaned;
    if (isUsablePublicAppUrl(cleaned)) return cleaned;
    // Bad/dead NEXT_PUBLIC_* must not poison canonical URLs (DEPLOYMENT_NOT_FOUND).
  }
  // Preview deployments may use the ephemeral host for OG/canonical.
  if (process.env.VERCEL_ENV === "preview") {
    const vercel = process.env.VERCEL_URL?.trim();
    if (vercel) {
      const host = vercel.startsWith("http") ? vercel : `https://${vercel}`;
      const cleaned = host.replace(/\/$/, "");
      if (isUsablePublicAppUrl(cleaned) || cleaned.includes(".vercel.app")) {
        return cleaned;
      }
    }
  }
  // Production / unset: stable alias only — never raw VERCEL_URL (dies with the deploy).
  return OFFICIAL_APP_URL;
}

export const SITE_URL = resolveSiteUrl();

/** Root / MyNewStore SaaS brand (home, afiliados, sitemap). */
export const SITE_NAME = "MyNewStore";
export const SITE_TITLE =
  "MyNewStore — Crie seu Site ou Loja Delivery com IA em 2 Minutos (0% de Comissão)";
export const SITE_DESCRIPTION =
  "Plataforma brasileira com Inteligência Artificial que cria sites profissionais e lojas delivery com Pix direto na conta, pedidos no WhatsApp, zero comissão de 27% e domínio .com.br incluso.";

export const SITE_KEYWORDS = [
  "plataforma para criar site",
  "criar loja virtual com ia",
  "cardápio digital sem taxa",
  "alternativa ao ifood",
  "plataforma de renda online",
  "programa de afiliados pix",
  "mystore",
  "mynewstore",
] as const;

export const AFILIADOS_TITLE =
  "MyNewStore Partners — 100% do lucro da implantação + R$ 20/mês eternos";
export const AFILIADOS_DESCRIPTION =
  "Plataforma de renda online para parceiros: monte prévias para comércios locais com IA, fique com 100% do lucro da implantação e R$ 20/mês eternos por loja ativa.";

/** Legacy /aether route metadata — redirects brand voice to MyNewStore SaaS. */
export const AETHER_SITE_NAME = SITE_NAME;
export const AETHER_SITE_TITLE = SITE_TITLE;
export const AETHER_SITE_DESCRIPTION = SITE_DESCRIPTION;

export const PHANTOM_DOWNLOAD = "https://phantom.app/download";
export const BACKPACK_DOWNLOAD = "https://www.backpack.app/";

export type WalletBrand = "phantom" | "backpack";
export type WalletSessionAction = "modal" | "wallet-app" | "download";

export function hasInjectedSolanaWallet(): boolean {
  if (typeof window === "undefined") return false;
  const injected = window as Window & {
    solana?: { isPhantom?: boolean };
    phantom?: { solana?: unknown };
    backpack?: unknown;
  };
  return Boolean(
    injected.phantom?.solana ||
      injected.solana?.isPhantom ||
      injected.solana ||
      injected.backpack,
  );
}

export function isMobileSolanaClient(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iPadOs =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /Android|iPhone|iPad|iPod/i.test(ua) || iPadOs;
}

function currentPageHref(href?: string): string {
  return (
    href ?? (typeof window !== "undefined" ? window.location.href : SITE_URL)
  );
}

export function phantomUniversalBrowseUrl(href?: string): string {
  const encoded = encodeURIComponent(currentPageHref(href));
  return `https://phantom.app/ul/browse/${encoded}?ref=${encoded}`;
}

export function backpackUniversalBrowseUrl(href?: string): string {
  const encoded = encodeURIComponent(currentPageHref(href));
  return `https://backpack.app/ul/v1/browse/${encoded}?ref=${encoded}`;
}

export function requestWalletSession(
  openModal?: () => void,
  preferred: WalletBrand = "phantom",
): WalletSessionAction {
  if (hasInjectedSolanaWallet()) {
    openModal?.();
    return "modal";
  }

  if (isMobileSolanaClient()) {
    const deepLink =
      preferred === "backpack"
        ? backpackUniversalBrowseUrl()
        : phantomUniversalBrowseUrl();
    window.location.assign(deepLink);
    return "wallet-app";
  }

  const installUrl =
    preferred === "backpack" ? BACKPACK_DOWNLOAD : PHANTOM_DOWNLOAD;
  const popup = window.open(installUrl, "_blank", "noopener,noreferrer");
  if (!popup) {
    window.location.assign(installUrl);
    return "download";
  }
  openModal?.();
  return "download";
}

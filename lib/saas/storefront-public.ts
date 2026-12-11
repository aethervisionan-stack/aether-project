import {
  platformStorefrontUrl,
  sanitizeDomainSlug,
  storefrontSlugFromDominio,
} from "@/lib/saas/domain";

/** Apex used when the clean /loja/{slug} path is the public address. */
export const OFFICIAL_STORE_ORIGIN = "https://www.mynewstore.com.br";

export const WELCOME_LOJA_ATIVA =
  "🎉 Sua loja oficial está ativa! Agora conclua a conexão bancária abaixo para começar a receber automaticamente.";

export const STRIPE_CONNECT_VERIFIED_BADGE =
  "✅ CONTA BANCÁRIA CONECTADA E VERIFICADA";

export const STRIPE_CONNECT_VERIFIED_TITLE =
  "Recebimento automático via Stripe Connect ativo";

export const STRIPE_CONNECT_VERIFIED_BODY =
  "Sua conta bancária foi validada com segurança internacional. Todas as vendas online da sua loja caem automaticamente na sua conta com 0% de comissão da M Y N.";

/** Paid activation is the only signal that the public page is a live store. */
export function isOfficialPublishedStore(
  statusPagamento: string | null | undefined,
): boolean {
  return String(statusPagamento || "").trim().toLowerCase() === "ativo";
}

/**
 * Preview chrome (sticky bar, device simulator, economy simulator, edit FAB,
 * terms, publish CTA) stays on unpaid prévias and disappears on a live store.
 */
export function publicStorefrontChrome(
  statusPagamento: string | null | undefined,
): {
  official: boolean;
  showPreviewBar: boolean;
  showDeviceSimulator: boolean;
  showEconomiaSimulator: boolean;
  showEditFab: boolean;
  showTerms: boolean;
  showPublishCta: boolean;
} {
  const official = isOfficialPublishedStore(statusPagamento);
  return {
    official,
    showPreviewBar: !official,
    showDeviceSimulator: !official,
    showEconomiaSimulator: !official,
    showEditFab: !official,
    showTerms: !official,
    showPublishCta: !official,
  };
}

function dominioHost(dominio: string | null | undefined): string {
  return String(dominio || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
}

function isPlatformHost(host: string): boolean {
  return (
    host.endsWith(".mynewstore.com.br") ||
    host.endsWith(".vitrineapp.com.br") ||
    host === "mynewstore.com.br" ||
    host === "www.mynewstore.com.br" ||
    host === "vitrineapp.com.br" ||
    host === "www.vitrineapp.com.br"
  );
}

/**
 * Clean customer URL. Never /previa or /preview.
 * Own domain when that is the active address; otherwise the free subdomain
 * (which the edge rewrites to the same /loja page).
 */
export function officialCustomerStoreUrl(opts: {
  slug?: string | null;
  dominio?: string | null;
  tipoDominio?: string | null;
  origin?: string | null;
}): string {
  const origin = String(opts.origin || OFFICIAL_STORE_ORIGIN).replace(
    /\/$/,
    "",
  );
  const host = dominioHost(opts.dominio);
  const slug =
    sanitizeDomainSlug(String(opts.slug || "")) ||
    storefrontSlugFromDominio(host);
  const tipo = String(opts.tipoDominio || "");
  const platform = isPlatformHost(host);

  if (
    tipo === "dominio_proprio" &&
    host &&
    !platform &&
    host.includes(".")
  ) {
    return `https://${host}`;
  }

  if (slug && (tipo === "subdominio_gratis" || platform || !tipo)) {
    const sub = platformStorefrontUrl(slug);
    if (sub) return sub;
  }

  if (slug) return `${origin}/loja/${encodeURIComponent(slug)}`;
  return "";
}

export function customerStoreUrlIsClean(url: string): boolean {
  return !/\/previa\/|\/preview\//i.test(url);
}

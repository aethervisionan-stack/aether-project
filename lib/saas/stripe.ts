import Stripe from "stripe";

let stripe: Stripe | null = null;

export function getStripe(): Stripe {
  const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
  if (
    !key ||
    key.includes("sua_chave") ||
    key === "sk_test_xxx" ||
    key.startsWith("sk_test_xxx")
  ) {
    throw new Error(
      "Configure STRIPE_SECRET_KEY no .env.local (chave secreta do Stripe).",
    );
  }
  if (!stripe) {
    stripe = new Stripe(key, {
      // Matches stripe@23 default; keep in sync when upgrading the SDK.
      apiVersion: "2026-11-18.endive",
      typescript: true,
    });
  }
  return stripe;
}

/**
 * Canonical public origin for Stripe redirects / auth.
 * Prefers the incoming request host (localhost:3010 or Vercel), then env.
 */
export function appBaseUrl(request?: Request): string {
  if (request) {
    try {
      const origin = new URL(request.url).origin;
      if (origin && /^https?:\/\//i.test(origin)) {
        return origin.replace(/\/$/, "");
      }
    } catch {
      /* ignore */
    }
  }
  const vercel = String(process.env.VERCEL_URL || "").trim();
  if (vercel) {
    const host = vercel.replace(/^https?:\/\//i, "").replace(/\/$/, "");
    return `https://${host}`;
  }
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3010"
  ).replace(/\/$/, "");
}

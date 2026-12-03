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

export function appBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "http://localhost:3010"
  ).replace(/\/$/, "");
}

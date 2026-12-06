/**
 * Live Stripe smoke: create (then expire) subscription Checkout sessions
 * for free (recurring only) and paid (recurring + R$50 one-time) paths.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";
import { resolveAffiliateCustomPricing } from "../lib/saas/afiliados.ts";

function loadEnv() {
  for (const f of [".env.local", ".env"]) {
    const p = resolve(process.cwd(), f);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m) continue;
      const k = m[1].trim();
      let v = m[2].trim().replace(/^['"]|['"]$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

loadEnv();
const key = String(process.env.STRIPE_SECRET_KEY || "").trim();
if (!key || /placeholder|xxx|sua_/i.test(key)) {
  console.error("SMOKE_STRIPE_SKIP no usable STRIPE_SECRET_KEY");
  process.exit(0);
}

const stripe = new Stripe(key, { apiVersion: "2025-02-24.acacia" });

async function createSession(domainType, customMonthlyPrice) {
  const pricing = resolveAffiliateCustomPricing({
    domainType,
    customMonthlyPrice,
  });
  const monthly = {
    quantity: 1,
    price_data: {
      currency: "brl",
      unit_amount: pricing.monthlyCentavos,
      recurring: { interval: "month" },
      product_data: {
        name: `Smoke mensalidade ${pricing.customMonthlyPrice}`,
      },
    },
  };
  const line_items =
    pricing.domainType === "paid"
      ? [
          {
            quantity: 1,
            price_data: {
              currency: "brl",
              unit_amount: pricing.domainFeeCentavos,
              product_data: { name: "Smoke taxa domínio R$50" },
            },
          },
          monthly,
        ]
      : [monthly];

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    locale: "pt-BR",
    allowed_payment_method_types: ["card"],
    line_items,
    metadata: {
      smoke: "custom-pricing",
      ref_code: "SMOKE-TEST",
      domain_type: pricing.domainType,
      affiliate_monthly_profit: String(pricing.affiliateMonthlyProfit),
      custom_monthly_price: String(pricing.customMonthlyPrice),
    },
    subscription_data: {
      metadata: {
        ref_code: "SMOKE-TEST",
        domain_type: pricing.domainType,
        affiliate_monthly_profit: String(pricing.affiliateMonthlyProfit),
        custom_monthly_price: String(pricing.customMonthlyPrice),
      },
    },
    success_url: "https://example.com/success",
    cancel_url: "https://example.com/cancel",
  });

  try {
    await stripe.checkout.sessions.expire(session.id);
  } catch {
    /* ignore expire errors */
  }

  return {
    domainType: pricing.domainType,
    customMonthlyPrice: pricing.customMonthlyPrice,
    affiliateMonthlyProfit: pricing.affiliateMonthlyProfit,
    sessionId: session.id,
    url: Boolean(session.url),
    lineItemCount: line_items.length,
    amounts: line_items.map((l) => l.price_data.unit_amount),
    hasRecurring: line_items.some((l) => l.price_data.recurring),
    hasOneTime: line_items.some((l) => !l.price_data.recurring),
  };
}

const free = await createSession("free", 100);
const paid = await createSession("paid", 100);

const ok =
  free.lineItemCount === 1 &&
  free.hasRecurring &&
  !free.hasOneTime &&
  free.affiliateMonthlyProfit === 30 &&
  paid.lineItemCount === 2 &&
  paid.hasRecurring &&
  paid.hasOneTime &&
  paid.amounts.includes(5000) &&
  paid.amounts.includes(10000) &&
  paid.affiliateMonthlyProfit === 30 &&
  free.url &&
  paid.url;

console.log(JSON.stringify({ free, paid, ok }, null, 2));
console.log(ok ? "SMOKE_STRIPE_LIVE_OK" : "SMOKE_STRIPE_LIVE_FAIL");
process.exit(ok ? 0 : 1);

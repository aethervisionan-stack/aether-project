/**
 * Live Stripe smoke: day-0 setup only + R$70 recurring with 30-day trial.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import Stripe from "stripe";
import {
  resolveAffiliateCustomPricing,
  TRIAL_PERIOD_DAYS,
} from "../lib/saas/afiliados.ts";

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
const stripePriceId = String(process.env.STRIPE_PRICE_ID || "").trim();

async function createSession(domainType, setupFee) {
  const pricing = resolveAffiliateCustomPricing({
    domainType,
    setupFee,
  });
  const monthly = stripePriceId
    ? { quantity: 1, price: stripePriceId }
    : {
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: pricing.monthlyCentavos,
          recurring: { interval: "month" },
          product_data: {
            name: `Smoke mensalidade R$70`,
          },
        },
      };
  const line_items =
    pricing.setupFee > 0
      ? [
          {
            quantity: 1,
            price_data: {
              currency: "brl",
              unit_amount: pricing.setupFeeCentavos,
              product_data: { name: `Smoke implantação R$${pricing.setupFee}` },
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
      smoke: "setup-fee-pricing",
      ref_code: "SMOKE-TEST",
      domain_type: pricing.domainType,
      setup_fee: String(pricing.setupFee),
      affiliate_monthly_profit: String(pricing.affiliateMonthlyProfit),
      affiliate_setup_profit: String(pricing.affiliateSetupProfit),
      custom_monthly_price: "70",
    },
    subscription_data: {
      trial_period_days: TRIAL_PERIOD_DAYS,
      metadata: {
        ref_code: "SMOKE-TEST",
        domain_type: pricing.domainType,
        setup_fee: String(pricing.setupFee),
        affiliate_monthly_profit: String(pricing.affiliateMonthlyProfit),
        affiliate_setup_profit: String(pricing.affiliateSetupProfit),
        custom_monthly_price: "70",
        trial_period_days: String(TRIAL_PERIOD_DAYS),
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

  const amounts = line_items.map((l) =>
    l.price_data ? l.price_data.unit_amount : stripePriceId ? "price_id" : null,
  );

  return {
    domainType: pricing.domainType,
    setupFee: pricing.setupFee,
    firstMonthPrice: pricing.firstMonthPrice,
    affiliateMonthlyProfit: pricing.affiliateMonthlyProfit,
    affiliateSetupProfit: pricing.affiliateSetupProfit,
    trialPeriodDays: TRIAL_PERIOD_DAYS,
    sessionId: session.id,
    url: Boolean(session.url),
    lineItemCount: line_items.length,
    amounts,
    hasRecurring: line_items.some(
      (l) => l.price || l.price_data?.recurring,
    ),
    hasOneTime: line_items.some((l) => l.price_data && !l.price_data.recurring),
  };
}

const free = await createSession("free", 0);
const paid = await createSession("paid", 150);

const ok =
  free.lineItemCount === 1 &&
  free.hasRecurring &&
  !free.hasOneTime &&
  free.firstMonthPrice === 0 &&
  free.affiliateMonthlyProfit === 20 &&
  free.affiliateSetupProfit === 0 &&
  free.trialPeriodDays === 30 &&
  paid.lineItemCount === 2 &&
  paid.hasRecurring &&
  paid.hasOneTime &&
  paid.firstMonthPrice === 150 &&
  paid.amounts.includes(15000) &&
  (paid.amounts.includes(7000) || Boolean(stripePriceId)) &&
  paid.affiliateMonthlyProfit === 20 &&
  paid.affiliateSetupProfit === 100 &&
  paid.trialPeriodDays === 30 &&
  free.url &&
  paid.url;

console.log(JSON.stringify({ free, paid, ok, stripePriceId: Boolean(stripePriceId) }, null, 2));
console.log(ok ? "SMOKE_STRIPE_LIVE_OK" : "SMOKE_STRIPE_LIVE_FAIL");
process.exit(ok ? 0 : 1);

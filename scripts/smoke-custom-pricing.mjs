/**
 * Smoke: day-0 = setup only; R$70 after 30-day trial; adjustable setup fee.
 * Run: node --experimental-strip-types scripts/smoke-custom-pricing.mjs
 *   or: npx tsx scripts/smoke-custom-pricing.mjs
 */
import {
  resolveAffiliateCustomPricing,
  resolveOfficialDirectPricing,
  affiliateMonthlyProfitReais,
  affiliateSetupProfitReais,
  firstMonthPriceReais,
  normalizeMensalidadeCobrada,
  normalizeSetupFee,
  PLATFORM_FLOOR_MENSAL_REAIS,
  COMISSAO_MENSAL_RECORRENTE_REAIS,
  PRECO_MENSAL_CENTAVOS,
  TRIAL_PERIOD_DAYS,
  formatAffiliatePricingWhatsApp,
  OFFICIAL_DIRECT_SETUP_SUBDOMAIN_CENTAVOS,
  OFFICIAL_DIRECT_SETUP_DOMAIN_CENTAVOS,
} from "../lib/saas/afiliados.ts";
import { computeDestinationSplit } from "../lib/saas/stripe.ts";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const free0 = resolveAffiliateCustomPricing({
  setupFee: 0,
  domainType: "free",
});
assert(free0.monthlyCentavos === PRECO_MENSAL_CENTAVOS, "free monthly 7000");
assert(free0.setupFee === 0, "free setup 0");
assert(free0.domainFeeCentavos === 0, "free no setup line");
assert(free0.affiliateMonthlyProfit === 20, "free monthly profit 20");
assert(free0.affiliateSetupProfit === 0, "free setup profit 0");
assert(free0.firstMonthPrice === 0, "free day-0 = setup only 0");
assert(free0.trialPeriodDays === 30, "trial 30");

const free100 = resolveAffiliateCustomPricing({
  setupFee: 100,
  domainType: "free",
});
assert(free100.firstMonthPrice === 100, "free day-0 = 100 setup");
assert(free100.affiliateSetupProfit === 100, "free keeps 100% setup");
assert(free100.affiliateMonthlyProfit === 20, "monthly still 20");

const paid50 = resolveAffiliateCustomPricing({
  setupFee: 50,
  domainType: "paid",
});
assert(paid50.setupFee === 50, "paid floor 50");
assert(paid50.firstMonthPrice === 50, "paid day-0 = 50 setup");
assert(paid50.affiliateSetupProfit === 0, "paid floor profit 0");
assert(paid50.affiliateMonthlyProfit === 20, "paid monthly 20");

const paid150 = resolveAffiliateCustomPricing({
  setupFee: 150,
  domainType: "paid",
});
assert(paid150.firstMonthPrice === 150, "paid day-0 = 150 setup");
assert(paid150.affiliateSetupProfit === 100, "paid keeps setup-50");

assert(normalizeMensalidadeCobrada(999) === 70, "monthly locked 70");
assert(normalizeSetupFee(10, "paid") === 50, "paid setup floor 50");
assert(normalizeSetupFee(-5, "free") === 0, "free setup floor 0");
assert(affiliateMonthlyProfitReais(100) === 20, "always R$20");
assert(affiliateSetupProfitReais(150, "paid") === 100, "setup profit");
assert(firstMonthPriceReais(50, "paid") === 50, "day-0 paid = setup");
assert(firstMonthPriceReais(0, "free") === 0, "day-0 free = 0");
assert(PLATFORM_FLOOR_MENSAL_REAIS === 70, "platform floor");
assert(COMISSAO_MENSAL_RECORRENTE_REAIS === 20, "comissao 20");
assert(TRIAL_PERIOD_DAYS === 30, "trial days");

const directFree = resolveOfficialDirectPricing({ domainType: "free" });
const directPaid = resolveOfficialDirectPricing({ domainType: "paid" });
assert(directFree.setupFeeCentavos === OFFICIAL_DIRECT_SETUP_SUBDOMAIN_CENTAVOS, "direct free 10000");
assert(directPaid.setupFeeCentavos === OFFICIAL_DIRECT_SETUP_DOMAIN_CENTAVOS, "direct paid 30000");
assert(directFree.monthlyCentavos === 7000 && directPaid.monthlyCentavos === 7000, "direct monthly 70");
assert(directFree.trialPeriodDays === 30 && directPaid.trialPeriodDays === 30, "direct trial 30");

const dest = computeDestinationSplit(40, 12.9);
assert(dest.applicationFee === 0, "merchant checkout fee 0");
assert(dest.lojistaNet === dest.total, "100% to merchant");

const wa0 = formatAffiliatePricingWhatsApp(free0);
assert(
  wa0.includes("criação do site") &&
    wa0.includes("após 30 dias") &&
    !wa0.includes("primeiro mês"),
  "WA setup 0 deferral",
);
const waSetup = formatAffiliatePricingWhatsApp(free100);
assert(
  waSetup.includes("criação do site") &&
    waSetup.includes("100") &&
    waSetup.includes("após 30 dias") &&
    !waSetup.includes("170"),
  "WA setup >0 no 70+setup",
);

/** Simulate Stripe line_items + trial */
function stripeLineItems(pricing) {
  const monthly = {
    quantity: 1,
    price_data: {
      currency: "brl",
      unit_amount: pricing.monthlyCentavos,
      recurring: { interval: "month" },
    },
  };
  if (pricing.setupFee > 0) {
    return [
      {
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: pricing.setupFeeCentavos,
        },
      },
      monthly,
    ];
  }
  return [monthly];
}

const freeLines = stripeLineItems(free0);
assert(freeLines.length === 1, "setup 0 = recurring only");
assert(freeLines[0].price_data.recurring, "free recurring");

const paidLines = stripeLineItems(paid150);
assert(paidLines.length === 2, "setup >0 = fee + recurring");
assert(!paidLines[0].price_data.recurring, "first is one-time");
assert(paidLines[0].price_data.unit_amount === 15000, "setup 15000");
assert(paidLines[1].price_data.unit_amount === 7000, "recurring 7000");

/**
 * invoice.paid: setup profit on subscription_create;
 * R$20 only on subscription_cycle after trial.
 */
function comissaoInvoice(billingReason, setupProfitReais) {
  if (billingReason === "subscription_cycle") return 20;
  if (billingReason === "subscription_create")
    return Math.max(0, setupProfitReais);
  return 0;
}
assert(comissaoInvoice("subscription_cycle", 100) === 20, "renewal = 20");
assert(comissaoInvoice("subscription_create", 100) === 100, "setup = profit only");
assert(comissaoInvoice("subscription_create", 0) === 0, "setup 0 = 0");
assert(comissaoInvoice("subscription_cycle", 0) === 20, "cycle always 20");

console.log(
  JSON.stringify(
    {
      ok: true,
      free0,
      free100,
      paid50,
      paid150,
      freeLineItems: freeLines.length,
      paidLineItems: paidLines.length,
      trialPeriodDays: TRIAL_PERIOD_DAYS,
    },
    null,
    2,
  ),
);
console.log("SMOKE_STRIPE_SHAPES_OK");

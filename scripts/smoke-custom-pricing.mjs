/**
 * Smoke: locked R$70 monthly + adjustable setup fee.
 * Run: node --experimental-strip-types scripts/smoke-custom-pricing.mjs
 *   or: npx tsx scripts/smoke-custom-pricing.mjs
 */
import {
  resolveAffiliateCustomPricing,
  affiliateMonthlyProfitReais,
  affiliateSetupProfitReais,
  firstMonthPriceReais,
  normalizeMensalidadeCobrada,
  normalizeSetupFee,
  PLATFORM_FLOOR_MENSAL_REAIS,
  COMISSAO_MENSAL_RECORRENTE_REAIS,
  PRECO_MENSAL_CENTAVOS,
  formatAffiliatePricingWhatsApp,
} from "../lib/saas/afiliados.ts";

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
assert(free0.firstMonthPrice === 70, "free first = 70");

const free100 = resolveAffiliateCustomPricing({
  setupFee: 100,
  domainType: "free",
});
assert(free100.firstMonthPrice === 170, "free first = 70+100");
assert(free100.affiliateSetupProfit === 100, "free keeps 100% setup");
assert(free100.affiliateMonthlyProfit === 20, "monthly still 20");

const paid50 = resolveAffiliateCustomPricing({
  setupFee: 50,
  domainType: "paid",
});
assert(paid50.setupFee === 50, "paid floor 50");
assert(paid50.firstMonthPrice === 120, "paid first floor 120");
assert(paid50.affiliateSetupProfit === 0, "paid floor profit 0");
assert(paid50.affiliateMonthlyProfit === 20, "paid monthly 20");

const paid150 = resolveAffiliateCustomPricing({
  setupFee: 150,
  domainType: "paid",
});
assert(paid150.firstMonthPrice === 220, "paid first = 70+150");
assert(paid150.affiliateSetupProfit === 100, "paid keeps setup-50");

assert(normalizeMensalidadeCobrada(999) === 70, "monthly locked 70");
assert(normalizeSetupFee(10, "paid") === 50, "paid setup floor 50");
assert(normalizeSetupFee(-5, "free") === 0, "free setup floor 0");
assert(affiliateMonthlyProfitReais(100) === 20, "always R$20");
assert(affiliateSetupProfitReais(150, "paid") === 100, "setup profit");
assert(firstMonthPriceReais(50, "paid") === 120, "first month paid");
assert(firstMonthPriceReais(0, "free") === 70, "first month free");
assert(PLATFORM_FLOOR_MENSAL_REAIS === 70, "platform floor");
assert(COMISSAO_MENSAL_RECORRENTE_REAIS === 20, "comissao 20");

const wa0 = formatAffiliatePricingWhatsApp(free0);
assert(wa0.includes("70") && !wa0.includes("primeiro mês"), "WA setup 0");
const waSetup = formatAffiliatePricingWhatsApp(free100);
assert(waSetup.includes("primeiro mês") && waSetup.includes("170"), "WA setup >0");

/** Simulate Stripe line_items */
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

/** invoice.paid: R$20 every cycle + setup profit on first */
function comissaoInvoice(isFirst, setupProfitReais) {
  return 20 + (isFirst ? Math.max(0, setupProfitReais) : 0);
}
assert(comissaoInvoice(false, 100) === 20, "renewal = 20");
assert(comissaoInvoice(true, 100) === 120, "first = 20+100");
assert(comissaoInvoice(true, 0) === 20, "first floor = 20");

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
    },
    null,
    2,
  ),
);
console.log("SMOKE_STRIPE_SHAPES_OK");

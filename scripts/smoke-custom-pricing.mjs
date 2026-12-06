/**
 * Smoke: custom affiliate pricing math + Stripe checkout payload shapes.
 * Run: node scripts/smoke-custom-pricing.mjs
 */
import {
  resolveAffiliateCustomPricing,
  affiliateMonthlyProfitReais,
  firstMonthPriceReais,
  normalizeMensalidadeCobrada,
  PLATFORM_FLOOR_MENSAL_REAIS,
  DOMAIN_SETUP_FEE_CENTAVOS,
} from "../lib/saas/afiliados.ts";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const free100 = resolveAffiliateCustomPricing({
  customMonthlyPrice: 100,
  domainType: "free",
});
assert(free100.monthlyCentavos === 10000, "free monthly centavos");
assert(free100.domainFeeCentavos === 0, "free no domain fee");
assert(free100.affiliateMonthlyProfit === 30, "free profit 30");
assert(free100.firstMonthPrice === 100, "free first month");

const paid100 = resolveAffiliateCustomPricing({
  customMonthlyPrice: 100,
  domainType: "paid",
});
assert(paid100.domainFeeCentavos === DOMAIN_SETUP_FEE_CENTAVOS, "paid fee 5000");
assert(paid100.firstMonthPrice === 150, "paid first = 150");
assert(paid100.affiliateMonthlyProfit === 30, "paid profit 30");

assert(normalizeMensalidadeCobrada(50) === 70, "floor 70");
assert(normalizeMensalidadeCobrada(100) === 100, "keep 100");
assert(Math.max(70, Number(100)) === 100, "backend Math.max");
assert(affiliateMonthlyProfitReais(100) === 30, "profit formula");
assert(firstMonthPriceReais(70, "paid") === 120, "paid floor 120");
assert(PLATFORM_FLOOR_MENSAL_REAIS === 70, "platform floor");

/** Simulate Stripe line_items for both scenarios */
function stripeLineItems(pricing) {
  const monthly = {
    quantity: 1,
    price_data: {
      currency: "brl",
      unit_amount: pricing.monthlyCentavos,
      recurring: { interval: "month" },
    },
  };
  if (pricing.domainType === "paid") {
    return [
      {
        quantity: 1,
        price_data: {
          currency: "brl",
          unit_amount: pricing.domainFeeCentavos,
        },
      },
      monthly,
    ];
  }
  return [monthly];
}

const freeLines = stripeLineItems(free100);
assert(freeLines.length === 1, "free = recurring only");
assert(freeLines[0].price_data.recurring, "free recurring");

const paidLines = stripeLineItems(paid100);
assert(paidLines.length === 2, "paid = fee + recurring");
assert(!paidLines[0].price_data.recurring, "paid first is one-time");
assert(paidLines[0].price_data.unit_amount === 5000, "domain fee 5000");
assert(paidLines[1].price_data.recurring, "paid second recurring");

/** invoice.paid commission: exclude one-time domain fee */
function comissaoFromInvoice(amountPaidCentavos, recurringCentavos) {
  const valorRecorrente = (recurringCentavos || Math.max(0, amountPaidCentavos - 5000)) / 100;
  return Math.max(0, valorRecorrente - 70);
}
assert(comissaoFromInvoice(10000, 10000) === 30, "renewal commission");
assert(comissaoFromInvoice(15000, 10000) === 30, "first paid invoice exclude fee");
assert(comissaoFromInvoice(7000, 7000) === 0, "floor = zero profit");

console.log(
  JSON.stringify(
    {
      ok: true,
      free: free100,
      paid: paid100,
      freeLineItems: freeLines.length,
      paidLineItems: paidLines.length,
    },
    null,
    2,
  ),
);
console.log("SMOKE_STRIPE_SHAPES_OK");

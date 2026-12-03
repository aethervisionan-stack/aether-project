/**
 * Headless smoke for IQ InfinitePay Pix unlock helpers (no network).
 * Run: npx tsx scripts/smoke-iq-unlock.ts
 */
import {
  beginIqUnlockCheckout,
  buildIqOrderNsu,
  extractItemTypeFromOrderNsu,
  extractSessionIdFromOrderNsu,
  isIqSessionAiUnlocked,
  isIqSessionResultUnlocked,
  isIqSessionUnlocked,
  markIqSessionPaid,
  putIqUnlockSession,
} from "../lib/iq-payment/sessionUnlock";
import {
  coercePositiveCentavos,
  iqAiUpsellAmountCentavos,
  iqAmountCentavosForItemType,
  iqPaymentSimulateLocal,
  iqUnlockAmountCentavos,
  iqUnlockAmountLabel,
} from "../lib/iq-payment/config";
import { formatIqMoney, iqQuote } from "../lib/iq-payment/pricing";
import { createIqSessionId } from "../src/lib/iqUnlockClient";

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  const amount = iqUnlockAmountCentavos();
  assert(amount === 1000, `result centavos ${amount}`);
  const aiAmount = iqAiUpsellAmountCentavos();
  assert(aiAmount === 500, `ai centavos ${aiAmount}`);
  assert(
    iqAmountCentavosForItemType("combo") === 1500,
    "combo is result + AI",
  );
  assert(
    /R\$\s*10,00/.test(iqUnlockAmountLabel(amount)),
    `label R$10 got ${JSON.stringify(iqUnlockAmountLabel(amount))}`,
  );
  assert(
    /R\$\s*10,00/.test(iqUnlockAmountLabel(0)),
    "label coerces 0 centavos to the result price",
  );
  assert(formatIqMoney(1000, "USD") === "US$ 10.00", "USD result label");
  assert(formatIqMoney(500, "USD") === "US$ 5.00", "USD ai label");
  assert(iqQuote("pt").provider === "infinitepay", "pt provider");
  assert(iqQuote("pt-BR").currency === "BRL", "pt-BR currency");
  assert(iqQuote("en").provider === "stripe", "en provider");
  assert(iqQuote("en-US").currency === "USD", "en-US currency");
  assert(coercePositiveCentavos(0, 100) === 100, "coerce 0 → fallback");
  assert(coercePositiveCentavos(100, 200) === 100, "coerce keeps positive");
  assert(
    iqAmountCentavosForItemType("result") === amount,
    "result amount helper",
  );
  assert(
    iqAmountCentavosForItemType("ai_upsell") === aiAmount,
    "ai amount helper",
  );

  const sid = createIqSessionId();
  assert(sid.startsWith("iq_"), `session id ${sid}`);

  const order = buildIqOrderNsu(sid, "result");
  assert(extractSessionIdFromOrderNsu(order) === sid, "extract session");
  assert(extractItemTypeFromOrderNsu(order) === "result", "extract result type");

  const legacyOrder = `iq__${sid}__${Date.now()}`;
  assert(extractSessionIdFromOrderNsu(legacyOrder) === sid, "legacy session");
  assert(
    extractItemTypeFromOrderNsu(legacyOrder) === "result",
    "legacy item type",
  );

  const paymentId = `sim_${sid}_result_${Date.now()}`;
  await putIqUnlockSession({
    sessionId: sid,
    unlocked: false,
    resultUnlocked: false,
    aiUnlocked: false,
    itemType: "result",
    paymentId,
    order_nsu: order,
    amountCentavos: amount,
    status: "pending",
    simulated: true,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  assert(!(await isIqSessionUnlocked(sid)), "pending not unlocked");
  assert(!(await isIqSessionResultUnlocked(sid)), "pending result locked");
  assert(!(await isIqSessionAiUnlocked(sid)), "pending ai locked");

  await markIqSessionPaid(sid, {
    paymentId,
    order_nsu: order,
    amountCentavos: amount,
    simulated: true,
    itemType: "result",
  });
  assert(await isIqSessionResultUnlocked(sid), "result paid unlocks");
  assert(await isIqSessionUnlocked(sid), "legacy unlocked alias");
  assert(!(await isIqSessionAiUnlocked(sid)), "ai still locked after result");

  const aiOrder = buildIqOrderNsu(sid, "ai_upsell");
  assert(extractItemTypeFromOrderNsu(aiOrder) === "ai_upsell", "ai order type");
  await beginIqUnlockCheckout({
    sessionId: sid,
    itemType: "ai_upsell",
    paymentId: `sim_${sid}_ai_${Date.now()}`,
    order_nsu: aiOrder,
    amountCentavos: aiAmount,
    simulated: true,
  });
  assert(await isIqSessionResultUnlocked(sid), "result flag survives AI checkout");
  assert(!(await isIqSessionAiUnlocked(sid)), "ai pending still locked");

  await markIqSessionPaid(sid, {
    paymentId: `sim_${sid}_ai_paid`,
    order_nsu: aiOrder,
    amountCentavos: aiAmount,
    simulated: true,
    itemType: "ai_upsell",
  });
  assert(await isIqSessionResultUnlocked(sid), "result still unlocked");
  assert(await isIqSessionAiUnlocked(sid), "ai paid unlocks");

  // Combo checkout unlocks both flags in one payment.
  const comboSid = createIqSessionId();
  const comboOrder = buildIqOrderNsu(comboSid, "combo");
  assert(extractItemTypeFromOrderNsu(comboOrder) === "combo", "combo order type");
  assert(
    iqAmountCentavosForItemType("combo") === amount + aiAmount,
    "combo amount = result + ai",
  );
  await beginIqUnlockCheckout({
    sessionId: comboSid,
    itemType: "combo",
    paymentId: `sim_${comboSid}_combo`,
    order_nsu: comboOrder,
    amountCentavos: amount + aiAmount,
    simulated: true,
  });
  assert(!(await isIqSessionResultUnlocked(comboSid)), "combo pending locked");
  await markIqSessionPaid(comboSid, {
    paymentId: `sim_${comboSid}_combo_paid`,
    order_nsu: comboOrder,
    amountCentavos: amount + aiAmount,
    simulated: true,
    itemType: "combo",
  });
  assert(await isIqSessionResultUnlocked(comboSid), "combo unlocks result");
  assert(await isIqSessionAiUnlocked(comboSid), "combo unlocks ai");

  // Localhost simulate gate — production default OFF when real creds exist
  // unless INFINITEPAY_SIMULATE=1 (tests only).
  const localSim = iqPaymentSimulateLocal(
    "http://localhost:3010/api/payment/pix/create",
  );
  if (process.env.INFINITEPAY_SIMULATE === "1") {
    assert(localSim === true, "SIMULATE=1 enables local sim");
  } else if (
    process.env.INFINITEPAY_SIMULATE === "0" ||
    Boolean(process.env.INFINITEPAY_API_KEY?.trim()) ||
    Boolean(process.env.INFINITEPAY_HANDLE?.trim())
  ) {
    assert(
      localSim === false || process.env.INFINITEPAY_SIMULATE === "1",
      "prod-default: no sim with real creds / SIMULATE=0",
    );
  } else {
    assert(localSim === true, "missing creds → local sim");
  }
  assert(
    iqPaymentSimulateLocal("https://example.com/api/x") === false,
    "non-local never simulated (even if SIMULATE=1 requires isLocalRequest)",
  );

  // localStorage-style flag alone does not unlock a fresh id
  const other = createIqSessionId();
  assert(!(await isIqSessionUnlocked(other)), "unknown session locked");
  assert(!(await isIqSessionAiUnlocked(other)), "unknown ai locked");

  // Order ↔ session binding
  const { orderBelongsToIqSession } = await import(
    "../lib/iq-payment/sessionUnlock"
  );
  assert(
    await orderBelongsToIqSession(sid, order),
    "own order belongs to session",
  );
  assert(
    !(await orderBelongsToIqSession(sid, buildIqOrderNsu(other, "result"))),
    "foreign order rejected",
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        amountCentavos: amount,
        aiAmountCentavos: aiAmount,
        amountLabel: iqUnlockAmountLabel(amount),
        aiAmountLabel: iqUnlockAmountLabel(aiAmount),
        sessionId: sid,
        paymentId,
        order_nsu: order,
        aiOrder_nsu: aiOrder,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

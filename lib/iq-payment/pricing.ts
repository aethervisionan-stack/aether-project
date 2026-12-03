/**
 * Single price table for TestLineQi unlocks.
 * Front, API, and checkout all read this module.
 *
 * pt / pt-BR → BRL + InfinitePay Pix
 * en / en-US → USD + Stripe
 *
 * Result is 1000 cents (R$ 10,00 or US$ 10.00).
 * AI upsell is 500 cents (R$ 5,00 or US$ 5.00).
 * Combo is the sum. Amounts are not read from env.
 */

export type IqPayLocale = "pt" | "en";
export type IqPayCurrency = "BRL" | "USD";
export type IqCheckoutProvider = "infinitepay" | "stripe";
export type IqUnlockItemType = "result" | "ai_upsell" | "combo";

export const IQ_RESULT_CENTS = 1000;
export const IQ_AI_UPSELL_CENTS = 500;

export type IqPriceQuote = {
  locale: IqPayLocale;
  currency: IqPayCurrency;
  provider: IqCheckoutProvider;
  resultCents: number;
  aiCents: number;
};

/** `pt`, `pt-BR`, `en`, `en-US`. Anything else is null. */
export function normalizeIqPayLocale(raw: unknown): IqPayLocale | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase().replace(/_/g, "-");
  if (value === "pt" || value === "pt-br") return "pt";
  if (value === "en" || value === "en-us") return "en";
  return null;
}

export function iqQuote(
  raw: unknown,
  fallback: IqPayLocale = "en",
): IqPriceQuote {
  const locale = normalizeIqPayLocale(raw) ?? fallback;
  if (locale === "pt") {
    return {
      locale: "pt",
      currency: "BRL",
      provider: "infinitepay",
      resultCents: IQ_RESULT_CENTS,
      aiCents: IQ_AI_UPSELL_CENTS,
    };
  }
  return {
    locale: "en",
    currency: "USD",
    provider: "stripe",
    resultCents: IQ_RESULT_CENTS,
    aiCents: IQ_AI_UPSELL_CENTS,
  };
}

export function iqAmountCents(
  rawLocale: unknown,
  itemType: IqUnlockItemType,
  fallback: IqPayLocale = "en",
): number {
  const quote = iqQuote(rawLocale, fallback);
  if (itemType === "ai_upsell") return quote.aiCents;
  if (itemType === "combo") return quote.resultCents + quote.aiCents;
  return quote.resultCents;
}

/** `R$ 10,00` or `US$ 10.00`. */
export function formatIqMoney(cents: number, currency: IqPayCurrency): string {
  const safe =
    typeof cents === "number" && Number.isFinite(cents)
      ? Math.max(0, Math.round(cents))
      : 0;
  const major = Math.floor(safe / 100);
  const minor = String(safe % 100).padStart(2, "0");
  if (currency === "BRL") return `R$ ${major},${minor}`;
  return `US$ ${major}.${minor}`;
}

export function iqItemDescription(
  locale: IqPayLocale,
  itemType: IqUnlockItemType,
): string {
  if (locale === "pt") {
    if (itemType === "ai_upsell") {
      return "Assistente de IA especializado no seu resultado do Teste de QI";
    }
    if (itemType === "combo") {
      return "Resultado do Teste de QI + assistente de IA (combo)";
    }
    return "Desbloqueio do resultado do Teste de QI — perfil, ranking e revisão";
  }
  if (itemType === "ai_upsell") return "AI assistant for your IQ test result";
  if (itemType === "combo") return "IQ test result + AI assistant";
  return "IQ test result — profile, ranking, and review";
}

/**
 * Ledger amount for a paid webhook.
 * A missing amount uses the module price.
 * A positive amount below that price (including the old 100-cent charge) is refused.
 */
export function iqChargeCentsForWebhook(
  raw: unknown,
  itemType: IqUnlockItemType,
  currency: IqPayCurrency,
): number | null {
  const expected = iqAmountCents(currency === "USD" ? "en" : "pt", itemType);
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0 && raw < expected) {
    return null;
  }
  return expected;
}

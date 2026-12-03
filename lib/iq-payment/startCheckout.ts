/**
 * Starts a TestLineQi unlock checkout from the pricing module.
 * Portuguese → InfinitePay Pix. English → Stripe USD.
 */

import {
  canCreateRealPix,
  iqPaymentSimulateLocal,
  iqRequestPublicOrigin,
  parseIqUnlockItemType,
  type IqUnlockItemType,
} from "@/lib/iq-payment/config";
import {
  createInfinitePayPixPayment,
  createSimulatedInfinitePayPix,
} from "@/lib/iq-payment/infinitepay-pix";
import {
  formatIqMoney,
  iqAmountCents,
  iqQuote,
  type IqPayLocale,
} from "@/lib/iq-payment/pricing";
import {
  beginIqUnlockCheckout,
  getIqUnlockSession,
} from "@/lib/iq-payment/sessionUnlock";
import {
  createStripeIqCheckout,
  redactSecrets,
  stripeSecretConfigured,
} from "@/lib/iq-payment/stripe-checkout";

type Body = {
  sessionId?: unknown;
  itemType?: unknown;
  includeAi?: unknown;
  locale?: unknown;
  lang?: unknown;
};

export type IqCheckoutResponse = {
  status: number;
  body: Record<string, unknown>;
};

function sanitizeSessionId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().slice(0, 96);
  if (!trimmed || !/^iq_[a-zA-Z0-9_-]+$/.test(trimmed)) return null;
  return trimmed;
}

function lockedMessage(
  locale: IqPayLocale,
  resultLabel: string,
  aiLabel: string,
): string {
  if (locale === "pt") {
    return `Desbloqueie o resultado primeiro (${resultLabel}). Depois você pode liberar o assistente de IA (+${aiLabel}).`;
  }
  return `Unlock the result first (${resultLabel}). Then you can add the AI assistant (+${aiLabel}).`;
}

export async function startIqCheckout(
  req: Request,
  options: { localeFallback: IqPayLocale },
): Promise<IqCheckoutResponse> {
  let errorLocale: IqPayLocale = options.localeFallback;
  try {
    let body: Body = {};
    try {
      body = (await req.json()) as Body;
    } catch {
      body = {};
    }

    const sessionId = sanitizeSessionId(body.sessionId);
    if (!sessionId) {
      return {
        status: 400,
        body: {
          error:
            "sessionId inválido. Use o id de sessão do teste (formato iq_…).",
          code: "BAD_SESSION",
        },
      };
    }

    const quote = iqQuote(body.locale ?? body.lang, options.localeFallback);
    errorLocale = quote.locale;
    const includeAi =
      body.includeAi === true ||
      body.includeAi === "1" ||
      body.includeAi === 1;
    let itemType: IqUnlockItemType =
      parseIqUnlockItemType(body.itemType) ?? "result";
    if (includeAi && (itemType === "result" || !body.itemType)) {
      itemType = "combo";
    }

    const labelFor = (item: IqUnlockItemType) =>
      formatIqMoney(iqAmountCents(quote.locale, item), quote.currency);

    const existing = await getIqUnlockSession(sessionId);
    if (
      (itemType === "result" || itemType === "combo") &&
      existing?.resultUnlocked
    ) {
      if (itemType === "combo" && !existing.aiUnlocked) {
        itemType = "ai_upsell";
      } else if (itemType === "result" || existing.aiUnlocked) {
        const paidItem: IqUnlockItemType = existing.aiUnlocked
          ? "combo"
          : "result";
        return {
          status: 200,
          body: {
            alreadyUnlocked: true,
            itemType: paidItem,
            resultUnlocked: true,
            aiUnlocked: Boolean(existing.aiUnlocked),
            unlocked: true,
            sessionId,
            provider: quote.provider,
            currency: quote.currency,
            locale: quote.locale,
            amountCentavos: iqAmountCents(quote.locale, paidItem),
            amountLabel: labelFor(paidItem),
            paymentId: existing.resultPaymentId ?? existing.paymentId ?? null,
            order_nsu: existing.resultOrderNsu ?? existing.order_nsu ?? null,
          },
        };
      }
    }
    if (itemType === "ai_upsell" && existing?.aiUnlocked) {
      return {
        status: 200,
        body: {
          alreadyUnlocked: true,
          itemType,
          resultUnlocked: Boolean(existing.resultUnlocked),
          aiUnlocked: true,
          unlocked: Boolean(existing.resultUnlocked),
          sessionId,
          provider: quote.provider,
          currency: quote.currency,
          locale: quote.locale,
          amountCentavos: iqAmountCents(quote.locale, "ai_upsell"),
          amountLabel: labelFor("ai_upsell"),
          paymentId: existing.aiPaymentId ?? existing.paymentId ?? null,
          order_nsu: existing.aiOrderNsu ?? existing.order_nsu ?? null,
        },
      };
    }
    if (itemType === "ai_upsell" && !existing?.resultUnlocked) {
      return {
        status: 409,
        body: {
          error: lockedMessage(
            quote.locale,
            labelFor("result"),
            labelFor("ai_upsell"),
          ),
          code: "RESULT_REQUIRED",
          resultUnlocked: false,
          aiUnlocked: false,
        },
      };
    }

    const amountCentavos = iqAmountCents(quote.locale, itemType);
    const amountLabel = labelFor(itemType);
    const publicOrigin = iqRequestPublicOrigin(req);

    if (quote.provider === "stripe") {
      if (!stripeSecretConfigured()) {
        console.error("[iq-checkout] STRIPE_SECRET_KEY is not set");
        return {
          status: 503,
          body: {
            error:
              quote.locale === "pt"
                ? "Não foi possível iniciar o pagamento. Tente de novo."
                : "Could not start checkout. Try again.",
            code: "MISSING_CREDENTIALS",
          },
        };
      }
      const stripe = await createStripeIqCheckout({
        sessionId,
        itemType,
        origin: publicOrigin,
      });
      const rec = await beginIqUnlockCheckout({
        sessionId,
        itemType,
        paymentId: stripe.id,
        order_nsu: stripe.id,
        amountCentavos,
        simulated: false,
      });
      return {
        status: 200,
        body: {
          paymentId: stripe.id,
          order_nsu: stripe.id,
          qrCode: "",
          qrCodeBase64: "",
          expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
          sessionId,
          itemType,
          provider: "stripe",
          currency: "USD",
          locale: quote.locale,
          amountCentavos,
          amountLabel,
          simulated: false,
          status: "pending",
          emvResolved: false,
          checkoutUrl: stripe.url,
          canSimApprove: false,
          resultUnlocked: Boolean(rec.resultUnlocked),
          aiUnlocked: Boolean(rec.aiUnlocked),
          unlocked: Boolean(rec.resultUnlocked),
        },
      };
    }

    const useSim = iqPaymentSimulateLocal(req.url);
    const hasRealCreds = canCreateRealPix();
    if (!useSim && !hasRealCreds) {
      return {
        status: 503,
        body: {
          error:
            "InfinitePay não configurada. Defina INFINITEPAY_HANDLE (InfiniteTag sem $) e/ou INFINITEPAY_API_KEY (inchk_…) no .env.local e reinicie o servidor. Em produção a simulação local não está disponível.",
          code: "MISSING_CREDENTIALS",
        },
      };
    }

    const pix = useSim
      ? await createSimulatedInfinitePayPix({
          sessionId,
          amountCentavos,
          itemType,
          reason: hasRealCreds ? "forced_simulate" : "missing_credentials",
          publicOrigin,
        })
      : await createInfinitePayPixPayment({
          sessionId,
          amountCentavos,
          itemType,
          publicOrigin,
        });

    const rec = await beginIqUnlockCheckout({
      sessionId,
      itemType,
      paymentId: pix.paymentId,
      order_nsu: pix.order_nsu,
      amountCentavos,
      simulated: useSim,
      qrCode: pix.qrCode || undefined,
      qrCodeBase64: pix.qrCodeBase64 || undefined,
      expiresAt: pix.expiresAt,
    });

    return {
      status: 200,
      body: {
        paymentId: pix.paymentId,
        order_nsu: pix.order_nsu,
        qrCode: pix.qrCode || "",
        qrCodeBase64: pix.qrCodeBase64 || "",
        expiresAt: pix.expiresAt,
        sessionId,
        itemType,
        provider: "infinitepay",
        currency: "BRL",
        locale: quote.locale,
        amountCentavos,
        amountLabel,
        simulated: useSim,
        status: pix.status,
        emvResolved: pix.emvResolved ?? false,
        checkoutUrl: pix.checkoutUrl ?? null,
        code: pix.code ?? (useSim ? "SIMULATED" : undefined),
        notice: pix.notice ?? null,
        canSimApprove: useSim,
        resultUnlocked: Boolean(rec.resultUnlocked),
        aiUnlocked: Boolean(rec.aiUnlocked),
        unlocked: Boolean(rec.resultUnlocked),
      },
    };
  } catch (err) {
    const status =
      err && typeof err === "object" && "status" in err
        ? Number((err as { status?: number }).status) || 500
        : 500;
    console.error(
      "[iq-checkout]",
      redactSecrets(err instanceof Error ? err.message : "checkout_error"),
    );
    return {
      status: status >= 400 && status < 600 ? status : 500,
      body: {
        error:
          errorLocale === "pt"
            ? "Não foi possível iniciar o pagamento. Tente de novo."
            : "Could not start checkout. Try again.",
        code: status >= 500 ? "SERVER_ERROR" : "CREATE_FAILED",
      },
    };
  }
}

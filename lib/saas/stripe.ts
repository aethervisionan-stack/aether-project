import { randomUUID } from "crypto";
import Stripe from "stripe";

let stripe: Stripe | null = null;

/** Default 99 freight (BRL) when client omits valorFrete99 on delivery. */
export const FRETE_99_PADRAO = 12.9;

export function stripeSecretKey(): string {
  return String(process.env.STRIPE_SECRET_KEY || "")
    .trim()
    .replace(/^['"]|['"]$/g, "");
}

export function hasStripeSecretKey(): boolean {
  const key = stripeSecretKey();
  if (!key) return false;
  if (
    key.includes("sua_chave") ||
    key === "sk_test_xxx" ||
    key.startsWith("sk_test_xxx") ||
    /^your_|xxx|placeholder/i.test(key)
  ) {
    return false;
  }
  return true;
}

export function getStripe(): Stripe {
  if (!hasStripeSecretKey()) {
    throw new Error(
      "Configure STRIPE_SECRET_KEY no .env.local (chave secreta do Stripe).",
    );
  }
  if (!stripe) {
    stripe = new Stripe(stripeSecretKey(), {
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

export function brlToCents(brl: number): number {
  return Math.max(0, Math.round((Number(brl) || 0) * 100));
}

export type DestinationSplitBreakdown = {
  valorProdutos: number;
  valorFrete99: number;
  /** Products go to the connected lojista account. */
  lojistaNet: number;
  /** Freight retained by the platform via application_fee_amount. */
  applicationFee: number;
  total: number;
};

/**
 * Destination Charges split:
 * - lojista receives products (transfer_data.destination)
 * - platform retains frete 99 (application_fee_amount)
 */
export function computeDestinationSplit(
  valorProdutosRaw: number,
  valorFrete99Raw: number,
): DestinationSplitBreakdown {
  const valorProdutos = Math.max(0, Number(valorProdutosRaw) || 0);
  const valorFrete99 = Math.max(0, Number(valorFrete99Raw) || 0);
  const total = Number((valorProdutos + valorFrete99).toFixed(2));
  const applicationFee = Number(valorFrete99.toFixed(2));
  const lojistaNet = Number(valorProdutos.toFixed(2));
  return {
    valorProdutos: Number(valorProdutos.toFixed(2)),
    valorFrete99: Number(valorFrete99.toFixed(2)),
    lojistaNet,
    applicationFee,
    total,
  };
}

export type ConnectAccountInput = {
  email: string;
  businessName?: string;
  siteId?: string;
};

export type ConnectAccountResult = {
  accountId: string;
  onboardingUrl: string | null;
  simulated: boolean;
};

/** Create Stripe Connect Express account (+ Account Link). Simulated without API key. */
export async function createConnectExpressAccount(
  input: ConnectAccountInput,
  opts: { refreshUrl: string; returnUrl: string },
): Promise<ConnectAccountResult> {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new Error("Informe um e-mail válido do lojista.");
  }

  if (!hasStripeSecretKey()) {
    const accountId = `acct_sim_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      accountId,
      onboardingUrl: null,
      simulated: true,
    };
  }

  const stripeClient = getStripe();
  const account = await stripeClient.accounts.create({
    type: "express",
    country: "BR",
    email,
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
    business_type: "individual",
    business_profile: {
      name: (input.businessName || "").trim() || undefined,
      product_description: "Vendas da loja local (Vitrine)",
    },
    metadata: {
      siteId: String(input.siteId || "").trim(),
      origem: "vitrine_connect",
    },
  });

  const link = await stripeClient.accountLinks.create({
    account: account.id,
    refresh_url: opts.refreshUrl,
    return_url: opts.returnUrl,
    type: "account_onboarding",
  });

  return {
    accountId: account.id,
    onboardingUrl: link.url,
    simulated: false,
  };
}

/** Fresh Account Link for an existing Connect account. */
export async function createConnectOnboardingLink(
  accountId: string,
  opts: { refreshUrl: string; returnUrl: string },
): Promise<{ url: string; simulated: boolean }> {
  const id = String(accountId || "").trim();
  if (!id) throw new Error("stripe_account_id obrigatório");

  if (!hasStripeSecretKey() || id.startsWith("acct_sim_")) {
    return { url: opts.returnUrl, simulated: true };
  }

  const link = await getStripe().accountLinks.create({
    account: id,
    refresh_url: opts.refreshUrl,
    return_url: opts.returnUrl,
    type: "account_onboarding",
  });
  return { url: link.url, simulated: false };
}

export type DestinationCheckoutInput = {
  orderId: string;
  siteId: string;
  empresa: string;
  stripeAccountId: string;
  valorProdutos: number;
  valorFrete99: number;
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
  lineItems?: { nome: string; qty: number; unitAmountCents: number }[];
};

export type DestinationCheckoutResult = {
  sessionId: string;
  url: string | null;
  total: number;
  valorProdutos: number;
  valorFrete99: number;
  lojistaNet: number;
  applicationFee: number;
  applicationFeeAmount: number;
  simulated: boolean;
};

/**
 * Checkout Session with Destination Charges:
 * payment_intent_data.transfer_data.destination + application_fee_amount.
 */
export async function createDestinationCheckoutSession(
  input: DestinationCheckoutInput,
): Promise<DestinationCheckoutResult> {
  const breakdown = computeDestinationSplit(
    input.valorProdutos,
    input.valorFrete99,
  );
  const destination = String(input.stripeAccountId || "").trim();
  if (!destination) {
    throw new Error("stripe_account_id obrigatório — conecte a conta Stripe");
  }
  if (breakdown.total <= 0) {
    throw new Error("Total do pedido deve ser maior que zero");
  }

  const applicationFeeAmount = brlToCents(breakdown.applicationFee);
  const totalCents = brlToCents(breakdown.total);

  if (
    !hasStripeSecretKey() ||
    destination.startsWith("acct_sim_")
  ) {
    const sessionId = `cs_sim_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      sessionId,
      url: null,
      total: breakdown.total,
      valorProdutos: breakdown.valorProdutos,
      valorFrete99: breakdown.valorFrete99,
      lojistaNet: breakdown.lojistaNet,
      applicationFee: breakdown.applicationFee,
      applicationFeeAmount,
      simulated: true,
    };
  }

  const stripeClient = getStripe();
  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] =
    input.lineItems && input.lineItems.length > 0
      ? input.lineItems.map((li) => ({
          quantity: Math.max(1, li.qty),
          price_data: {
            currency: "brl",
            unit_amount: Math.max(0, li.unitAmountCents),
            product_data: {
              name: li.nome.slice(0, 120) || "Item",
            },
          },
        }))
      : [
          {
            quantity: 1,
            price_data: {
              currency: "brl",
              unit_amount: Math.max(1, totalCents),
              product_data: {
                name: `Pedido ${input.empresa}`.slice(0, 120),
                description:
                  breakdown.valorFrete99 > 0
                    ? `Produtos + frete 99 (${breakdown.valorFrete99.toFixed(2)})`
                    : "Produtos",
              },
            },
          },
        ];

  // Ensure freight appears as its own line when using catalog lines.
  if (input.lineItems && input.lineItems.length > 0 && breakdown.valorFrete99 > 0) {
    line_items.push({
      quantity: 1,
      price_data: {
        currency: "brl",
        unit_amount: brlToCents(breakdown.valorFrete99),
        product_data: { name: "Frete 99 Entrega" },
      },
    });
  }

  const session = await stripeClient.checkout.sessions.create({
    mode: "payment",
    locale: "pt-BR",
    customer_email: input.customerEmail || undefined,
    line_items,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    metadata: {
      tipo: "pedido_loja",
      orderId: input.orderId,
      siteId: input.siteId,
      stripe_account_id: destination,
      valorProdutos: String(breakdown.valorProdutos),
      valorFrete99: String(breakdown.valorFrete99),
    },
    payment_intent_data: {
      application_fee_amount: applicationFeeAmount,
      transfer_data: {
        destination,
      },
      metadata: {
        tipo: "pedido_loja",
        orderId: input.orderId,
        siteId: input.siteId,
      },
    },
  });

  return {
    sessionId: session.id,
    url: session.url,
    total: breakdown.total,
    valorProdutos: breakdown.valorProdutos,
    valorFrete99: breakdown.valorFrete99,
    lojistaNet: breakdown.lojistaNet,
    applicationFee: breakdown.applicationFee,
    applicationFeeAmount,
    simulated: false,
  };
}

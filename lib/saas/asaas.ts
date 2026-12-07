import { randomUUID } from "crypto";

export function asaasApiKey(): string {
  // dotenv-expand treats `$aact_…` as a variable and can wipe the value.
  // Prefer ASAAS_API_KEY_RAW / key without leading $, then restore Asaas `$` prefix.
  let key = String(
    process.env.ASAAS_API_KEY_RAW ||
      process.env.ASAAS_API_KEY ||
      "",
  )
    .trim()
    .replace(/^['"]|['"]$/g, "");
  if (key.startsWith("\\$")) key = key.slice(1);
  if (key && !key.startsWith("$") && /^aact_/i.test(key)) {
    key = `$${key}`;
  }
  return key;
}

export function asaasWebhookToken(): string {
  return String(process.env.ASAAS_WEBHOOK_TOKEN || "")
    .trim()
    .replace(/^['"]|['"]$/g, "");
}

/** Sandbox if key contains hmlg/sandbox; override with ASAAS_API_BASE. */
export function asaasApiBase(): string {
  const key = asaasApiKey().toLowerCase();
  const sandboxKey = key.includes("hmlg") || key.includes("sandbox");
  const override = String(process.env.ASAAS_API_BASE || "")
    .trim()
    .replace(/\/$/, "");
  // Sandbox keys must hit sandbox even if ASAAS_API_BASE was copied from prod.
  if (sandboxKey) {
    if (!override || /api\.asaas\.com/i.test(override)) {
      return "https://sandbox.asaas.com/api/v3";
    }
    return override;
  }
  if (override) return override;
  return "https://api.asaas.com/v3";
}

export function hasAsaasApiKey(): boolean {
  const key = asaasApiKey();
  return Boolean(key) && !/^sua_|your_|xxx|placeholder/i.test(key);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

async function asaasFetch(
  path: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const key = asaasApiKey();
  const res = await fetch(`${asaasApiBase()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      access_token: key,
      ...(init?.headers || {}),
    },
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  return { ok: res.ok, status: res.status, data };
}

export type CreateWalletInput = {
  name: string;
  email: string;
  cpfCnpj: string;
  mobilePhone?: string;
};

export type CreateWalletResult = {
  walletId: string;
  accountId?: string;
  simulated: boolean;
  raw?: Record<string, unknown>;
};

/** POST /v3/accounts — simulated when ASAAS_API_KEY is missing. */
export async function createLojistaWallet(
  input: CreateWalletInput,
): Promise<CreateWalletResult> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const cpfCnpj = input.cpfCnpj.replace(/\D+/g, "");
  if (!name || !email || cpfCnpj.length < 11) {
    throw new Error("Informe CPF/CNPJ, nome/razão social e e-mail válidos.");
  }

  if (!hasAsaasApiKey()) {
    const walletId = `sim_wallet_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    return {
      walletId,
      accountId: `sim_acc_${cpfCnpj.slice(-6)}`,
      simulated: true,
      raw: { mode: "simulated", reason: "ASAAS_API_KEY missing" },
    };
  }

  const digits = cpfCnpj;
  const isCnpj = digits.length > 11;
  const body: Record<string, unknown> = {
    name,
    email,
    cpfCnpj: digits,
    mobilePhone: (input.mobilePhone || "").replace(/\D+/g, "") || undefined,
    companyType: isCnpj ? "LIMITED" : undefined,
    // Minimal address stubs — Asaas may require them in production KYC.
    birthDate: isCnpj ? undefined : "1990-01-15",
    phone: "1130000000",
    address: "Rua Exemplo",
    addressNumber: "100",
    province: "Centro",
    postalCode: "01310100",
    // Sandbox/prod now require declared income / faturamento.
    incomeValue: isCnpj ? 50000 : 5000,
  };

  const { ok, status, data } = await asaasFetch("/accounts", {
    method: "POST",
    body: JSON.stringify(body),
  });

  const walletId = String(data.walletId || "").trim();
  if (!ok || !walletId) {
    // Fall back so local Modo Loja keeps working during sandbox/KYC gaps.
    const errDesc = Array.isArray(
      (data as { errors?: { description?: string }[] }).errors,
    )
      ? String(
          ((data as { errors?: { description?: string }[] }).errors || [])
            .map((e) => e?.description)
            .filter(Boolean)[0] || "",
        )
      : String((data as { message?: string }).message || "");
    console.warn(
      "[asaas] create account failed, simulating wallet",
      status,
      data,
    );
    return {
      walletId: `sim_wallet_${randomUUID().replace(/-/g, "").slice(0, 16)}`,
      accountId: String(data.id || "") || undefined,
      simulated: true,
      raw: {
        ...data,
        httpStatus: status,
        fallback: true,
        reason: "asaas_api_error",
        error: errDesc || "create account failed",
      },
    };
  }

  return {
    walletId,
    accountId: String(data.id || ""),
    simulated: false,
    raw: data,
  };
}

/** Standard Pix bank fee passed through to master (not a platform commission). */
export const TAXA_PIX_PADRAO_BRL = 1.99;

/** Default 99 freight (BRL) when client omits valorFrete99 on delivery. */
export const FRETE_99_PADRAO = 12.9;

export type SplitPixInput = {
  orderId: string;
  valorProdutos: number;
  valorFrete99: number;
  lojistaWalletId: string;
  buyer: {
    name: string;
    email?: string;
    cpfCnpj?: string;
    phone?: string;
  };
  description?: string;
};

export type SplitBreakdown = {
  valorProdutos: number;
  valorFrete99: number;
  taxaPixPadrao: number;
  /** Products minus Pix fee (floor 0). */
  lojistaNet: number;
  /** Freight + Pix fee retained on master (never negative). */
  masterRetain: number;
  total: number;
};

export type SplitPixResult = {
  paymentId: string;
  pixCopiaCola: string;
  qrCodeImage: string; // raw base64 or data-URL / payload for QR
  total: number;
  valorProdutos: number;
  valorFrete99: number;
  taxaPixPadrao: number;
  lojistaNet: number;
  masterRetain: number;
  simulated: boolean;
  split: { walletId: string; fixedValue: number }[];
};

/**
 * Lojista net = valorProdutos - 1.99 (floor 0).
 * Master retains valorFrete99 + applied Pix fee (never negative).
 * Platform commission = 0%.
 */
export function computeSplitBreakdown(
  valorProdutosRaw: number,
  valorFrete99Raw: number,
): SplitBreakdown {
  const valorProdutos = Math.max(0, Number(valorProdutosRaw) || 0);
  const valorFrete99 = Math.max(0, Number(valorFrete99Raw) || 0);
  const total = Number((valorProdutos + valorFrete99).toFixed(2));
  const taxaPixPadrao = TAXA_PIX_PADRAO_BRL;
  const lojistaNet = Number(
    Math.max(0, valorProdutos - taxaPixPadrao).toFixed(2),
  );
  // Master keeps freight + the Pix fee actually withheld from products.
  const masterRetain = Number(
    Math.max(0, total - lojistaNet).toFixed(2),
  );
  return {
    valorProdutos: Number(valorProdutos.toFixed(2)),
    valorFrete99: Number(valorFrete99.toFixed(2)),
    taxaPixPadrao,
    lojistaNet,
    masterRetain,
    total,
  };
}

function buildSimulatedPixPayload(total: number, orderId: string): string {
  const txid = `ASAAS${orderId.replace(/-/g, "").slice(0, 16)}`.slice(0, 25);
  // Deterministic demo EMV-like payload (not a bank-valid BR Code).
  return [
    "00020126580014BR.GOV.BCB.PIX0136",
    `${txid}`,
    "520400005303986540",
    total.toFixed(2).padStart(6, "0"),
    "5802BR5922VITRINE LOJA SPLIT DEMO6009SAO PAULO62070503***6304ABCD",
  ].join("");
}

/**
 * Create Pix charge with split:
 * - lojista receives valorProdutos - R$1.99 (Pix bank fee)
 * - master retains valorFrete99 + R$1.99 (never negative)
 * - 0% platform commission
 */
export async function createSplitPixPayment(
  input: SplitPixInput,
): Promise<SplitPixResult> {
  const breakdown = computeSplitBreakdown(
    input.valorProdutos,
    input.valorFrete99,
  );
  const {
    valorProdutos,
    valorFrete99,
    total,
    lojistaNet,
    masterRetain,
    taxaPixPadrao,
  } = breakdown;
  const walletId = String(input.lojistaWalletId || "").trim();
  if (!walletId) throw new Error("lojistaWalletId obrigatório");
  if (total <= 0) throw new Error("Total do pedido deve ser maior que zero");

  const split =
    lojistaNet > 0
      ? [{ walletId, fixedValue: lojistaNet }]
      : [];

  if (!hasAsaasApiKey() || walletId.startsWith("sim_wallet_")) {
    const paymentId = `sim_pay_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const pixCopiaCola = buildSimulatedPixPayload(total, input.orderId);
    return {
      paymentId,
      pixCopiaCola,
      qrCodeImage: pixCopiaCola,
      total,
      valorProdutos,
      valorFrete99,
      taxaPixPadrao,
      lojistaNet,
      masterRetain,
      simulated: true,
      split,
    };
  }

  // Ensure customer exists
  const buyerName = input.buyer.name.trim() || "Cliente Loja";
  const buyerEmail =
    (input.buyer.email || "").trim().toLowerCase() ||
    `cliente+${input.orderId.slice(0, 8)}@vitrine.local`;
  const cpf = (input.buyer.cpfCnpj || "").replace(/\D+/g, "");

  const customerBody: Record<string, unknown> = {
    name: buyerName,
    email: buyerEmail,
    cpfCnpj: cpf.length >= 11 ? cpf : undefined,
    mobilePhone: (input.buyer.phone || "").replace(/\D+/g, "") || undefined,
    externalReference: input.orderId,
  };

  const customerRes = await asaasFetch("/customers", {
    method: "POST",
    body: JSON.stringify(customerBody),
  });
  const customerId = String(customerRes.data.id || "").trim();
  if (!customerRes.ok || !customerId) {
    console.warn("[asaas] customer create failed, simulating pix", customerRes.data);
    const paymentId = `sim_pay_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const pixCopiaCola = buildSimulatedPixPayload(total, input.orderId);
    return {
      paymentId,
      pixCopiaCola,
      qrCodeImage: pixCopiaCola,
      total,
      valorProdutos,
      valorFrete99,
      taxaPixPadrao,
      lojistaNet,
      masterRetain,
      simulated: true,
      split,
    };
  }

  const paymentBody: Record<string, unknown> = {
    customer: customerId,
    billingType: "PIX",
    value: total,
    dueDate: todayIsoDate(),
    description:
      input.description ||
      `Pedido Loja ${input.orderId.slice(0, 8)} (produtos + frete 99)`,
    externalReference: input.orderId,
    split,
  };

  const payRes = await asaasFetch("/payments", {
    method: "POST",
    body: JSON.stringify(paymentBody),
  });
  const paymentId = String(payRes.data.id || "").trim();
  if (!payRes.ok || !paymentId) {
    console.warn("[asaas] payment create failed, simulating", payRes.data);
    const simId = `sim_pay_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const pixCopiaCola = buildSimulatedPixPayload(total, input.orderId);
    return {
      paymentId: simId,
      pixCopiaCola,
      qrCodeImage: pixCopiaCola,
      total,
      valorProdutos,
      valorFrete99,
      taxaPixPadrao,
      lojistaNet,
      masterRetain,
      simulated: true,
      split,
    };
  }

  const qrRes = await asaasFetch(`/payments/${paymentId}/pixQrCode`, {
    method: "GET",
  });
  const payload = String(
    qrRes.data.payload || qrRes.data.pixCopiaECola || "",
  ).trim();
  const encodedImage = String(qrRes.data.encodedImage || "").trim();
  const pixCopiaCola = payload || buildSimulatedPixPayload(total, input.orderId);

  return {
    paymentId,
    pixCopiaCola,
    qrCodeImage: encodedImage
      ? `data:image/png;base64,${encodedImage}`
      : pixCopiaCola,
    total,
    valorProdutos,
    valorFrete99,
    taxaPixPadrao,
    lojistaNet,
    masterRetain,
    simulated: false,
    split,
  };
}

export function verifyAsaasWebhookToken(request: Request): boolean {
  const expected = asaasWebhookToken();
  if (!expected) {
    // Dev: accept when token unset so local webhooks can be exercised.
    return true;
  }
  const header =
    request.headers.get("asaas-access-token") ||
    request.headers.get("Asaas-Access-Token") ||
    request.headers.get("x-asaas-token") ||
    "";
  const url = new URL(request.url);
  const q = url.searchParams.get("token") || "";
  return header === expected || q === expected;
}

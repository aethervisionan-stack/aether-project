import { POST as createWallet } from "../../lojista/criar-carteira-split/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/asaas/create-subaccount
 * Alias → Asaas subaccount / wallet (same as /api/lojista/criar-carteira-split).
 */
export async function POST(request: Request) {
  return createWallet(request);
}

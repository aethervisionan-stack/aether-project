import { POST as checkoutSplit } from "../../loja/checkout-split/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/checkout/asaas
 * Store Pix + split checkout (alias of /api/loja/checkout-split).
 */
export async function POST(request: Request) {
  return checkoutSplit(request);
}

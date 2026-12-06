import { POST as createCheckout } from "../checkout/route";

export const runtime = "nodejs";

/**
 * Alias for production clients that call POST /api/stripe/create-checkout.
 * Implementation lives in /api/stripe/checkout (STRIPE_PRICE_ID + ref_code).
 */
export async function POST(request: Request) {
  return createCheckout(request);
}

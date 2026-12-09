import { handleStripeConnectPost } from "@/lib/saas/stripe-connect-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/stripe/connect
 * Stripe Connect Express (BR) — no Asaas.
 * Merchant email from auth/sites; creates Express account, saves
 * stripe_account_id, returns Account Link onboarding URL.
 */
export async function POST(request: Request) {
  return handleStripeConnectPost(request);
}

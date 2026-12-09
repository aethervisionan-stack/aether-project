import { handleStripeConnectPost } from "@/lib/saas/stripe-connect-handler";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/stripe/connect/onboarding
 * Alias of /api/stripe/connect (kept for existing painel clients).
 */
export async function POST(request: Request) {
  return handleStripeConnectPost(request);
}

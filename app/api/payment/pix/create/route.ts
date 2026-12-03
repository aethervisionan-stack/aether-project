import { NextResponse } from "next/server";
import { startIqCheckout } from "@/lib/iq-payment/startCheckout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * TestLineQi checkout.
 * Omitted locale stays Portuguese: InfinitePay Pix in BRL.
 * `locale=en` / `en-US` starts Stripe in USD (result, upsell, and combo).
 */
export async function POST(req: Request) {
  const result = await startIqCheckout(req, { localeFallback: "pt" });
  return NextResponse.json(result.body, { status: result.status });
}

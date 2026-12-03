import { NextResponse } from "next/server";
import { startIqCheckout } from "@/lib/iq-payment/startCheckout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** English TestLineQi checkout. Omitted locale defaults to en / Stripe / USD. */
export async function POST(req: Request) {
  const result = await startIqCheckout(req, { localeFallback: "en" });
  return NextResponse.json(result.body, { status: result.status });
}

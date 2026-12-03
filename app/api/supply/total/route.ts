import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  try {
    const raw = String(process.env.VISION_TOTAL_SUPPLY || "2000000000").trim();
    const n = Number(raw);
    const value = Number.isFinite(n) && n > 0 ? String(Math.trunc(n)) : "2000000000";
    return new Response(value, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "supply_failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

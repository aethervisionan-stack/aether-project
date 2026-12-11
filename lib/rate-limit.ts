import { NextResponse } from "next/server";

type Bucket = {
  timestamps: number[];
};

const buckets = new Map<string, Bucket>();

/** Best-effort client IP (Vercel / proxies / local). */
export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  const vercel = request.headers.get("x-vercel-forwarded-for")?.trim();
  if (vercel) return vercel.split(",")[0]?.trim().slice(0, 64) || "unknown";
  return "unknown";
}

/**
 * In-memory sliding-window rate limiter (per serverless isolate).
 * Good enough for Hobby / single-region abuse throttling.
 */
export function checkRateLimit(
  key: string,
  opts: { limit: number; windowMs: number },
): { ok: true; remaining: number } | { ok: false; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = Math.max(1_000, opts.windowMs);
  const limit = Math.max(1, opts.limit);
  const cutoff = now - windowMs;
  const bucket = buckets.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] || now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000),
    );
    buckets.set(key, bucket);
    return { ok: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);

  // Opportunistic cleanup to avoid unbounded growth.
  if (buckets.size > 5_000) {
    for (const [k, b] of buckets) {
      b.timestamps = b.timestamps.filter((t) => t > cutoff);
      if (b.timestamps.length === 0) buckets.delete(k);
    }
  }

  return { ok: true, remaining: limit - bucket.timestamps.length };
}

export function rateLimitExceededResponse(retryAfterSec: number): NextResponse {
  return NextResponse.json(
    {
      error: "rate_limited",
      message:
        "Muitas tentativas em pouco tempo. Aguarde alguns segundos e tente de novo.",
      retryAfterSec,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "Cache-Control": "no-store",
      },
    },
  );
}

/** Convenience: rate-limit by IP + route namespace. */
export function enforceIpRateLimit(
  request: Request,
  namespace: string,
  opts: { limit: number; windowMs: number },
): NextResponse | null {
  const ip = clientIpFromRequest(request);
  const result = checkRateLimit(`${namespace}:${ip}`, opts);
  if (result.ok) return null;
  return rateLimitExceededResponse(result.retryAfterSec);
}

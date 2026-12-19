import { NextResponse } from "next/server";
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitExceededResponse,
} from "@/lib/rate-limit";

export { checkRateLimit, clientIpFromRequest };

const pinFailures = new Map<string, number[]>();

export function enforceRouteRateLimit(
  request: Request,
  namespace: string,
  opts: { limit: number; windowMs: number },
  extraKey = "",
): NextResponse | null {
  const ip = clientIpFromRequest(request);
  const key = extraKey
    ? `${namespace}:${ip}:${extraKey}`
    : `${namespace}:${ip}`;
  const result = checkRateLimit(key, opts);
  if (result.ok) return null;
  return rateLimitExceededResponse(result.retryAfterSec);
}

export function enforceAiRateLimit(request: Request): NextResponse | null {
  return enforceRouteRateLimit(request, "ia", {
    limit: 20,
    windowMs: 60_000,
  });
}

export function enforceCommerceRateLimit(
  request: Request,
  namespace: string,
): NextResponse | null {
  return enforceRouteRateLimit(request, namespace, {
    limit: 15,
    windowMs: 60_000,
  });
}

function pinKey(request: Request, storeKey: string): string {
  return `${clientIpFromRequest(request)}:${String(storeKey || "loja").slice(0, 80)}`;
}

export function driverPinLockResponse(
  request: Request,
  storeKey: string,
): NextResponse | null {
  const key = pinKey(request, storeKey);
  const now = Date.now();
  const windowMs = 10 * 60_000;
  const recent = (pinFailures.get(key) || []).filter((t) => t > now - windowMs);
  pinFailures.set(key, recent);
  if (recent.length < 5) return null;
  const retryAfterSec = Math.max(
    1,
    Math.ceil((recent[0] + windowMs - now) / 1000),
  );
  return NextResponse.json(
    {
      error: "rate_limited",
      message: "Muitas tentativas de PIN. Aguarde 10 minutos e tente de novo.",
      retryAfterSec,
    },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSec), "Cache-Control": "no-store" },
    },
  );
}

export function recordDriverPinFailure(request: Request, storeKey: string): void {
  const key = pinKey(request, storeKey);
  const now = Date.now();
  const recent = (pinFailures.get(key) || []).filter(
    (t) => t > now - 10 * 60_000,
  );
  recent.push(now);
  pinFailures.set(key, recent);
}

export function clearDriverPinFailures(request: Request, storeKey: string): void {
  pinFailures.delete(pinKey(request, storeKey));
}

export function resetSecurityRateLimitsForTests(): void {
  pinFailures.clear();
}

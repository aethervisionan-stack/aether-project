import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const PAINEL_COOKIE = "vitrine_painel_session";
const MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days

export type PainelSessionPayload = {
  siteId: string;
  exp: number;
};

function sessionSecret(): string {
  return (
    process.env.PAINEL_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "vitrine-painel-dev-secret"
  );
}

function sign(body: string): string {
  return createHmac("sha256", sessionSecret()).update(body).digest("base64url");
}

export function encodePainelSession(siteId: string): string {
  const payload: PainelSessionPayload = {
    siteId,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_SEC,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${body}.${sign(body)}`;
}

export function decodePainelSession(
  token: string | undefined | null,
): PainelSessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = sign(body);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8"),
    ) as PainelSessionPayload;
    if (!payload?.siteId || !payload.exp) return null;
    if (payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function painelCookieOptions(maxAge = MAX_AGE_SEC) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function readPainelSessionFromCookies(): Promise<PainelSessionPayload | null> {
  const jar = await cookies();
  return decodePainelSession(jar.get(PAINEL_COOKIE)?.value);
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "vitrine_admin_session";
const MAX_AGE_SEC = 60 * 60 * 24 * 7; // 7 days
const FALLBACK_PASSWORD = "vitrine2026";

export type AdminSessionPayload = {
  role: "admin";
  exp: number;
};

/** Master password from env; local fallback for Vitrine Pro. Never log this. */
export function getAdminMasterPassword(): string {
  const fromEnv = String(process.env.ADMIN_MASTER_PASSWORD || "").trim();
  return fromEnv || FALLBACK_PASSWORD;
}

function sessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.PAINEL_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    `admin:${getAdminMasterPassword()}`
  );
}

function sign(body: string): string {
  return createHmac("sha256", sessionSecret()).update(body).digest("base64url");
}

export function encodeAdminSession(): string {
  const payload: AdminSessionPayload = {
    role: "admin",
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_SEC,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  return `${body}.${sign(body)}`;
}

export function decodeAdminSession(
  token: string | undefined | null,
): AdminSessionPayload | null {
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
    ) as AdminSessionPayload;
    if (payload?.role !== "admin" || !payload.exp) return null;
    if (payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function adminCookieOptions(maxAge = MAX_AGE_SEC) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export function passwordsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(String(provided || ""), "utf8");
  const b = Buffer.from(String(expected || ""), "utf8");
  if (a.length !== b.length) {
    // Constant-ish compare against expected to avoid leaking length via early exit
    // on wrong-size inputs — still reject.
    try {
      timingSafeEqual(b, b);
    } catch {
      /* ignore */
    }
    return false;
  }
  try {
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Cookie session or Authorization: Bearer <master password>. */
export async function assertAdminRequest(
  request: Request,
): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (passwordsMatch(token, getAdminMasterPassword())) {
      return { ok: true };
    }
    return { ok: false, status: 401, error: "Não autorizado." };
  }

  const jar = await cookies();
  const session = decodeAdminSession(jar.get(ADMIN_COOKIE)?.value);
  if (session) return { ok: true };
  return { ok: false, status: 401, error: "Não autorizado." };
}

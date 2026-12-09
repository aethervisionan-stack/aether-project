"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  OFFICIAL_APP_URL,
  isDeadVercelAppUrl,
  isLocalHostUrl,
  isUsablePublicAppUrl,
} from "@/lib/site";

let browser: SupabaseClient | null = null;

export function createSupabaseBrowserClient(): SupabaseClient {
  if (browser) return browser;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Falta NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  browser = createBrowserClient(url, key);
  return browser;
}

/**
 * Build an absolute OAuth / magic-link redirect URL.
 * In the browser always use window.location.origin (never SSR-cached env,
 * never dead saas-az5i / saas-77iq aliases, never hardcoded localhost).
 */
export function authRedirectTo(path = "/auth/callback"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined" && window.location?.origin) {
    const origin = window.location.origin.replace(/\/$/, "");
    if (!isDeadVercelAppUrl(origin)) {
      return `${origin}${normalized}`;
    }
    return `${OFFICIAL_APP_URL}${normalized}`;
  }
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
  ];
  for (const raw of candidates) {
    const base = String(raw || "")
      .trim()
      .replace(/\/$/, "");
    if (!base) continue;
    if (isDeadVercelAppUrl(base)) continue;
    if (isLocalHostUrl(base) || isUsablePublicAppUrl(base)) {
      return `${base}${normalized}`;
    }
  }
  if (process.env.VERCEL_ENV === "preview") {
    const vercel = String(process.env.VERCEL_URL || "").trim();
    if (vercel) {
      const host = vercel.replace(/^https?:\/\//i, "").replace(/\/$/, "");
      if (host && !isDeadVercelAppUrl(`https://${host}`)) {
        return `https://${host}${normalized}`;
      }
    }
  }
  return `${OFFICIAL_APP_URL}${normalized}`;
}

/** Client-only: callback URL with ?next= for post-auth landing. */
export function authCallbackRedirectTo(nextPath: string): string {
  const nextBase = nextPath.startsWith("/") ? nextPath : `/${nextPath}`;
  return `${authRedirectTo("/auth/callback")}?next=${encodeURIComponent(nextBase)}`;
}

/** Normalize BR WhatsApp / phone to E.164 (+55…). */
export function toE164Phone(raw: string): string {
  let digits = String(raw || "").replace(/\D+/g, "");
  if (!digits) return "";
  if (digits.startsWith("55") && digits.length >= 12) {
    return `+${digits}`;
  }
  if (digits.length >= 10 && digits.length <= 11) {
    return `+55${digits}`;
  }
  if (raw.trim().startsWith("+")) return `+${digits}`;
  return `+${digits}`;
}

/**
 * Map Supabase Auth errors to clear PT-BR copy.
 * Free-tier email rate limits are the most common signup blocker.
 */
export function mapAuthErrorToPt(err: unknown, fallback: string): string {
  const raw =
    err && typeof err === "object" && "message" in err
      ? String((err as { message?: unknown }).message || "")
      : err instanceof Error
        ? err.message
        : String(err || "");
  const msg = raw.toLowerCase();
  const status =
    err && typeof err === "object" && "status" in err
      ? Number((err as { status?: unknown }).status)
      : NaN;

  if (
    status === 429 ||
    msg.includes("rate limit") ||
    msg.includes("over_email_send_rate_limit") ||
    msg.includes("email rate limit exceeded") ||
    msg.includes("too many requests") ||
    msg.includes("for security purposes, you can only request this after")
  ) {
    return (
      "Limite de e-mails do plano gratuito do Supabase atingido. " +
      "Aguarde alguns minutos ou use Continuar com Google (recomendado)."
    );
  }
  if (msg.includes("user already registered") || msg.includes("already been registered")) {
    return "Este e-mail já possui conta. Entre com a senha ou Continuar com Google.";
  }
  if (msg.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos.";
  }
  if (msg.includes("email not confirmed")) {
    return "Confirme seu e-mail antes de entrar, ou use Continuar com Google.";
  }
  if (
    msg.includes("signup is disabled") ||
    msg.includes("signups not allowed")
  ) {
    return "Cadastro por e-mail temporariamente indisponível. Use Continuar com Google.";
  }
  return raw.trim() || fallback;
}

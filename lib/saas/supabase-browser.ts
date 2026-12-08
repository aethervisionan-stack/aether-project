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

export function authRedirectTo(path = "/auth/callback"): string {
  // Prefer the browser host so auth never jumps to a dead *.vercel.app alias.
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${path}`;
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
      return `${base}${path}`;
    }
  }
  if (process.env.VERCEL_ENV === "preview") {
    const vercel = String(process.env.VERCEL_URL || "").trim();
    if (vercel) {
      const host = vercel.replace(/^https?:\/\//i, "").replace(/\/$/, "");
      return `https://${host}${path}`;
    }
  }
  return `${OFFICIAL_APP_URL}${path}`;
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

"use client";

import {
  authCallbackRedirectTo,
  createSupabaseBrowserClient,
} from "@/lib/saas/supabase-browser";

/** Current Supabase user in the browser, or null. */
export async function getBrowserAuthUser() {
  try {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  } catch {
    return null;
  }
}

/**
 * Start Google OAuth and return to `returnPath` (relative, with ?editar=1).
 * Optional `siteId` becomes `claim=` so the landing page can link the store.
 */
export async function beginGoogleLoginForEdit(args: {
  returnPath: string;
  siteId?: string;
}): Promise<void> {
  let next = args.returnPath.startsWith("/")
    ? args.returnPath
    : `/${args.returnPath}`;
  const siteId = String(args.siteId || "").trim();
  if (siteId) {
    next += `${next.includes("?") ? "&" : "?"}claim=${encodeURIComponent(siteId)}`;
  }
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: authCallbackRedirectTo(next),
      queryParams: { access_type: "offline", prompt: "consent" },
    },
  });
  if (error) throw error;
}

/** Link authenticated Google user to a site (owner_id / e-mail). */
export async function claimSiteIfNeeded(siteId: string): Promise<boolean> {
  const id = String(siteId || "").trim();
  if (!id) return false;
  try {
    const res = await fetch("/api/painel/claim-site", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ siteId: id }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * If logged in → claim (optional) and return true.
 * If not → start Google OAuth toward returnPath and return false (redirect in progress).
 */
export async function ensureGoogleThenEdit(args: {
  returnPath: string;
  siteId?: string;
}): Promise<{ ready: true } | { ready: false; redirecting: true }> {
  const user = await getBrowserAuthUser();
  if (user) {
    if (args.siteId) await claimSiteIfNeeded(args.siteId);
    return { ready: true };
  }
  await beginGoogleLoginForEdit(args);
  return { ready: false, redirecting: true };
}

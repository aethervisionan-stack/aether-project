import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

function resolveSupabaseAdminKey(): string | undefined {
  const service = String(process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const anon = String(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

  // Prefer classic JWT service_role. Invalid/placeholder secrets must not
  // shadow anon — otherwise every admin write 401s in local homologation.
  if (
    service &&
    !/sua_chave|your_|placeholder|xxx/i.test(service) &&
    (service.startsWith("eyJ") || process.env.SUPABASE_FORCE_SERVICE_ROLE === "1")
  ) {
    return service;
  }

  // Optional: allow new sb_secret_* keys when explicitly forced.
  if (
    service &&
    process.env.SUPABASE_FORCE_SERVICE_ROLE === "1" &&
    service.startsWith("sb_secret_")
  ) {
    return service;
  }

  return anon || service || undefined;
}

export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = resolveSupabaseAdminKey();

  if (!url || !key || url.includes("sua_url") || key.includes("sua_chave")) {
    throw new Error(
      "Falta configurar o Supabase. Confira NEXT_PUBLIC_SUPABASE_URL e a chave em .env.local.",
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getSupabaseBrowser(): SupabaseClient {
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Falta configurar o Supabase no navegador. Confira as variáveis em .env.local.",
    );
  }

  browserClient = createClient(url, key);
  return browserClient;
}

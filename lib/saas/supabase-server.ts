import { createServerClient } from "@supabase/ssr";
import { createClient, type User } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";

export async function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Falta NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component without mutable cookies — ignore.
        }
      },
    },
  });
}

function homologUserFromEnv(): User | null {
  const secret = String(process.env.SAAS_HOMOLOG_SECRET || "").trim();
  if (!secret) return null;
  // Never enable homolog auth in Vercel production.
  if (process.env.VERCEL_ENV === "production") return null;
  if (process.env.NODE_ENV === "production" && process.env.VERCEL) return null;

  const userId = String(
    process.env.SAAS_HOMOLOG_USER_ID || "ddbf7f98-c852-42ec-a3fd-b2c39258596b",
  ).trim();
  const email = String(
    process.env.SAAS_HOMOLOG_EMAIL || "homolog@test.local",
  )
    .trim()
    .toLowerCase();
  if (!userId || !email) return null;

  return {
    id: userId,
    email,
    app_metadata: { provider: "homolog", providers: ["homolog"] },
    user_metadata: { homolog: true },
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
  } as User;
}

export async function getSupabaseAuthUser(): Promise<User | null> {
  try {
    const headerStore = await headers();
    const authorization = String(headerStore.get("authorization") || "").trim();
    const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";

    // Local/E2E homologation: Authorization: Bearer <SAAS_HOMOLOG_SECRET>
    const homologSecret = String(process.env.SAAS_HOMOLOG_SECRET || "").trim();
    if (bearer && homologSecret && bearer === homologSecret) {
      const homolog = homologUserFromEnv();
      if (homolog) return homolog;
    }

    // API clients: Authorization: Bearer <supabase access_token>
    if (bearer && bearer !== homologSecret && bearer.split(".").length >= 3) {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (url && key) {
        const supabase = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data } = await supabase.auth.getUser(bearer);
        if (data.user) return data.user;
      }
    }

    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  } catch {
    return null;
  }
}

"use client";

import { Lock, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";

export function ClienteAreaHeaderLink() {
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    let mounted = true;
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (mounted) setLoggedIn(Boolean(data.session));
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
        if (mounted) setLoggedIn(Boolean(session));
      });
      return () => {
        mounted = false;
        sub.subscription.unsubscribe();
      };
    } catch {
      return () => {
        mounted = false;
      };
    }
  }, []);

  return (
    <Link
      href="/painel"
      className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D1D1F] shadow-sm transition hover:bg-[#F5F5F7]"
    >
      {loggedIn ? (
        <UserRound className="size-3.5 text-emerald-600" aria-hidden />
      ) : (
        <Lock className="size-3.5 text-[#6E6E73]" aria-hidden />
      )}
      {loggedIn ? "Meu Painel" : "Área do Cliente"}
    </Link>
  );
}

"use client";

import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import { vt } from "@/components/saas/VitrineShell";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";

function gerenciarPathWithQuery(search: URLSearchParams): string {
  const keep = new URLSearchParams();
  for (const key of ["ativado", "slug", "session_id", "stripe_connect", "tab"]) {
    const value = search.get(key);
    if (value) keep.set(key, value);
  }
  const qs = keep.toString();
  return qs ? `/painel/gerenciar?${qs}` : "/painel/gerenciar";
}

export function PainelLoginClient() {
  const router = useRouter();
  const search = useSearchParams();
  const nextPath = gerenciarPathWithQuery(search);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    search.get("error") || null,
  );

  useEffect(() => {
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          router.replace(nextPath);
        }
      });
    } catch {
      /* missing env */
    }
  }, [router, nextPath]);

  async function demoLogin() {
    setDemoLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/painel/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demo: true }),
      });
      const data = (await res.json()) as { error?: string; redirect?: string };
      if (!res.ok) throw new Error(data.error || "Demo indisponível.");
      router.replace(data.redirect || nextPath);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no modo demo.");
      setDemoLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-4 sm:max-w-lg">
      <ClientAuthPanel
        variant="cliente"
        showModeSwitch
        initialMode="entrar"
        nextPath={nextPath}
        title="Entrar no painel"
        subtitle="Prefira Continuar com Google. Sites com owner_id ou owner_email da sua conta."
        onAuthenticated={() => {
          router.replace(nextPath);
          router.refresh();
        }}
      />

      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={demoLoading}
        onClick={() => void demoLogin()}
        className={`w-full ${vt.btnGhost} text-zinc-500`}
      >
        {demoLoading ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />
            Entrando em demonstração…
          </span>
        ) : (
          "Entrar em modo demonstração (Testes)"
        )}
      </button>
    </div>
  );
}

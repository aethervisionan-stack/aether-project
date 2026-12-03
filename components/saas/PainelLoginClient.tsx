"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";

export function PainelLoginClient() {
  const router = useRouter();
  const search = useSearchParams();
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    search.get("error") || null,
  );

  useEffect(() => {
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session) {
          router.replace("/painel/gerenciar");
        }
      });
    } catch {
      /* missing env */
    }
  }, [router]);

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
      router.replace(data.redirect || "/painel/gerenciar");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no modo demo.");
      setDemoLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <ClientAuthPanel
        nextPath="/painel/gerenciar"
        title="Área do Cliente"
        subtitle="Entre com Google, e-mail (OTP) ou SMS. Seu painel carrega os sites vinculados à sua conta."
        onAuthenticated={() => {
          router.replace("/painel/gerenciar");
          router.refresh();
        }}
      />

      {error && (
        <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={demoLoading}
        onClick={() => void demoLogin()}
        className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs font-medium text-slate-400 transition hover:bg-white/10 hover:text-slate-200 disabled:opacity-70"
      >
        {demoLoading ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="size-3.5 animate-spin" />
            Entrando em demonstração…
          </span>
        ) : (
          "Entrar em modo demonstração (Testes)"
        )}
      </button>

      <p className="text-center text-sm text-slate-400">
        <Link href="/" className="text-emerald-300 hover:underline">
          Voltar para Vitrine
        </Link>
      </p>
    </div>
  );
}

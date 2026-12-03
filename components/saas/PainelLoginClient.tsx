"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { sanitizeDomainSlug } from "@/lib/saas/domain";

export function PainelLoginClient() {
  const router = useRouter();
  const [mode, setMode] = useState<"dominio" | "whatsapp">("dominio");
  const [dominio, setDominio] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [codigo, setCodigo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function login(opts?: { demo?: boolean }) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/painel/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          opts?.demo
            ? { demo: true }
            : {
                dominio: mode === "dominio" ? dominio : undefined,
                whatsapp: mode === "whatsapp" ? whatsapp : undefined,
                codigo,
              },
        ),
      });
      const data = (await res.json()) as {
        error?: string;
        redirect?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível entrar.");
      }
      router.replace(data.redirect || "/painel/gerenciar");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no login.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="rounded-3xl border border-white/10 bg-[#0c2744]/85 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-emerald-200">
          <ShieldCheck className="size-3.5" aria-hidden />
          Área do cliente
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Entrar no Painel
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          Use o domínio registrado ou o WhatsApp + o código de 6 dígitos gerado
          no pagamento.
        </p>

        <div className="mt-5 inline-flex rounded-2xl border border-white/10 bg-white/5 p-1">
          <button
            type="button"
            onClick={() => setMode("dominio")}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              mode === "dominio"
                ? "bg-emerald-400 text-[#062018]"
                : "text-slate-300"
            }`}
          >
            Domínio
          </button>
          <button
            type="button"
            onClick={() => setMode("whatsapp")}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              mode === "whatsapp"
                ? "bg-emerald-400 text-[#062018]"
                : "text-slate-300"
            }`}
          >
            WhatsApp
          </button>
        </div>

        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void login();
          }}
        >
          {mode === "dominio" ? (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                Domínio
              </span>
              <div className="flex overflow-hidden rounded-2xl border border-white/10 bg-[#081a2e]">
                <input
                  value={dominio}
                  onChange={(e) =>
                    setDominio(sanitizeDomainSlug(e.target.value))
                  }
                  placeholder="suaempresa"
                  className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500"
                  autoComplete="off"
                  disabled={loading}
                />
                <span className="flex items-center border-l border-white/10 px-3 text-sm text-slate-400">
                  .com.br
                </span>
              </div>
            </label>
          ) : (
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                WhatsApp
              </span>
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="11 99999-8888"
                className="w-full rounded-2xl border border-white/10 bg-[#081a2e] px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500"
                disabled={loading}
              />
            </label>
          )}

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              Código de acesso (6 dígitos)
            </span>
            <input
              value={codigo}
              onChange={(e) =>
                setCodigo(e.target.value.replace(/\D+/g, "").slice(0, 6))
              }
              inputMode="numeric"
              pattern="[0-9]{6}"
              placeholder="••••••"
              className="w-full rounded-2xl border border-white/10 bg-[#081a2e] px-3 py-3 font-mono text-lg tracking-[0.35em] text-white outline-none placeholder:tracking-[0.35em] placeholder:text-slate-500"
              disabled={loading}
              required={!loading}
            />
          </label>

          {error && (
            <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-4 py-3.5 text-sm font-bold text-[#062018] transition hover:bg-emerald-300 disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Entrando…
              </>
            ) : (
              "Entrar no painel"
            )}
          </button>
        </form>

        <div className="mt-5 space-y-2 border-t border-white/10 pt-5">
          <button
            type="button"
            disabled={loading}
            onClick={() => void login({ demo: true })}
            className="w-full rounded-2xl border border-cyan-300/25 bg-cyan-400/10 px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/15 disabled:opacity-70"
          >
            Modo Demonstração / Esqueci meu código
          </button>
          <p className="text-center text-xs text-slate-400">
            Entra no último site ativo para testes locais.
          </p>
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-slate-400">
        <Link href="/" className="text-emerald-300 hover:underline">
          Voltar para Vitrine
        </Link>
      </p>
    </div>
  );
}

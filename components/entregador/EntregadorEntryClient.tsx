"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sanitizeDomainSlug } from "@/lib/saas/domain";

export function EntregadorEntryClient() {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enter() {
    const store = sanitizeDomainSlug(slug);
    const code = pin.replace(/\D+/g, "").slice(0, 4);
    if (!store || code.length !== 4) {
      setError("Informe o código da loja e o PIN de 4 dígitos.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams({ slug: store, pin: code });
      const res = await fetch(`/api/entregador?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Loja ou PIN inválido.");
      }
      try {
        window.sessionStorage.setItem(
          `myn-entregador:${store}`,
          JSON.stringify({ pin: code, token: "" }),
        );
      } catch {
        /* o portal pede o PIN de novo se o navegador bloquear */
      }
      router.push(`/entregador/${store}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar.");
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center bg-zinc-950 px-4 py-8 text-white">
      <p className="text-[13px] font-semibold uppercase tracking-wide text-zinc-400">
        Portal do Entregador
      </p>
      <h1 className="mt-2 text-[1.6rem] font-semibold leading-tight">
        Entre com o código da loja
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-zinc-300">
        Digite o slug da loja e o PIN de 4 dígitos. Você cai direto nas entregas em rota.
      </p>
      <label className="mt-6 block text-[13px] font-semibold text-zinc-200">
        Código da loja
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          placeholder="ex.: pizzariadojoao"
          autoCapitalize="none"
          autoCorrect="off"
          className="mt-1 min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-[16px] font-semibold text-white"
        />
      </label>
      <label className="mt-3 block text-[13px] font-semibold text-zinc-200">
        PIN de 4 dígitos
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D+/g, "").slice(0, 4))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="0000"
          className="mt-1 min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-center text-[28px] font-semibold tracking-[0.4em] text-white"
        />
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={() => void enter()}
        className="mt-4 inline-flex min-h-14 items-center justify-center rounded-2xl bg-white text-[16px] font-semibold text-zinc-950 disabled:opacity-40"
      >
        {busy ? "Entrando…" : "Abrir entregas"}
      </button>
      {error ? (
        <p className="mt-3 text-[14px] font-semibold text-amber-300">{error}</p>
      ) : null}
    </main>
  );
}

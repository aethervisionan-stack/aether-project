"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { beginGoogleLoginForEdit } from "@/lib/saas/google-edit-auth";

type Props = {
  returnPath: string;
  dismissHref?: string;
  onDismiss?: () => void;
};

export function GoogleLoginGate({
  returnPath,
  dismissHref = "/",
  onDismiss,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function continuar() {
    setBusy(true);
    setError(null);
    try {
      await beginGoogleLoginForEdit({ returnPath });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir o login do Google.",
      );
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 text-zinc-950 shadow-[0_24px_80px_-32px_rgba(0,0,0,0.45)]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
        Conta M Y N
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
        Continuar com o Google
      </h2>
      <p className="mt-3 text-[15px] leading-relaxed text-zinc-800">
        Entre com sua conta Google para salvar suas prévias automaticamente e
        garantir acesso imediato à sua loja.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void continuar()}
        className="mt-6 inline-flex h-12 w-full items-center justify-center gap-3 rounded-full bg-zinc-950 px-5 text-[15px] font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : null}
        Continuar com o Google
      </button>
      {error ? (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="mt-5 block w-full text-center text-[13px] text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline"
        >
          Apenas navegar na página inicial por enquanto
        </button>
      ) : (
        <Link
          href={dismissHref}
          className="mt-5 block text-center text-[13px] text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline"
        >
          Apenas navegar na página inicial por enquanto
        </Link>
      )}
    </div>
  );
}

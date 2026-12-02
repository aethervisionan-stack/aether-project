"use client";

import { Loader2, ShieldCheck, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

type Props = {
  open: boolean;
  siteId: string;
  dominio: string;
  onClose: () => void;
  onPublished: () => void;
};

export function CheckoutModal({
  open,
  siteId,
  dominio,
  onClose,
  onPublished,
}: Props) {
  const titleId = useId();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function simulatePayment() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/publish-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: siteId }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(
          data.error ||
            "Não foi possível confirmar a publicação. Tente de novo.",
        );
      }
      onPublished();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Algo deu errado. Tente publicar novamente.",
      );
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#0d1f1c] text-[#e8f4f1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute inset-x-0 top-0 h-28 bg-[radial-gradient(circle_at_top,rgba(125,255,200,0.22),transparent_70%)]" />
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-full bg-white/10 p-2 text-white/80 hover:bg-white/15"
          aria-label="Fechar"
        >
          <X className="size-4" />
        </button>

        <div className="relative space-y-5 p-6 pt-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-200">
            <ShieldCheck className="size-3.5" aria-hidden />
            Checkout seguro
          </div>

          <div>
            <h2
              id={titleId}
              className="font-[family-name:var(--font-vt-display)] text-2xl font-semibold tracking-tight"
            >
              Publique {dominio}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              Ative o domínio da sua empresa com taxa única de setup e
              hospedagem mensal. O pagamento abaixo é só uma simulação nesta
              prévia.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-white/65">Ativação</span>
              <span className="text-lg font-semibold">R$ 150</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-white/10 pt-2">
              <span className="text-sm text-white/65">Mensalidade</span>
              <span className="text-lg font-semibold">R$ 50/mês</span>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={simulatePayment}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(120deg,#7dffc8,#ffe08a)] px-4 py-3.5 text-sm font-bold text-[#06221f] transition hover:brightness-105 disabled:opacity-70"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Confirmando pagamento…
              </>
            ) : (
              "Simular pagamento e publicar"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

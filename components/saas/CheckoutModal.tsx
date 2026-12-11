"use client";

import { CheckCircle2, Loader2, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  formatBRLFromCentavos,
  PRECO_MENSAL_CENTAVOS,
} from "@/lib/saas/afiliados";

type Props = {
  open: boolean;
  siteId: string;
  dominio: string;
  ativacaoLabel?: string;
  ativacaoDetalhe?: string;
  onClose: () => void;
  onPublished: (payload?: {
    dominio?: string;
    dominio_status?: string;
    mensagem?: string;
    codigo_acesso?: string;
  }) => void;
};

const MENSAL_LABEL = `${formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS)}/mês`;

export function CheckoutModal({
  open,
  siteId,
  dominio,
  ativacaoLabel = "R$ 300",
  ativacaoDetalhe = `Hoje só a criação do site — ${MENSAL_LABEL} após 30 dias`,
  onClose,
  onPublished,
}: Props) {
  const titleId = useId();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [accessCode, setAccessCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setLoading(false);
      setError(null);
      setSuccessMsg(null);
      setAccessCode(null);
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, loading]);

  if (!open) return null;

  async function simulatePayment() {
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    setAccessCode(null);
    try {
      const res = await fetch("/api/publish-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: siteId, dominio }),
      });
      const data = (await res.json()) as {
        error?: string;
        dominio?: string;
        dominio_status?: string;
        mensagem?: string;
        codigo_acesso?: string;
      };
      if (!res.ok) {
        throw new Error(
          data.error ||
            "Não foi possível confirmar a publicação. Tente de novo.",
        );
      }
      const msg =
        data.mensagem ||
        `Seu domínio ${data.dominio || dominio} foi reservado e estará no ar em instantes!`;
      setSuccessMsg(msg);
      setAccessCode(data.codigo_acesso || null);
      window.setTimeout(() => {
        onPublished({
          dominio: data.dominio || dominio,
          dominio_status: data.dominio_status,
          mensagem: msg,
          codigo_acesso: data.codigo_acesso,
        });
      }, 2200);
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
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-6 sm:items-center sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={() => {
        if (!loading && !successMsg) onClose();
      }}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-[#0d1f1c] text-[#e8f4f1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute inset-x-0 top-0 h-28 bg-[radial-gradient(circle_at_top,rgba(125,255,200,0.22),transparent_70%)]" />
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="absolute right-3 top-3 z-10 rounded-full bg-white/10 p-2 text-white/80 hover:bg-white/15 disabled:opacity-50"
          aria-label="Fechar"
        >
          <X className="size-4" />
        </button>

        <div className="relative space-y-5 p-6 pt-8 sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-200">
            <ShieldCheck className="size-3.5" aria-hidden />
            Pagamento seguro
          </div>

          <div>
            <h2
              id={titleId}
              className="font-[family-name:var(--font-vt-display)] text-2xl font-semibold tracking-tight"
            >
              Publique {dominio}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              Domínio oficial <strong className="text-white">{dominio}</strong>{" "}
              INCLUSO no plano — Ative agora por{" "}
              <strong className="text-white">{ativacaoLabel}</strong> (
              {ativacaoDetalhe}) no cartão de crédito.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm text-white/65">Ativação</span>
              <span className="text-lg font-semibold">{ativacaoLabel}</span>
            </div>
            <p className="mt-1 text-xs text-white/55">{ativacaoDetalhe}</p>
            <div className="mt-2 flex items-baseline justify-between gap-3 border-t border-white/10 pt-2">
              <span className="text-sm text-white/65">Próximos meses</span>
              <span className="text-lg font-semibold">{MENSAL_LABEL}</span>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          )}

          {successMsg && (
            <div className="space-y-3">
              <p className="flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                {successMsg}
              </p>
              {accessCode && (
                <div className="rounded-2xl border border-cyan-300/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-50">
                  <p className="font-medium leading-relaxed">
                    Guarde seu acesso ao Painel de Edição:{" "}
                    <Link
                      href="/painel"
                      className="underline decoration-cyan-200/60 underline-offset-2"
                    >
                      /painel
                    </Link>{" "}
                    • Código:{" "}
                    <span className="font-mono text-base tracking-[0.2em] text-white">
                      {accessCode}
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          {!successMsg && (
            <button
              type="button"
              onClick={simulatePayment}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(120deg,#7dffc8,#ffe08a)] px-4 py-3.5 text-sm font-bold text-[#06221f] transition hover:brightness-105 disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Reservando domínio e ativando…
                </>
              ) : (
                "Simular pagamento e ativar domínio"
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  formatBRLFromCentavos,
  PRECO_MENSAL_CENTAVOS,
} from "@/lib/saas/afiliados";
import { Badge, Button, Modal } from "@/components/saas/ui";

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

const PAY_STEPS = [
  "Confirmar plano",
  "Pagamento seguro",
  "Domínio no ar",
] as const;

export function CheckoutModal({
  open,
  siteId,
  dominio,
  ativacaoLabel = "R$ 100",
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
    }
  }, [open]);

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

  const stepIndex = successMsg ? 2 : loading ? 1 : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={loading || Boolean(successMsg)}
      titleId={titleId}
      className="max-w-md"
    >
      <div className="space-y-5">
        <Badge tone="blue" className="gap-1.5">
          <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden />
          Pagamento seguro
        </Badge>

        <div>
          <h2
            id={titleId}
            className="pr-8 text-2xl font-semibold tracking-tight text-[#1D1D1F]"
          >
            Publique {dominio}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6E6E73]">
            Domínio oficial <strong className="text-[#1D1D1F]">{dominio}</strong>{" "}
            INCLUSO no plano — Ative agora por{" "}
            <strong className="text-[#1D1D1F]">{ativacaoLabel}</strong> (
            {ativacaoDetalhe}) no cartão de crédito.
          </p>
        </div>

        <ol className="flex items-center gap-2">
          {PAY_STEPS.map((label, i) => {
            const active = i === stepIndex;
            const passed = i < stepIndex;
            return (
              <li key={label} className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div
                  className={`h-1 rounded-full transition-all duration-300 ${
                    passed || active ? "bg-[#0071E3]" : "bg-[#F5F5F7]"
                  }`}
                />
                <span
                  className={`truncate text-[11px] font-semibold ${
                    active ? "text-[#1D1D1F]" : "text-[#6E6E73]"
                  }`}
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="rounded-2xl border border-black/5 bg-[#F5F5F7] p-4">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-[#6E6E73]">Ativação</span>
            <span className="text-lg font-semibold tracking-tight text-[#1D1D1F]">
              {ativacaoLabel}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#6E6E73]">{ativacaoDetalhe}</p>
          <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-black/5 pt-3">
            <span className="text-sm text-[#6E6E73]">Próximos meses</span>
            <span className="text-lg font-semibold tracking-tight text-[#1D1D1F]">
              {MENSAL_LABEL}
            </span>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {successMsg && (
          <div className="space-y-3">
            <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden
              />
              {successMsg}
            </p>
            {accessCode && (
              <div className="rounded-2xl border border-[#0071E3]/20 bg-[#0071E3]/5 px-4 py-3 text-sm text-[#1D1D1F]">
                <p className="font-medium leading-relaxed">
                  Guarde seu acesso ao Painel de Edição:{" "}
                  <Link
                    href="/painel"
                    className="font-semibold text-[#0071E3] underline underline-offset-2"
                  >
                    /painel
                  </Link>{" "}
                  • Código:{" "}
                  <span className="font-mono text-base tracking-[0.2em] text-[#1D1D1F]">
                    {accessCode}
                  </span>
                </p>
              </div>
            )}
          </div>
        )}

        {!successMsg && (
          <Button
            variant="blue"
            fullWidth
            onClick={() => void simulatePayment()}
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Reservando domínio e ativando…
              </>
            ) : (
              "Simular pagamento e ativar domínio"
            )}
          </Button>
        )}
      </div>
    </Modal>
  );
}

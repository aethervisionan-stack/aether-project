"use client";

import { CheckCircle2, Loader2, Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  resolveDominioFqdn,
  sanitizeDomainSlug,
  type TipoDominio,
} from "@/lib/saas/domain";

type CheckResponse = {
  disponivel?: boolean;
  dominio?: string;
  slug?: string;
  alternativas?: string[];
  mensagem?: string;
  error?: string;
};

type DomainStatus = {
  checking: boolean;
  disponivel: boolean | null;
  fqdn: string;
};

type Props = {
  value: string;
  onChange: (slug: string) => void;
  disabled?: boolean;
  /** When false, skip auto-debounce (button-only). Default true. */
  autoCheck?: boolean;
  /** Free subdomain checks Supabase uniqueness; .com.br uses Registro.br. */
  tipoDominio?: TipoDominio;
  /** Ignore this site id when checking slug uniqueness (edit flows). */
  excludeSiteId?: string;
  label?: ReactNode;
  className?: string;
  onStatusChange?: (status: DomainStatus) => void;
};

export function DomainAvailabilityField({
  value,
  onChange,
  disabled,
  autoCheck = true,
  tipoDominio = "dominio_proprio",
  excludeSiteId,
  label = "Domínio desejado",
  className,
  onStatusChange,
}: Props) {
  const isSub = tipoDominio === "subdominio_gratis";
  const suffix = isSub ? ".mynewstore.com.br" : ".com.br";
  const [checking, setChecking] = useState(false);
  const [disponivel, setDisponivel] = useState<boolean | null>(null);
  const [fqdn, setFqdn] = useState("");
  const [alternativas, setAlternativas] = useState<string[]>([]);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);
  const onStatusRef = useRef(onStatusChange);
  onStatusRef.current = onStatusChange;

  useEffect(() => {
    onStatusRef.current?.({ checking, disponivel, fqdn });
  }, [checking, disponivel, fqdn]);

  async function runCheck(slug: string) {
    const clean = sanitizeDomainSlug(slug);
    if (!clean) {
      setDisponivel(null);
      setFqdn("");
      setAlternativas([]);
      setMensagem(null);
      setError(null);
      setChecking(false);
      return;
    }

    const id = ++reqId.current;
    setChecking(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        dominio: clean,
        tipo: tipoDominio,
      });
      if (excludeSiteId) params.set("excludeSiteId", excludeSiteId);
      const res = await fetch(`/api/domain/check?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });
      const data = (await res.json()) as CheckResponse;
      if (id !== reqId.current) return;
      if (!res.ok) {
        setDisponivel(false);
        setFqdn(
          data.dominio ||
            resolveDominioFqdn(clean, tipoDominio) ||
            `${clean}${suffix}`,
        );
        setAlternativas([]);
        setError(data.error || data.mensagem || "Falha ao verificar endereço.");
        return;
      }
      setDisponivel(Boolean(data.disponivel));
      setFqdn(
        data.dominio ||
          resolveDominioFqdn(clean, tipoDominio) ||
          `${clean}${suffix}`,
      );
      setAlternativas(
        Array.isArray(data.alternativas) ? data.alternativas.slice(0, 3) : [],
      );
      setMensagem(data.mensagem || null);
      if (!data.disponivel) {
        setError(data.mensagem || "Este endereço não está disponível.");
      } else {
        setError(null);
      }
    } catch (err) {
      if (id !== reqId.current) return;
      setDisponivel(null);
      setError(
        err instanceof Error
          ? err.message
          : isSub
            ? "Não foi possível verificar a disponibilidade."
            : "Não foi possível consultar o Registro.br.",
      );
    } finally {
      if (id === reqId.current) setChecking(false);
    }
  }

  useEffect(() => {
    if (!autoCheck) return;
    if (!value.trim()) {
      setDisponivel(null);
      setFqdn("");
      setAlternativas([]);
      setMensagem(null);
      setError(null);
      setChecking(false);
      return;
    }
    setDisponivel(null);
    const t = window.setTimeout(
      () => {
        void runCheck(value);
      },
      isSub ? 350 : 600,
    );
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on value/tipo
  }, [value, autoCheck, tipoDominio, excludeSiteId]);

  function pickAlternative(alt: string) {
    const slug = sanitizeDomainSlug(alt);
    onChange(slug);
  }

  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="flex overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <input
          required
          value={value}
          onChange={(e) => onChange(sanitizeDomainSlug(e.target.value))}
          placeholder="suaempresa"
          className="wiz-input min-w-0 flex-1 rounded-none border-0 shadow-none"
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
        />
        <span className="flex shrink-0 items-center border-l border-slate-200/80 px-3 text-sm text-slate-400">
          {suffix}
        </span>
      </div>
      {isSub && value.trim() ? (
        <p className="mt-1.5 text-xs text-slate-500">
          Prévia:{" "}
          <span className="font-medium text-slate-700">
            {sanitizeDomainSlug(value) || "…"}.mynewstore.com.br
          </span>
        </p>
      ) : null}

      {!isSub ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={disabled || checking || !value.trim()}
            onClick={() => void runCheck(value)}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 disabled:opacity-60"
          >
            {checking ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
            ) : (
              <Search className="size-3.5" aria-hidden />
            )}
            Verificar disponibilidade
          </button>
          {checking && (
            <span className="text-sm text-slate-400">
              Consultando Registro.br…
            </span>
          )}
        </div>
      ) : checking ? (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          Verificando disponibilidade…
        </p>
      ) : null}

      {!checking && disponivel === true && fqdn && (
        <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 shadow-sm">
          <p className="flex items-start gap-2 font-medium leading-relaxed">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-emerald-600"
              aria-hidden
            />
            <span>
              {isSub ? (
                <>
                  Pronto! <strong>{fqdn}</strong> está livre e incluso
                  gratuitamente na plataforma (SSL).
                </>
              ) : (
                <>
                  Parabéns! <strong>{fqdn}</strong> está disponível e o
                  registro de 1 ano entra na ativação do Domínio Oficial!
                </>
              )}
            </span>
          </p>
        </div>
      )}

      {!checking && disponivel === false && fqdn && (
        <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 shadow-sm">
          <p className="font-medium leading-relaxed">
            {isSub ? (
              <>
                <strong>{fqdn}</strong> não está disponível.{" "}
                {mensagem || "Escolha outro endereço."}
              </>
            ) : (
              <>
                Ops — <strong>{fqdn}</strong> já está registrado. Escolha uma
                das opções livres abaixo (1 clique):
              </>
            )}
          </p>
          {!isSub && alternativas.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {alternativas.map((alt) => (
                <button
                  key={alt}
                  type="button"
                  disabled={disabled}
                  onClick={() => pickAlternative(alt)}
                  className="rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50"
                >
                  {alt}
                </button>
              ))}
            </div>
          ) : null}
          {!isSub && alternativas.length === 0 ? (
            <p className="mt-2 text-xs text-amber-800/80">
              Não achamos alternativas livres agora. Tente outro nome.
            </p>
          ) : null}
          {!isSub && mensagem ? (
            <p className="mt-2 text-xs text-amber-800/70">{mensagem}</p>
          ) : null}
        </div>
      )}

      {error && disponivel !== false && (
        <p className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

/** Expose check state helper for wizard gating via custom event-free polling. */
export function domainLooksReady(
  value: string,
  disponivel: boolean | null,
): boolean {
  return Boolean(sanitizeDomainSlug(value) && disponivel === true);
}

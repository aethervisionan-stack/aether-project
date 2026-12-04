"use client";

import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Store,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import {
  persistAfiliadoRefClient,
  SCRIPTS_VENDA,
  type AfiliadoClienteRow,
  type AfiliadoRecord,
  type AfiliadoSaqueRecord,
  type PixTipo,
} from "@/lib/saas/afiliados";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";

type Stats = {
  sitesCriados: number;
  emNegociacao: number;
  vendasAtivadas: number;
  saldoCentavos: number;
  saldoLabel: string;
  solicitadoCentavos: number;
  solicitadoLabel: string;
  comissaoPorVendaCentavos: number;
  comissaoPorVendaLabel: string;
};

type MePayload = {
  afiliado: AfiliadoRecord;
  tableReady: boolean;
  warning?: string | null;
  stats: Stats;
  clientes: AfiliadoClienteRow[];
  saques: AfiliadoSaqueRecord[];
  error?: string;
};

const PIX_OPTIONS: { value: PixTipo; label: string }[] = [
  { value: "cpf", label: "CPF" },
  { value: "email", label: "E-mail" },
  { value: "telefone", label: "Telefone" },
  { value: "aleatoria", label: "Aleatória" },
];

function statusClienteLabel(row: AfiliadoClienteRow): string {
  if (row.status_pagamento === "ativo") {
    if (row.comissao_status === "solicitado") {
      return "Ativo • Saque solicitado";
    }
    if (row.comissao_status === "pago") {
      return "Ativo • Comissão paga";
    }
    return "Ativo • R$ 150,00 Liberados";
  }
  return "Aguardando Pagamento";
}

export function AfiliadosClient() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savingPix, setSavingPix] = useState(false);
  const [saqueLoading, setSaqueLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [payload, setPayload] = useState<MePayload | null>(null);
  const [pixTipo, setPixTipo] = useState<PixTipo | "">("");
  const [pixChave, setPixChave] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const referralLink = useMemo(() => {
    if (!payload?.afiliado?.codigo) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/?ref=${encodeURIComponent(payload.afiliado.codigo)}`;
  }, [payload?.afiliado?.codigo]);

  const loadMe = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/afiliados/me");
      const data = (await res.json()) as MePayload;
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível carregar o painel.");
      }
      setPayload(data);
      setPixTipo(data.afiliado.pix_tipo || "");
      setPixChave(data.afiliado.pix_chave || "");
      if (data.afiliado.codigo) {
        persistAfiliadoRefClient(data.afiliado.codigo);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (!mounted) return;
        const ok = Boolean(data.session);
        setLoggedIn(ok);
        setAuthChecked(true);
        if (ok) void loadMe();
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
        if (!mounted) return;
        const ok = Boolean(session);
        setLoggedIn(ok);
        setAuthChecked(true);
        if (ok) void loadMe();
        else setPayload(null);
      });
      return () => {
        mounted = false;
        sub.subscription.unsubscribe();
      };
    } catch {
      setAuthChecked(true);
      setError(
        "Supabase Auth não configurado neste ambiente. Confira NEXT_PUBLIC_SUPABASE_URL.",
      );
      return () => {
        mounted = false;
      };
    }
  }, [loadMe]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setError("Não foi possível copiar. Selecione o texto manualmente.");
    }
  }

  async function savePix() {
    setSavingPix(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pix_tipo: pixTipo, pix_chave: pixChave }),
      });
      const data = (await res.json()) as {
        error?: string;
        afiliado?: AfiliadoRecord;
      };
      if (!res.ok) throw new Error(data.error || "Falha ao salvar Pix.");
      setNotice("Chave Pix salva com sucesso.");
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao salvar Pix.");
    } finally {
      setSavingPix(false);
    }
  }

  async function solicitarSaque() {
    setSaqueLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/saque", { method: "POST" });
      const data = (await res.json()) as {
        error?: string;
        status?: string;
        valor_label?: string;
      };
      if (!res.ok) throw new Error(data.error || "Falha ao solicitar saque.");
      setNotice(
        `${data.status || "Solicitado — Pagamento em até 24h"}${
          data.valor_label ? ` · ${data.valor_label}` : ""
        }`,
      );
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no saque.");
    } finally {
      setSaqueLoading(false);
    }
  }

  function criarSiteParaCliente() {
    if (!payload?.afiliado?.codigo) return;
    persistAfiliadoRefClient(payload.afiliado.codigo);
    window.location.href = `/?ref=${encodeURIComponent(payload.afiliado.codigo)}`;
  }

  if (!authChecked) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-500">
        <Loader2 className="size-5 animate-spin" aria-hidden />
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="mx-auto max-w-md">
        <ClientAuthPanel
          nextPath="/afiliados"
          title="Área do Parceiro"
          subtitle="Entre com Google ou e-mail para gerar seu código, acompanhar vendas e solicitar saque Pix."
          onAuthenticated={() => {
            setLoggedIn(true);
            void loadMe();
          }}
        />
      </div>
    );
  }

  const stats = payload?.stats;
  const codigo = payload?.afiliado?.codigo || "…";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold tracking-wide text-emerald-700">
            Vitrine · Parceiros
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Painel do Afiliado
          </h1>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-500">
            Ganhe{" "}
            <strong className="font-semibold text-slate-800">
              R$ 150 por venda ativada
            </strong>{" "}
            via Pix. Seu cliente paga R$ 200 na ativação; R$ 50/mês fica 100%
            com a plataforma.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadMe()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:border-slate-300 disabled:opacity-60"
          >
            <RefreshCw
              className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden
            />
            Atualizar
          </button>
          <Link
            href="/painel/gerenciar"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:border-slate-300"
          >
            Meu Painel
          </Link>
        </div>
      </div>

      {payload?.warning && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {payload.warning}
        </p>
      )}
      {error && (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {notice}
        </p>
      )}

      {loading && !payload ? (
        <div className="flex items-center gap-2 py-12 text-slate-500">
          <Loader2 className="size-5 animate-spin" aria-hidden />
          Carregando seu código e métricas…
        </div>
      ) : (
        <>
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-500">
              Seu link de indicação
            </h2>
            <p className="mt-3 font-mono text-lg font-semibold tracking-wide text-slate-900">
              {codigo}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                readOnly
                value={referralLink}
                className="wiz-input flex-1 text-sm"
                aria-label="Link de indicação"
              />
              <button
                type="button"
                onClick={() => void copyText("link", referralLink)}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
              >
                {copiedKey === "link" ? (
                  <Check className="size-4" aria-hidden />
                ) : (
                  <Copy className="size-4" aria-hidden />
                )}
                {copiedKey === "link" ? "Copiado" : "Copiar"}
              </button>
            </div>
            <button
              type="button"
              onClick={criarSiteParaCliente}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-3 text-sm font-semibold text-emerald-950 transition hover:from-emerald-100 hover:to-teal-100 sm:w-auto"
            >
              <Store className="size-4" aria-hidden />
              Criar Site/Loja para um Cliente Agora
              <ExternalLink className="size-3.5 opacity-70" aria-hidden />
            </button>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Abre a home já marcada com o seu código. Monte a prévia e envie o
              link do preview no WhatsApp do cliente.
            </p>
          </section>

          <section className="grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Sites Criados / Em Negociação"
              value={String(stats?.emNegociacao ?? 0)}
              hint={`${stats?.sitesCriados ?? 0} no total`}
            />
            <StatCard
              label="Vendas Ativadas"
              value={String(stats?.vendasAtivadas ?? 0)}
              hint={stats?.comissaoPorVendaLabel || "R$ 150 / venda"}
            />
            <StatCard
              label="Saldo Pix disponível"
              value={stats?.saldoLabel || "R$ 0,00"}
              hint={
                stats && stats.solicitadoCentavos > 0
                  ? `${stats.solicitadoLabel} em saque`
                  : "R$ 150 por venda ativa"
              }
            />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Chave Pix para comissões
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  CPF, e-mail, telefone ou chave aleatória.
                </p>
              </div>
              <button
                type="button"
                disabled={
                  saqueLoading || !stats || stats.saldoCentavos <= 0
                }
                onClick={() => void solicitarSaque()}
                className="inline-flex items-center gap-2 rounded-2xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
              >
                {saqueLoading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Wallet className="size-4" aria-hidden />
                )}
                Solicitar Saque via Pix
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto]">
              <select
                value={pixTipo}
                onChange={(e) => setPixTipo(e.target.value as PixTipo | "")}
                className="wiz-input"
              >
                <option value="">Tipo da chave</option>
                {PIX_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                value={pixChave}
                onChange={(e) => setPixChave(e.target.value)}
                placeholder="Sua chave Pix"
                className="wiz-input"
              />
              <button
                type="button"
                disabled={savingPix}
                onClick={() => void savePix()}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {savingPix ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : null}
                Salvar
              </button>
            </div>
            {payload?.saques && payload.saques.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
                {payload.saques.slice(0, 5).map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2"
                  >
                    <span>
                      {(s.valor_centavos / 100).toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })}
                    </span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                      {s.status === "solicitado"
                        ? "Solicitado — Pagamento em até 24h"
                        : s.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Clientes indicados
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Empresa</th>
                    <th className="px-4 py-3 font-semibold">Domínio</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Preview</th>
                  </tr>
                </thead>
                <tbody>
                  {(payload?.clientes || []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-8 text-center text-slate-500"
                      >
                        Nenhum cliente ainda. Use seu link ou “Criar Site/Loja
                        para um Cliente Agora”.
                      </td>
                    </tr>
                  ) : (
                    payload!.clientes.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-slate-100 text-slate-800"
                      >
                        <td className="px-4 py-3 font-medium">
                          {row.nome_empresa}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {row.dominio}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              row.status_pagamento === "ativo"
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-amber-50 text-amber-900"
                            }`}
                          >
                            {statusClienteLabel(row)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            href={`/preview/${row.id}`}
                            className="font-semibold text-slate-900 underline-offset-2 hover:underline"
                          >
                            Abrir
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-slate-900">
              Scripts de venda
            </h2>
            {SCRIPTS_VENDA.map((script) => (
              <div
                key={script.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {script.titulo}
                  </h3>
                  <button
                    type="button"
                    onClick={() => void copyText(script.id, script.texto)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    {copiedKey === script.id ? (
                      <Check className="size-3.5" aria-hidden />
                    ) : (
                      <Copy className="size-3.5" aria-hidden />
                    )}
                    {copiedKey === script.id ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <pre className="mt-3 whitespace-pre-wrap font-[family-name:var(--font-afiliado-sans)] text-sm leading-relaxed text-slate-600">
                  {script.texto}
                </pre>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

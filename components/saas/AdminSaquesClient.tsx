"use client";

import { Check, Copy, Loader2, LogOut, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { vt } from "@/components/saas/VitrineShell";
import type {
  AdminAfiliadoRow,
  AdminPendenteItem,
} from "@/lib/saas/admin-saques";

type TabId = "pendentes" | "afiliados";

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminSaquesClient() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [tab, setTab] = useState<TabId>("pendentes");
  const [pendentes, setPendentes] = useState<AdminPendenteItem[]>([]);
  const [afiliados, setAfiliados] = useState<AdminAfiliadoRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/saques", { credentials: "include" });
      if (res.status === 401) {
        setAuthed(false);
        setPendentes([]);
        setAfiliados([]);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Falha ao carregar.");
      }
      setAuthed(true);
      setPendentes(Array.isArray(data.pendentes) ? data.pendentes : []);
      setAfiliados(Array.isArray(data.afiliados) ? data.afiliados : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/saques/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Senha incorreta.");
      }
      setPassword("");
      setAuthed(true);
      await load();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Falha no login.");
      setAuthed(false);
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/saques/login", {
      method: "DELETE",
      credentials: "include",
    });
    setAuthed(false);
    setPendentes([]);
    setAfiliados([]);
  }

  async function copyPix(id: string, chave: string) {
    try {
      await navigator.clipboard.writeText(chave);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
    } catch {
      setError("Não foi possível copiar a chave Pix.");
    }
  }

  async function marcarPago(item: AdminPendenteItem) {
    setPayingId(item.id);
    setError(null);
    try {
      const body =
        item.tipo === "saque"
          ? { action: "marcar_pago", tipo: "saque", id: item.id }
          : {
              action: "marcar_pago",
              tipo: "vip",
              id: item.id,
              afiliado_id: item.afiliado_id,
              nivel: item.vip_nivel,
            };
      const res = await fetch("/api/admin/saques", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Falha ao marcar como pago.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao marcar como pago.");
    } finally {
      setPayingId(null);
    }
  }

  if (authed === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!authed) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className={vt.card}>
          <p className={vt.label}>Admin</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            Saques
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500">
            Entre com a senha mestre para ver pendências Pix e resgates VIP.
          </p>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-password" className={vt.label}>
                Senha
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${vt.input} mt-1.5`}
                placeholder="Senha mestre"
                required
              />
            </div>
            {loginError ? (
              <p className="text-sm text-red-600" role="alert">
                {loginError}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={loginLoading || !password}
              className={`${vt.btnDark} w-full`}
            >
              {loginLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Entrar"
              )}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className={vt.main}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={vt.label}>Admin</p>
          <h1 className={vt.title}>Saques</h1>
          <p className={`${vt.subtitle} mt-1 max-w-xl`}>
            Pendências de Pix e resgates VIP. Marque como pago após transferir.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/radar" className={vt.btnGhost}>
            Radar
          </Link>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className={vt.btnGhost}
            aria-label="Atualizar"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            />
            Atualizar
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className={vt.btnGhost}
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Abas do painel"
        className="inline-flex rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1"
      >
        {(
          [
            {
              id: "pendentes" as const,
              label: "Pendentes",
              count: pendentes.length,
            },
            {
              id: "afiliados" as const,
              label: "Todos Afiliados",
              count: afiliados.length,
            },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-2 text-[13px] font-semibold transition ${
                active
                  ? "bg-[#18181B] text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {t.label}
              <span
                className={`ml-2 tabular-nums ${
                  active ? "text-white/70" : "text-zinc-400"
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      {tab === "pendentes" ? (
        <section className={vt.cardFlush}>
          {loading && pendentes.length === 0 ? (
            <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando…
            </div>
          ) : pendentes.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-zinc-500">
              Nenhuma pendência no momento.
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {pendentes.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-semibold tracking-tight text-zinc-900">
                        {item.nome}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                          item.tipo === "saque"
                            ? "bg-zinc-100 text-zinc-600"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {item.tipo === "saque"
                          ? "Saque"
                          : item.vip_label || "VIP"}
                      </span>
                    </div>
                    <p className="truncate text-[13px] text-zinc-500">
                      {item.email || "—"} ·{" "}
                      <span className="font-medium text-zinc-700">
                        {item.codigo}
                      </span>
                      <span className="text-zinc-400">
                        {" "}
                        · {formatWhen(item.created_at)}
                      </span>
                    </p>
                    {item.tipo === "vip" && item.vip_recompensa ? (
                      <p className="text-[13px] text-zinc-500">
                        {item.vip_recompensa}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[12px] font-medium text-zinc-400">
                        Pix
                        {item.pix_tipo ? ` · ${item.pix_tipo}` : ""}
                      </span>
                      <code className="max-w-[min(100%,18rem)] truncate rounded-lg bg-zinc-50 px-2 py-1 text-[13px] text-zinc-800">
                        {item.pix_chave || "—"}
                      </code>
                      {item.pix_chave ? (
                        <button
                          type="button"
                          onClick={() => void copyPix(item.id, item.pix_chave)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 text-[12px] font-medium text-zinc-700 transition hover:bg-zinc-50"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copiar
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
                    <p className="text-xl font-semibold tabular-nums tracking-tight text-zinc-900">
                      {item.valor_label}
                    </p>
                    <button
                      type="button"
                      disabled={payingId === item.id}
                      onClick={() => void marcarPago(item)}
                      className={vt.btnDark}
                    >
                      {payingId === item.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Marcar como Pago"
                      )}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className={vt.cardFlush}>
          {loading && afiliados.length === 0 ? (
            <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando…
            </div>
          ) : afiliados.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-zinc-500">
              Nenhum afiliado cadastrado.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 text-[12px] font-medium uppercase tracking-wide text-zinc-400">
                    <th className="px-5 py-3 sm:px-6">Parceiro</th>
                    <th className="px-3 py-3">Código</th>
                    <th className="px-3 py-3">Pix</th>
                    <th className="px-3 py-3 tabular-nums">Sacado</th>
                    <th className="px-5 py-3 text-right sm:px-6">Pendências</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {afiliados.map((a) => (
                    <tr key={a.id} className="align-top">
                      <td className="px-5 py-4 sm:px-6">
                        <div className="font-semibold tracking-tight text-zinc-900">
                          {a.nome}
                        </div>
                        <div className="truncate text-[13px] text-zinc-500">
                          {a.email || "—"}
                        </div>
                      </td>
                      <td className="px-3 py-4 font-medium text-zinc-700">
                        {a.codigo}
                      </td>
                      <td className="max-w-[12rem] px-3 py-4">
                        {a.pix_chave ? (
                          <div className="flex items-start gap-2">
                            <code className="truncate text-[13px] text-zinc-700">
                              {a.pix_chave}
                            </code>
                            <button
                              type="button"
                              onClick={() => void copyPix(a.id, a.pix_chave)}
                              className="shrink-0 text-zinc-400 hover:text-zinc-700"
                              aria-label="Copiar Pix"
                            >
                              {copiedId === a.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-4 tabular-nums font-medium text-zinc-900">
                        {a.saques_pagos_label}
                      </td>
                      <td className="px-5 py-4 text-right text-[13px] text-zinc-500 sm:px-6">
                        {a.saques_solicitados + a.vip_pendentes > 0 ? (
                          <span className="font-medium text-amber-700">
                            {a.saques_solicitados} saque
                            {a.saques_solicitados === 1 ? "" : "s"}
                            {a.vip_pendentes > 0
                              ? ` · ${a.vip_pendentes} VIP`
                              : ""}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}

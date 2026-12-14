"use client";

import { Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { vt } from "@/components/saas/VitrineShell";

const NICHOS_RADAR = [
  "Hamburgueria",
  "Pizzaria",
  "Açaí",
  "Sushi",
  "Marmitaria",
  "Salão & Beleza",
  "Barbearia",
  "Disk Bebidas",
] as const;

const selectClass = `${vt.input} bg-white`;

export function AdminRadarClient() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [nicho, setNicho] = useState<string>(NICHOS_RADAR[0]);
  const [nichoOutro, setNichoOutro] = useState("");
  const [cidade, setCidade] = useState("");
  const [capitais, setCapitais] = useState(false);
  const [quantidade, setQuantidade] = useState(15);
  const [buscando, setBuscando] = useState(false);
  const [varrendoNacional, setVarrendoNacional] = useState(false);

  const [texto, setTexto] = useState("");
  const [nichoLista, setNichoLista] = useState<string>(NICHOS_RADAR[0]);
  const [cidadeLista, setCidadeLista] = useState("");
  const [publicando, setPublicando] = useState(false);

  const [resumo, setResumo] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const ping = useCallback(async () => {
    const res = await fetch("/api/admin/saques", { credentials: "include" });
    setAuthed(res.status !== 401);
  }, []);

  useEffect(() => {
    void ping();
  }, [ping]);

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
      if (!res.ok) throw new Error(data.error || "Senha incorreta.");
      setPassword("");
      setAuthed(true);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Falha no login.");
      setAuthed(false);
    } finally {
      setLoginLoading(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/saques/login", { method: "DELETE", credentials: "include" });
    setAuthed(false);
  }

  const nichoEfetivo = nicho === "Outro" ? nichoOutro.trim() : nicho;

  async function buscarLote() {
    setBuscando(true);
    setErro(null);
    setResumo(null);
    try {
      const res = await fetch("/api/admin/radar-global/scan", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nicho: nichoEfetivo,
          cidade,
          capitais,
          quantidade,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        resumo?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "A busca não foi concluída.");
      setResumo(data.resumo || "Lote publicado no Radar Global.");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "A busca não foi concluída.");
    } finally {
      setBuscando(false);
    }
  }

  async function abastecerNacional() {
    setVarrendoNacional(true);
    setErro(null);
    setResumo(null);
    try {
      const res = await fetch("/api/admin/scan-nacional-brasil", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nicho: nichoEfetivo }),
      });
      const data = (await res.json()) as { error?: string; resumo?: string; aviso?: string };
      if (!res.ok) throw new Error(data.error || "Falha no lote nacional.");
      setResumo([data.resumo, data.aviso].filter(Boolean).join(" "));
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha no lote nacional.");
    } finally {
      setVarrendoNacional(false);
    }
  }

  async function publicarLista() {
    setPublicando(true);
    setErro(null);
    setResumo(null);
    try {
      const res = await fetch("/api/admin/radar-global/import", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texto,
          nicho: nichoLista === "Outro" ? "" : nichoLista,
          cidade: cidadeLista,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        resumo?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Não foi possível publicar.");
      setResumo(data.resumo || "Lista publicada no Radar Global.");
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível publicar.");
    } finally {
      setPublicando(false);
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
      <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-6 py-12">
        <div className={vt.card}>
          <p className={vt.label}>Admin</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            Abastecer Radar Global
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500">
            Entre com a senha mestre para publicar lojas da concorrência.
          </p>
          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <label className={vt.label} htmlFor="admin-radar-password">
              Senha
              <input
                id="admin-radar-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${vt.input} mt-1.5`}
                required
              />
            </label>
            {loginError ? (
              <p className="text-sm text-red-600" role="alert">
                {loginError}
              </p>
            ) : null}
            <button type="submit" disabled={loginLoading || !password} className={`${vt.btnDark} w-full`}>
              {loginLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Entrar"}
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
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">
            Abastecer Radar Global — Concorrência
          </h1>
          <p className={`${vt.subtitle} mt-2 max-w-2xl`}>
            Publica comércios que já têm cardápio na concorrência. O Scan Rápido
            do afiliado lê esse banco, sem gastar a chave dele.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/saques" className={vt.btnGhost}>
            Saques
          </Link>
          <button type="button" onClick={() => void handleLogout()} className={vt.btnGhost}>
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </div>
      </div>

      {erro ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {erro}
        </p>
      ) : null}
      {resumo ? (
        <p role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {resumo}
        </p>
      ) : null}

      <section className={vt.card}>
        <h2 className="text-lg font-semibold text-zinc-950">Abastecimento automático por lote</h2>
        <p className="mt-1 text-sm leading-relaxed text-zinc-500">
          Uma busca no Google por cardápios da Anota AI, Goomer, Cardápio Web, MenuDino e as outras plataformas.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] text-zinc-500">
            Nicho
            <select value={nicho} onChange={(e) => setNicho(e.target.value)} className={`${selectClass} mt-1.5`}>
              {NICHOS_RADAR.map((item) => (
                <option key={item}>{item}</option>
              ))}
              <option>Outro</option>
            </select>
          </label>
          <label className="block text-[13px] text-zinc-500">
            Quantidade de lojas
            <select
              value={quantidade}
              onChange={(e) => setQuantidade(Number(e.target.value))}
              className={`${selectClass} mt-1.5`}
            >
              <option value={15}>15</option>
              <option value={20}>20</option>
              <option value={30}>30</option>
            </select>
          </label>
          {nicho === "Outro" ? (
            <label className="block text-[13px] text-zinc-500 sm:col-span-2">
              Nicho
              <input
                value={nichoOutro}
                onChange={(e) => setNichoOutro(e.target.value)}
                className={`${vt.input} mt-1.5`}
                placeholder="Ex.: Padaria"
              />
            </label>
          ) : null}
          <label className="block text-[13px] text-zinc-500 sm:col-span-2">
            Cidade/Estado
            <input
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              disabled={capitais}
              className={`${vt.input} mt-1.5 disabled:bg-zinc-100`}
              placeholder="Ex.: Campinas, SP"
            />
          </label>
          <label className="flex min-h-11 items-center gap-2 text-[14px] text-zinc-800 sm:col-span-2">
            <input
              type="checkbox"
              checked={capitais}
              onChange={(e) => setCapitais(e.target.checked)}
              className="size-4"
            />
            Brasil — Principais Capitais
          </label>
        </div>
        <button
          type="button"
          onClick={() => void buscarLote()}
          disabled={buscando || nichoEfetivo.length < 2}
          className={`${vt.btnDark} mt-4`}
        >
          {buscando ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Buscar e publicar
        </button>
        <button
          type="button"
          onClick={() => void abastecerNacional()}
          disabled={varrendoNacional || nichoEfetivo.length < 2}
          className={`${vt.btnGhost} mt-3`}
        >
          {varrendoNacional ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Abastecer Lote Nacional (Brasil)
        </button>
        <p className="mt-2 text-[13px] leading-relaxed text-zinc-500">
          Cada clique varre as próximas 3 cidades da fila de 60 (capitais e polos do interior) e grava as lojas novas no banco.
        </p>
      </section>

      <section className={vt.card}>
        <h2 className="text-lg font-semibold text-zinc-950">Importação rápida via colar lista</h2>
        <p className="mt-1 text-sm leading-relaxed text-zinc-500">
          Uma URL por linha, ou Nome da Loja | URL | Cidade | Nicho. Nicho e cidade abaixo valem para as linhas que só têm o link.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] text-zinc-500">
            Nicho padrão
            <select
              value={nichoLista}
              onChange={(e) => setNichoLista(e.target.value)}
              className={`${selectClass} mt-1.5`}
            >
              {NICHOS_RADAR.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="block text-[13px] text-zinc-500">
            Cidade padrão
            <input
              value={cidadeLista}
              onChange={(e) => setCidadeLista(e.target.value)}
              className={`${vt.input} mt-1.5`}
              placeholder="Ex.: São Paulo, SP"
            />
          </label>
        </div>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={10}
          className="mt-3 w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-[14px] text-zinc-900 outline-none focus:border-zinc-400"
          placeholder={"Pizzaria da Vila | https://pizzariadavila.anota.ai | Campinas | Pizzaria\nhttps://burger.menudino.com"}
        />
        <button
          type="button"
          onClick={() => void publicarLista()}
          disabled={publicando || texto.trim().length < 4}
          className={`${vt.btnDark} mt-4`}
        >
          {publicando ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Validar e Publicar no Radar Global
        </button>
      </section>
    </main>
  );
}

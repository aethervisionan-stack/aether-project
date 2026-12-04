"use client";

import {
  ArrowUpRight,
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  RefreshCw,
  Store,
  Trophy,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import {
  formatBRLFromCentavos,
  MIN_SAQUE_CENTAVOS,
  persistAfiliadoRefClient,
  PODIO_PREMIOS,
  SCRIPTS_VENDA,
  VIP_NIVEIS,
  type AfiliadoClienteRow,
  type AfiliadoRecord,
  type AfiliadoSaqueRecord,
  type PixTipo,
  type RankingAfiliadoRow,
  type VipNivel,
  type VipNivelId,
  type VipProgresso,
  type VipResgateRecord,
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

type VipPayload = VipProgresso & {
  niveis: VipNivel[];
  resgates: VipResgateRecord[];
  resgatesPersisted: boolean;
};

type RankingPayload = {
  mesLabel: string;
  source: "real" | "demo";
  rows: RankingAfiliadoRow[];
  podio: {
    posicao: 1 | 2 | 3;
    label: string;
    premioCentavos: number;
    premioLabel: string;
  }[];
};

type MePayload = {
  afiliado: AfiliadoRecord;
  tableReady: boolean;
  warning?: string | null;
  stats: Stats;
  vip?: VipPayload;
  ranking?: RankingPayload;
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

const VIP_LS_KEY = "afiliado_vip_resgates";

const card =
  "rounded-xl border border-zinc-800/80 bg-[#0F1015]";
const sectionLabel =
  "text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500";
const gold = "text-[#D4AF37]";
const emerald = "text-[#10B981]";

function readLocalVipResgates(codigo: string): VipResgateRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${VIP_LS_KEY}:${codigo}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as VipResgateRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalVipResgates(codigo: string, resgates: VipResgateRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${VIP_LS_KEY}:${codigo}`,
      JSON.stringify(resgates),
    );
  } catch {
    /* private mode */
  }
}

function mergeResgates(
  a: VipResgateRecord[],
  b: VipResgateRecord[],
): VipResgateRecord[] {
  const map = new Map<VipNivelId, VipResgateRecord>();
  for (const r of [...a, ...b]) {
    if (!map.has(r.nivel)) map.set(r.nivel, r);
  }
  return [...map.values()].sort((x, y) => x.nivel - y.nivel);
}

function statusClienteLabel(
  row: AfiliadoClienteRow,
  comissaoLabel: string,
): string {
  if (row.status_pagamento === "ativo") {
    if (row.comissao_status === "solicitado") {
      return "Ativo · Saque solicitado";
    }
    if (row.comissao_status === "pago") {
      return "Ativo · Comissão paga";
    }
    return `Ativo · ${comissaoLabel} liberados`;
  }
  return "Em negociação (prévia)";
}

type TimelineItem = {
  id: string;
  title: string;
  subtitle: string;
  tone: "amber" | "emerald" | "blue" | "slate";
  when?: string;
};

function buildTimeline(
  clientes: AfiliadoClienteRow[],
  saques: AfiliadoSaqueRecord[],
  comissaoFallback: number,
  comissaoLabel: string,
): TimelineItem[] {
  const items: TimelineItem[] = [];

  for (const row of clientes) {
    if (row.status_pagamento !== "ativo") {
      items.push({
        id: `neg-${row.id}`,
        title: "Em negociação",
        subtitle: row.nome_empresa,
        tone: "amber",
        when: row.created_label,
      });
      continue;
    }
    const valor = formatBRLFromCentavos(
      row.comissao_centavos || comissaoFallback,
    );
    if (row.comissao_status === "pago") {
      items.push({
        id: `pago-${row.id}`,
        title: "Pago",
        subtitle: `${row.nome_empresa} · ${valor}`,
        tone: "slate",
        when: row.created_label,
      });
    } else if (row.comissao_status === "solicitado") {
      items.push({
        id: `sol-${row.id}`,
        title: "Transferência solicitada",
        subtitle: `${row.nome_empresa} · ${valor}`,
        tone: "blue",
        when: row.created_label,
      });
    } else {
      items.push({
        id: `disp-${row.id}`,
        title: `Disponível (${comissaoLabel})`,
        subtitle: row.nome_empresa,
        tone: "emerald",
        when: row.created_label,
      });
    }
  }

  for (const s of saques) {
    items.push({
      id: `saque-${s.id}`,
      title:
        s.status === "pago"
          ? "Pago"
          : s.status === "cancelado"
            ? "Cancelado"
            : "Transferência solicitada",
      subtitle: formatBRLFromCentavos(s.valor_centavos),
      tone: s.status === "pago" ? "slate" : "blue",
      when: s.created_at
        ? new Date(s.created_at).toLocaleDateString("pt-BR")
        : undefined,
    });
  }

  return items.slice(0, 24);
}

const toneClass: Record<TimelineItem["tone"], string> = {
  amber: "border-zinc-700/80 bg-zinc-900/60 text-zinc-200",
  emerald: "border-[#10B981]/25 bg-[#10B981]/5 text-[#10B981]",
  blue: "border-zinc-700/80 bg-zinc-900/40 text-zinc-300",
  slate: "border-zinc-800 bg-transparent text-zinc-400",
};

export function AfiliadosClient() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [savingPix, setSavingPix] = useState(false);
  const [saqueLoading, setSaqueLoading] = useState(false);
  const [vipLoading, setVipLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [payload, setPayload] = useState<MePayload | null>(null);
  const [localResgates, setLocalResgates] = useState<VipResgateRecord[]>([]);
  const [pixTipo, setPixTipo] = useState<PixTipo | "">("");
  const [pixChave, setPixChave] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [lojaNome, setLojaNome] = useState("");
  const [sitesSemana, setSitesSemana] = useState(3);

  const referralLink = useMemo(() => {
    if (!payload?.afiliado?.codigo) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/?ref=${encodeURIComponent(payload.afiliado.codigo)}`;
  }, [payload?.afiliado?.codigo]);

  const lojaNomeTrim = lojaNome.trim();
  const whatsappProspectMsg = useMemo(() => {
    const nome = lojaNomeTrim || "sua loja";
    const link = referralLink || "https://vitrine.app/?ref=CODIGO";
    return `Oi! Montei uma prévia digital pra ${nome} na Vitrine — site/loja com domínio .com.br. Dá uma olhada e me fala o que achou: ${link}`;
  }, [lojaNomeTrim, referralLink]);

  const whatsappProspectUrl = useMemo(() => {
    return `https://wa.me/?text=${encodeURIComponent(whatsappProspectMsg)}`;
  }, [whatsappProspectMsg]);

  const comissaoAtual =
    payload?.stats?.comissaoPorVendaCentavos ||
    payload?.vip?.nivel.comissaoCentavos ||
    15_000;

  const ganhosMes = useMemo(() => {
    const sitesMes = sitesSemana * 4;
    const centavos = sitesMes * comissaoAtual;
    return {
      sitesMes,
      label: formatBRLFromCentavos(centavos),
      comissaoLabel: formatBRLFromCentavos(comissaoAtual),
    };
  }, [sitesSemana, comissaoAtual]);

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
        const local = readLocalVipResgates(data.afiliado.codigo);
        const server = data.vip?.resgates || [];
        const merged = mergeResgates(server, local);
        setLocalResgates(merged);
        writeLocalVipResgates(data.afiliado.codigo, merged);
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
      setNotice("Chave Pix salva.");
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
      if (!res.ok) throw new Error(data.error || "Falha ao solicitar transferência.");
      setNotice(
        `${data.status || "Solicitado — pagamento em até 24h"}${
          data.valor_label ? ` · ${data.valor_label}` : ""
        }`,
      );
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha na transferência.");
    } finally {
      setSaqueLoading(false);
    }
  }

  async function resgatarVip(nivel: VipNivelId) {
    setVipLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/vip-resgatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nivel }),
      });
      const data = (await res.json()) as {
        error?: string;
        message?: string;
        resgates?: VipResgateRecord[];
        warning?: string;
      };
      if (!res.ok) throw new Error(data.error || "Falha ao resgatar bonificação.");

      const codigo = payload?.afiliado?.codigo || "";
      const next = mergeResgates(
        data.resgates || [{ nivel, resgatado_em: new Date().toISOString(), status: "solicitado" }],
        localResgates,
      );
      setLocalResgates(next);
      if (codigo) writeLocalVipResgates(codigo, next);

      setNotice(
        data.warning
          ? `${data.message || "Resgate solicitado."} ${data.warning}`
          : data.message || "Resgate de bonificação solicitado via Pix.",
      );
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no resgate.");
    } finally {
      setVipLoading(false);
    }
  }

  function criarSiteParaCliente() {
    if (!payload?.afiliado?.codigo) return;
    persistAfiliadoRefClient(payload.afiliado.codigo);
    window.location.href = `/?ref=${encodeURIComponent(payload.afiliado.codigo)}`;
  }

  if (!authChecked) {
    return (
      <div className="flex items-center justify-center py-20 text-zinc-500">
        <Loader2 className="size-5 animate-spin" strokeWidth={1.5} aria-hidden />
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="mx-auto max-w-md">
        <ClientAuthPanel
          nextPath="/afiliados"
          title="Vitrine Private Partners"
          subtitle="Acesse o Programa Oficial de Expansão Comercial — patrimônio, patamares e ranking."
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
  const pixSalva = Boolean(
    payload?.afiliado?.pix_chave && payload?.afiliado?.pix_tipo,
  );
  const saldoOk = (stats?.saldoCentavos ?? 0) >= MIN_SAQUE_CENTAVOS;
  const podeSacar = Boolean(stats && saldoOk && pixSalva);
  const comissaoLabel =
    stats?.comissaoPorVendaLabel || formatBRLFromCentavos(comissaoAtual);
  const timeline = buildTimeline(
    payload?.clientes || [],
    payload?.saques || [],
    comissaoAtual,
    comissaoLabel,
  );

  const vipNiveis = payload?.vip?.niveis || [...VIP_NIVEIS];
  const vendasAtivadas = stats?.vendasAtivadas ?? 0;
  const serverResgates = payload?.vip?.resgates || [];
  const allResgates = mergeResgates(serverResgates, localResgates);
  const resgatados = new Set(allResgates.map((r) => r.nivel));
  const nivelAtual = payload?.vip?.nivel || vipNiveis[0];
  const proximo = payload?.vip?.proximo ?? null;
  const progressoPct = payload?.vip?.progressoPct ?? 0;
  const vendasParaProximo = payload?.vip?.vendasParaProximo;
  const pendentesResgate = (payload?.vip?.niveisPendentesResgate || []).filter(
    (id) => !resgatados.has(id),
  );
  const desbloqueados = vipNiveis
    .filter((v) => vendasAtivadas >= v.minVendas)
    .map((v) => v.id);
  const claimable = desbloqueados.filter((id) => !resgatados.has(id));
  const showResgateBtn = claimable.length > 0 || pendentesResgate.length > 0;
  const nextClaimNivel = (claimable[claimable.length - 1] ||
    pendentesResgate[pendentesResgate.length - 1]) as VipNivelId | undefined;

  const ranking = payload?.ranking;
  const rankingRows = ranking?.rows || [];
  const podioMeta =
    ranking?.podio ||
    PODIO_PREMIOS.map((p) => ({
      ...p,
      premioLabel: formatBRLFromCentavos(p.premioCentavos),
    }));

  let saqueHint = "";
  if (!pixSalva) {
    saqueHint = "Cadastre sua chave Pix abaixo para liberar transferências.";
  } else if (!saldoOk) {
    saqueHint = `Saldo mínimo: ${formatBRLFromCentavos(MIN_SAQUE_CENTAVOS)}. Disponível: ${stats?.saldoLabel || "R$ 0,00"}.`;
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className={sectionLabel}>Vitrine Private Partners</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            Programa Oficial de Expansão Comercial
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-500">
            Comissão dinâmica até{" "}
            <span className={`font-medium tabular-nums ${gold}`}>R$ 180</span>{" "}
            por conta ativada · Tier I–VII · Ranking mensal Top 10.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadMe()}
            disabled={loading}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-zinc-800/80 bg-[#0F1015] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 disabled:opacity-60"
          >
            <RefreshCw
              className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              strokeWidth={1.5}
              aria-hidden
            />
            Atualizar
          </button>
          <Link
            href="/painel/gerenciar"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-zinc-800/80 bg-[#0F1015] px-3 py-2 text-xs font-medium text-zinc-300 transition hover:border-zinc-700"
          >
            Painel do Cliente
          </Link>
        </div>
      </div>

      {payload?.warning && (
        <p className="rounded-xl border border-zinc-700/80 bg-zinc-900/50 px-4 py-3 text-sm text-zinc-300">
          {payload.warning}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-red-900/60 bg-red-950/40 px-4 py-3 text-sm text-red-200">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm text-[#10B981]">
          {notice}
        </p>
      )}

      {loading && !payload ? (
        <div className="flex items-center gap-2 py-16 text-zinc-500">
          <Loader2 className="size-5 animate-spin" strokeWidth={1.5} aria-hidden />
          Carregando patrimônio e métricas…
        </div>
      ) : (
        <>
          {/* 1 — Resumo Executivo & Patrimônio */}
          <section className="space-y-4">
            <div>
              <p className={sectionLabel}>Seção 1</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
                Resumo Executivo &amp; Patrimônio
              </h2>
            </div>

            <div className={`${card} overflow-hidden`}>
              <div className="border-b border-zinc-800/80 bg-black px-5 py-5 sm:px-6 sm:py-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className={sectionLabel}>Código do parceiro</p>
                    <p className="mt-2 font-mono text-xl font-semibold tracking-wide text-zinc-50 sm:text-2xl">
                      {codigo}
                    </p>
                    <p className={`mt-3 inline-flex items-center gap-2 text-sm font-medium ${gold}`}>
                      <Briefcase className="size-3.5" strokeWidth={1.5} aria-hidden />
                      {nivelAtual.nome}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      Comissão {formatBRLFromCentavos(nivelAtual.comissaoCentavos)} / conta
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saqueLoading || !podeSacar}
                    onClick={() => void solicitarSaque()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-[#04140e] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {saqueLoading ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Wallet className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Solicitar Transferência Pix
                  </button>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-zinc-800/80 bg-[#0F1015] px-4 py-4">
                    <p className={sectionLabel}>Total Contas Ativadas</p>
                    <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${gold}`}>
                      {stats?.vendasAtivadas ?? 0}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {stats?.emNegociacao ?? 0} em negociação · {stats?.sitesCriados ?? 0} no total
                    </p>
                  </div>
                  <div className="rounded-lg border border-zinc-800/80 bg-[#0F1015] px-4 py-4">
                    <p className={sectionLabel}>Saldo Disponível Pix</p>
                    <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${emerald}`}>
                      {stats?.saldoLabel || "R$ 0,00"}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {stats && stats.solicitadoCentavos > 0
                        ? `${stats.solicitadoLabel} em transferência`
                        : `${comissaoLabel} por conta ativada`}
                    </p>
                  </div>
                </div>

                {saqueHint ? (
                  <p className="mt-4 text-sm text-zinc-500">{saqueHint}</p>
                ) : (
                  <p className={`mt-4 text-sm ${emerald}`}>
                    Pronto para transferência · chave Pix cadastrada.
                  </p>
                )}
              </div>

              <div className="space-y-4 px-5 py-5 sm:px-6">
                <div>
                  <h3 className="text-sm font-medium text-zinc-200">Chave Pix</h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-[9rem_1fr_auto]">
                    <select
                      value={pixTipo}
                      onChange={(e) => setPixTipo(e.target.value as PixTipo | "")}
                      className="min-h-11 rounded-lg border border-zinc-800 bg-black px-3 text-sm text-zinc-200 outline-none focus:border-zinc-600"
                    >
                      <option value="">Tipo</option>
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
                      className="min-h-11 rounded-lg border border-zinc-800 bg-black px-3 text-sm text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-zinc-600"
                    />
                    <button
                      type="button"
                      disabled={savingPix}
                      onClick={() => void savePix()}
                      className="inline-flex min-h-11 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 disabled:opacity-60"
                    >
                      {savingPix ? (
                        <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                      ) : (
                        "Salvar"
                      )}
                    </button>
                  </div>
                </div>

                {payload?.saques && payload.saques.length > 0 && (
                  <ul className="space-y-2 border-t border-zinc-800/80 pt-4 text-sm text-zinc-400">
                    {payload.saques.slice(0, 5).map((s) => (
                      <li
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="tabular-nums text-zinc-200">
                          {formatBRLFromCentavos(s.valor_centavos)}
                        </span>
                        <span className="text-xs text-zinc-500">
                          {s.status === "solicitado"
                            ? "Solicitado — até 24h"
                            : s.status === "pago"
                              ? "Pago"
                              : s.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {timeline.length > 0 && (
                  <div className="border-t border-zinc-800/80 pt-4">
                    <p className={sectionLabel}>Movimentação recente</p>
                    <ol className="mt-3 space-y-2">
                      {timeline.slice(0, 8).map((item) => (
                        <li
                          key={item.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-sm ${toneClass[item.tone]}`}
                        >
                          <div className="min-w-0">
                            <p className="font-medium">{item.title}</p>
                            <p className="mt-0.5 text-xs opacity-70">{item.subtitle}</p>
                          </div>
                          {item.when ? (
                            <span className="shrink-0 text-xs opacity-60">{item.when}</span>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 2 — Plano de Carreira & Bonificações */}
          <section className="space-y-4">
            <div>
              <p className={sectionLabel}>Seção 2</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
                Plano de Carreira &amp; Bonificações
              </h2>
            </div>

            <div className={`${card} p-5 sm:p-6`}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className={`text-sm font-medium ${gold}`}>{nivelAtual.nome}</p>
                  <p className="mt-1 text-sm text-zinc-500">
                    {vendasAtivadas} conta{vendasAtivadas === 1 ? "" : "s"} ativada
                    {vendasAtivadas === 1 ? "" : "s"}
                  </p>
                </div>
                {proximo ? (
                  <p className="text-xs text-zinc-500">
                    Próximo: <span className={gold}>{proximo.metal}</span>
                    {vendasParaProximo != null
                      ? ` · ${vendasParaProximo} conta${vendasParaProximo === 1 ? "" : "s"}`
                      : ""}
                  </p>
                ) : (
                  <p className={`text-xs font-medium ${gold}`}>
                    Topo da trilha · Black Chairman
                  </p>
                )}
              </div>

              <div className="mt-4 h-[2px] w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-[#D4AF37] transition-[width] duration-700 ease-out"
                  style={{ width: `${proximo ? progressoPct : 100}%` }}
                />
              </div>

              <div className="mt-6 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800/80 text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                      <th className="pb-3 pr-4 font-medium">Patamar</th>
                      <th className="pb-3 pr-4 font-medium">Contas</th>
                      <th className="pb-3 pr-4 font-medium">Comissão</th>
                      <th className="pb-3 font-medium">Bonificação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {vipNiveis.map((nivel) => {
                      const unlocked = vendasAtivadas >= nivel.minVendas;
                      const current = nivel.id === nivelAtual.id;
                      const claimed = resgatados.has(nivel.id);
                      const faixa =
                        nivel.maxVendas == null
                          ? `${nivel.minVendas}+`
                          : nivel.id === 1
                            ? "0–4"
                            : `${nivel.minVendas}–${nivel.maxVendas - 1}`;
                      return (
                        <tr
                          key={nivel.id}
                          className={`border-b border-zinc-800/50 ${
                            current ? "bg-[#D4AF37]/5" : ""
                          }`}
                        >
                          <td className="py-3.5 pr-4">
                            <span
                              className={`font-medium ${
                                current || unlocked ? gold : "text-zinc-500"
                              }`}
                            >
                              {nivel.nome}
                            </span>
                            {claimed ? (
                              <span className={`ml-2 text-[10px] uppercase tracking-wide ${emerald}`}>
                                resgatado
                              </span>
                            ) : unlocked ? (
                              <span className="ml-2 text-[10px] uppercase tracking-wide text-zinc-500">
                                ativo
                              </span>
                            ) : null}
                          </td>
                          <td className="py-3.5 pr-4 tabular-nums text-zinc-400">{faixa}</td>
                          <td className={`py-3.5 pr-4 tabular-nums ${unlocked ? gold : "text-zinc-500"}`}>
                            {formatBRLFromCentavos(nivel.comissaoCentavos)}
                          </td>
                          <td className="max-w-[16rem] py-3.5 text-xs leading-relaxed text-zinc-500">
                            {nivel.recompensa}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {showResgateBtn && nextClaimNivel ? (
                <button
                  type="button"
                  disabled={vipLoading}
                  onClick={() => void resgatarVip(nextClaimNivel)}
                  className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 px-4 py-2.5 text-sm font-semibold text-[#D4AF37] transition hover:bg-[#D4AF37]/15 disabled:opacity-60 sm:w-auto"
                >
                  {vipLoading ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <ArrowUpRight className="size-4" strokeWidth={1.5} aria-hidden />
                  )}
                  Resgatar Bonificação
                </button>
              ) : null}
            </div>
          </section>

          {/* 3 — Performance Mensal & Ranking */}
          <section className="space-y-4">
            <div>
              <p className={sectionLabel}>Seção 3</p>
              <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold tracking-tight text-zinc-100">
                <Trophy className="size-4 text-[#D4AF37]" strokeWidth={1.5} aria-hidden />
                Performance Mensal &amp; Ranking Oficial Top 10
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                {ranking?.mesLabel || "Este mês"} · Premiação{" "}
                {podioMeta
                  .map((p) => `${p.label} ${p.premioLabel || formatBRLFromCentavos(p.premioCentavos)}`)
                  .join(" · ")}
                {ranking?.source === "demo" ? " · amostra ilustrativa" : ""}
              </p>
            </div>

            <div className={`${card} overflow-hidden`}>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800/80 bg-black/40 text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                      <th className="px-4 py-3.5 font-medium">Posição</th>
                      <th className="px-4 py-3.5 font-medium">Parceiro</th>
                      <th className="px-4 py-3.5 font-medium">Patamar</th>
                      <th className="px-4 py-3.5 font-medium">Contas</th>
                      <th className="px-4 py-3.5 font-medium">Volume</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankingRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-zinc-500">
                          Ranking ainda sem dados neste mês.
                        </td>
                      </tr>
                    ) : (
                      rankingRows.map((row) => (
                        <tr
                          key={`${row.posicao}-${row.codigo}`}
                          className={`border-b border-zinc-800/50 ${
                            row.isYou ? "bg-[#10B981]/5" : ""
                          }`}
                        >
                          <td className={`px-4 py-3 tabular-nums ${row.posicao <= 3 ? gold : "text-zinc-400"}`}>
                            {row.posicao}º
                            {row.posicao <= 3 ? (
                              <span className="ml-2 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                                {formatBRLFromCentavos(
                                  PODIO_PREMIOS[row.posicao - 1].premioCentavos,
                                )}
                              </span>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-zinc-200">
                            {row.nome}
                            {row.isYou ? (
                              <span className={`ml-1.5 text-xs ${emerald}`}>você</span>
                            ) : null}
                            {row.isDemo ? (
                              <span className="ml-1.5 text-[10px] uppercase tracking-wide text-zinc-600">
                                demo
                              </span>
                            ) : null}
                            <span className="mt-0.5 block text-xs text-zinc-600">
                              {row.cidade}
                            </span>
                          </td>
                          <td className={`px-4 py-3 text-xs ${gold}`}>{row.vipLabel}</td>
                          <td className="px-4 py-3 tabular-nums text-zinc-300">
                            {row.sitesVendidos}
                          </td>
                          <td className={`px-4 py-3 tabular-nums ${emerald}`}>
                            {row.faturamentoLabel}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 4 — Ferramentas Comerciais & Prospecção */}
          <section className="space-y-4">
            <div>
              <p className={sectionLabel}>Seção 4</p>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
                Ferramentas Comerciais &amp; Prospecção
              </h2>
            </div>

            <div className={`${card} p-5 sm:p-6`}>
              <p className={sectionLabel}>Link de indicação</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  readOnly
                  value={referralLink}
                  className="min-h-11 flex-1 rounded-lg border border-zinc-800 bg-black px-3 font-mono text-sm text-zinc-300 outline-none"
                  aria-label="Link de indicação"
                />
                <button
                  type="button"
                  onClick={() => void copyText("link", referralLink)}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100"
                >
                  {copiedKey === "link" ? (
                    <Check className="size-4 text-[#10B981]" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                  )}
                  {copiedKey === "link" ? "Copiado" : "Copiar"}
                </button>
              </div>
              <button
                type="button"
                onClick={criarSiteParaCliente}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 transition hover:border-zinc-600 sm:w-auto"
              >
                <Store className="size-4" strokeWidth={1.5} aria-hidden />
                Criar site/loja para cliente
                <ExternalLink className="size-3.5 opacity-60" strokeWidth={1.5} aria-hidden />
              </button>
            </div>

            <div className={`${card} p-5 sm:p-6`}>
              <p className={sectionLabel}>Gerador WhatsApp</p>
              <h3 className="mt-2 text-base font-medium text-zinc-100">
                Mensagem com nome da loja
              </h3>
              <label className="mt-4 block text-sm text-zinc-400">
                Nome da loja
                <input
                  value={lojaNome}
                  onChange={(e) => setLojaNome(e.target.value)}
                  placeholder="Ex.: Burger do Zé"
                  className="mt-1.5 min-h-11 w-full rounded-lg border border-zinc-800 bg-black px-3 text-sm text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-zinc-600"
                />
              </label>
              <div className="mt-3 rounded-lg border border-zinc-800 bg-black/50 px-3 py-3 text-sm leading-relaxed text-zinc-400">
                {whatsappProspectMsg}
              </div>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void copyText("wa-msg", whatsappProspectMsg)}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100"
                >
                  {copiedKey === "wa-msg" ? (
                    <Check className="size-4 text-[#10B981]" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                  )}
                  {copiedKey === "wa-msg" ? "Copiado" : "Copiar mensagem"}
                </button>
                <a
                  href={whatsappProspectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-4 text-sm font-semibold text-[#10B981] transition hover:bg-[#10B981]/15"
                >
                  <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                  Abrir WhatsApp
                </a>
              </div>
            </div>

            <div className={`${card} p-5 sm:p-6`}>
              <p className={sectionLabel}>Simulador de volume</p>
              <div className="mt-3 flex items-end justify-between gap-3">
                <span className={`text-3xl font-semibold tracking-tight tabular-nums ${gold}`}>
                  {sitesSemana}
                </span>
                <span className="text-sm text-zinc-500">contas / semana</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                step={1}
                value={sitesSemana}
                onChange={(e) => setSitesSemana(Number(e.target.value))}
                className="mt-3 w-full accent-[#D4AF37]"
                aria-label="Contas por semana"
              />
              <p className="mt-4 text-sm text-zinc-400">
                <span className={`font-medium tabular-nums ${emerald}`}>
                  {sitesSemana}/sem = {ganhosMes.sitesMes}/mês = {ganhosMes.label}
                </span>
                <span className="mt-1 block text-xs text-zinc-600">
                  × {ganhosMes.comissaoLabel} ({nivelAtual.nome})
                </span>
              </p>
            </div>

            <div className={`${card} overflow-hidden`}>
              <div className="border-b border-zinc-800/80 px-5 py-4">
                <p className={sectionLabel}>Carteira de indicados</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800/80 text-[11px] uppercase tracking-[0.14em] text-zinc-500">
                      <th className="px-4 py-3 font-medium">Empresa</th>
                      <th className="px-4 py-3 font-medium">Domínio</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium">Preview</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(payload?.clientes || []).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                          Nenhum indicado ainda. Use o gerador WhatsApp ou crie a prévia.
                        </td>
                      </tr>
                    ) : (
                      payload!.clientes.map((row) => (
                        <tr
                          key={row.id}
                          className="border-b border-zinc-800/50 text-zinc-300"
                        >
                          <td className="px-4 py-3 font-medium text-zinc-100">
                            {row.nome_empresa}
                          </td>
                          <td className="px-4 py-3 text-zinc-500">{row.dominio}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-xs ${
                                row.status_pagamento === "ativo" ? emerald : "text-zinc-500"
                              }`}
                            >
                              {statusClienteLabel(row, comissaoLabel)}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <Link
                              href={`/preview/${row.id}`}
                              className="text-zinc-200 underline-offset-2 hover:underline"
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
            </div>

            <div className="space-y-3">
              <p className={sectionLabel}>Scripts comerciais</p>
              {SCRIPTS_VENDA.map((script) => (
                <div key={script.id} className={`${card} p-4 sm:p-5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-zinc-100">{script.titulo}</h3>
                    <button
                      type="button"
                      onClick={() => void copyText(script.id, script.texto)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-400"
                    >
                      {copiedKey === script.id ? (
                        <Check className="size-3.5 text-[#10B981]" strokeWidth={1.5} aria-hidden />
                      ) : (
                        <Copy className="size-3.5" strokeWidth={1.5} aria-hidden />
                      )}
                      {copiedKey === script.id ? "Copiado" : "Copiar"}
                    </button>
                  </div>
                  <pre className="mt-3 whitespace-pre-wrap font-[family-name:var(--font-afiliado-sans)] text-sm leading-relaxed text-zinc-500">
                    {script.texto}
                  </pre>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

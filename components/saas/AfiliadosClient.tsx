"use client";

import {
  Check,
  Copy,
  Crown,
  ExternalLink,
  Gift,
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
    emoji: string;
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
      return "Ativo • Saque solicitado";
    }
    if (row.comissao_status === "pago") {
      return "Ativo • Comissão paga";
    }
    return `Ativo • ${comissaoLabel} Liberados`;
  }
  return "Em Negociação (Prévia criada)";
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
        title: "Em Negociação (Prévia criada)",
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
        title: "Saque Solicitado",
        subtitle: `${row.nome_empresa} · ${valor}`,
        tone: "blue",
        when: row.created_label,
      });
    } else {
      items.push({
        id: `disp-${row.id}`,
        title: `Disponível para Saque (${comissaoLabel})`,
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
            ? "Saque cancelado"
            : "Saque Solicitado",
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
  amber: "border-amber-200 bg-amber-50 text-amber-950",
  emerald: "border-emerald-200 bg-emerald-50 text-emerald-950",
  blue: "border-blue-200 bg-blue-50 text-blue-950",
  slate: "border-slate-200 bg-slate-50 text-slate-800",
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
      if (!res.ok) throw new Error(data.error || "Falha ao resgatar VIP.");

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
          : data.message || "🎁 Resgate VIP solicitado via Pix.",
      );
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no resgate VIP.");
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
          title="Área do Parceiro Black Premium"
          subtitle="Entre com Google ou e-mail para acessar a trilha VIP 1–7, o pódio mensal e solicitar saque Pix."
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
  // Also recompute from merged local+server
  const desbloqueados = vipNiveis
    .filter((v) => vendasAtivadas >= v.minVendas)
    .map((v) => v.id);
  const claimable = desbloqueados.filter((id) => !resgatados.has(id));
  const showResgateBtn = claimable.length > 0 || pendentesResgate.length > 0;
  const nextClaimNivel = (claimable[claimable.length - 1] ||
    pendentesResgate[pendentesResgate.length - 1]) as VipNivelId | undefined;

  const ranking = payload?.ranking;
  const rankingRows = ranking?.rows || [];
  const podioMeta = ranking?.podio || PODIO_PREMIOS.map((p) => ({
    ...p,
    premioLabel: formatBRLFromCentavos(p.premioCentavos),
  }));
  const top3 = rankingRows.slice(0, 3);

  let saqueHint = "";
  if (!pixSalva) {
    saqueHint =
      "Salve sua chave Pix abaixo para liberar o botão de saque.";
  } else if (!saldoOk) {
    saqueHint = `Saldo mínimo: ${formatBRLFromCentavos(MIN_SAQUE_CENTAVOS)}. Disponível agora: ${stats?.saldoLabel || "R$ 0,00"}.`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold tracking-[0.16em] text-amber-700">
            VITRINE · BLACK PREMIUM
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Painel do Afiliado
          </h1>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-500">
            Comissão dinâmica até{" "}
            <strong className="font-semibold text-slate-800">R$ 180</strong> por
            venda ativada · Trilha VIP 1–7 · Pódio mensal Top 1–3.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadMe()}
            disabled={loading}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:border-slate-300 disabled:opacity-60"
          >
            <RefreshCw
              className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              aria-hidden
            />
            Atualizar
          </button>
          <Link
            href="/painel/gerenciar"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:border-slate-300"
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
          {/* VIP Black Premium trail */}
          <section className="overflow-hidden rounded-2xl border border-[#1a1a1a]/20 bg-gradient-to-br from-[#0c0c0c] via-[#1a1408] to-[#0f0f0f] p-5 text-white shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-amber-300/90">
                  <Crown className="size-3.5" aria-hidden />
                  Trilha VIP Black Premium
                </p>
                <h2 className="mt-2 text-xl font-semibold tracking-tight">
                  {nivelAtual.nome}
                </h2>
                <p className="mt-1 text-sm text-white/65">
                  Comissão atual{" "}
                  <span className="font-semibold text-amber-200">
                    {formatBRLFromCentavos(nivelAtual.comissaoCentavos)}
                  </span>{" "}
                  · {vendasAtivadas} venda{vendasAtivadas === 1 ? "" : "s"}{" "}
                  ativada{vendasAtivadas === 1 ? "" : "s"}
                </p>
              </div>
              <div
                className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200"
                style={{ boxShadow: `0 0 0 1px ${nivelAtual.accent}33` }}
              >
                {nivelAtual.metal}
              </div>
            </div>

            {proximo ? (
              <div className="mt-5">
                <div className="flex items-center justify-between gap-2 text-xs text-white/70">
                  <span>
                    Próximo: <strong className="text-amber-200">{proximo.nome}</strong>
                  </span>
                  <span>
                    {vendasParaProximo != null
                      ? `${vendasParaProximo} venda${vendasParaProximo === 1 ? "" : "s"}`
                      : "—"}
                  </span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-200 transition-[width] duration-700 ease-out"
                    style={{ width: `${progressoPct}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-white/55">
                  Meta {proximo.minVendas}+ vendas · {proximo.recompensa}
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-amber-200/90">
                Você alcançou o topo: Black Diamond. Continue no pódio mensal.
              </p>
            )}

            <ol className="mt-6 grid gap-2 sm:grid-cols-2">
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
                  <li
                    key={nivel.id}
                    className={`rounded-xl border px-3 py-3 transition ${
                      current
                        ? "border-amber-400/50 bg-amber-500/15"
                        : unlocked
                          ? "border-white/15 bg-white/5"
                          : "border-white/5 bg-black/20 opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-white">
                        {nivel.nome}
                      </p>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-200/80">
                        {faixa} vendas
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-amber-100/90">
                      {formatBRLFromCentavos(nivel.comissaoCentavos)} / venda
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-white/60">
                      {nivel.recompensa}
                    </p>
                    {claimed ? (
                      <p className="mt-2 text-[11px] font-semibold text-emerald-300">
                        Prêmio resgatado
                      </p>
                    ) : unlocked ? (
                      <p className="mt-2 text-[11px] font-semibold text-amber-300">
                        Nível desbloqueado
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>

            {showResgateBtn && nextClaimNivel ? (
              <button
                type="button"
                disabled={vipLoading}
                onClick={() => void resgatarVip(nextClaimNivel)}
                className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-4 py-3 text-sm font-bold text-[#1a1000] shadow-[0_8px_24px_rgba(212,175,55,0.35)] transition hover:brightness-105 disabled:opacity-60 sm:w-auto"
              >
                {vipLoading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Gift className="size-4" aria-hidden />
                )}
                🎁 Resgatar Prêmio VIP via Pix
              </button>
            ) : null}
          </section>

          {/* Pódio mensal Black & Gold */}
          <section className="overflow-hidden rounded-2xl border border-amber-200/60 bg-gradient-to-b from-[#fff9ef] via-white to-[#f7f3ea] p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-amber-800">
                  <Trophy className="size-3.5" aria-hidden />
                  Pódio mensal Black &amp; Gold
                </p>
                <h2 className="mt-2 text-lg font-semibold text-slate-900">
                  Top 1–3 · {ranking?.mesLabel || "este mês"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {ranking?.source === "real"
                    ? "Ranking com vendas ativadas reais deste mês."
                    : "Demo honesta (poucos dados reais ainda) — estrutura pronta para o ranking ao vivo."}
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {podioMeta.map((premio, idx) => {
                const row = top3[idx];
                return (
                  <div
                    key={premio.posicao}
                    className={`rounded-2xl border px-4 py-4 text-center ${
                      premio.posicao === 1
                        ? "border-amber-400 bg-gradient-to-b from-amber-100 to-white"
                        : premio.posicao === 2
                          ? "border-slate-300 bg-gradient-to-b from-slate-100 to-white"
                          : "border-orange-300/70 bg-gradient-to-b from-orange-50 to-white"
                    } ${row?.isYou ? "ring-2 ring-emerald-500 ring-offset-2" : ""}`}
                  >
                    <p className="text-2xl" aria-hidden>
                      {premio.emoji}
                    </p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {premio.label}
                    </p>
                    <p className="mt-2 text-lg font-semibold text-slate-900">
                      {premio.premioLabel}
                    </p>
                    {row ? (
                      <div className="mt-3 text-sm text-slate-700">
                        <p className="font-semibold">
                          {row.nome}
                          {row.isYou ? " (você)" : ""}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.cidade} · {row.vipLabel}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {row.sitesVendidos} sites · {row.faturamentoLabel}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs text-slate-400">Aguardando</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-3 font-semibold">#</th>
                    <th className="px-3 py-3 font-semibold">Nome / cidade</th>
                    <th className="px-3 py-3 font-semibold">VIP</th>
                    <th className="px-3 py-3 font-semibold">Sites</th>
                    <th className="px-3 py-3 font-semibold">Faturamento</th>
                  </tr>
                </thead>
                <tbody>
                  {rankingRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-6 text-center text-slate-500"
                      >
                        Ranking ainda vazio neste mês.
                      </td>
                    </tr>
                  ) : (
                    rankingRows.map((row) => (
                      <tr
                        key={`${row.posicao}-${row.codigo}`}
                        className={`border-t border-slate-100 ${
                          row.isYou
                            ? "bg-emerald-50/80 font-medium text-emerald-950"
                            : "text-slate-800"
                        }`}
                      >
                        <td className="px-3 py-2.5 tabular-nums">
                          {row.posicao <= 3
                            ? ["🥇", "🥈", "🥉"][row.posicao - 1]
                            : row.posicao}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="block">
                            {row.nome}
                            {row.isYou ? " · você" : ""}
                            {row.isDemo ? (
                              <span className="ml-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                                demo
                              </span>
                            ) : null}
                          </span>
                          <span className="text-xs text-slate-500">
                            {row.cidade}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            {row.vipLabel}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          {row.sitesVendidos}
                        </td>
                        <td className="px-3 py-2.5 tabular-nums">
                          {row.faturamentoLabel}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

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
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white"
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
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 px-4 py-3 text-sm font-semibold text-emerald-950 transition hover:from-emerald-100 hover:to-teal-100 sm:w-auto"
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

          <section className="rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-white via-emerald-50/40 to-blue-50/30 p-5 shadow-sm sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800">
              Prospectar Comércios na Rua / WhatsApp
            </p>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Gerador de Link Personalizado com Nome da Loja
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Digite o nome do comércio (ex. Burger do Zé) e envie a mensagem
              pronta com seu{" "}
              <code className="rounded bg-white/80 px-1 py-0.5 text-xs">
                ?ref={codigo}
              </code>
              .
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Nome da loja
              <input
                value={lojaNome}
                onChange={(e) => setLojaNome(e.target.value)}
                placeholder="Ex.: Burger do Zé"
                className="wiz-input mt-1.5 w-full"
              />
            </label>
            <div className="mt-3 rounded-2xl border border-slate-200/80 bg-white/90 p-3 text-sm leading-relaxed text-slate-700">
              {whatsappProspectMsg}
            </div>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void copyText("wa-msg", whatsappProspectMsg)}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800"
              >
                {copiedKey === "wa-msg" ? (
                  <Check className="size-4 text-emerald-600" aria-hidden />
                ) : (
                  <Copy className="size-4" aria-hidden />
                )}
                {copiedKey === "wa-msg" ? "Mensagem copiada" : "Copiar mensagem"}
              </button>
              <a
                href={whatsappProspectUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#128C7E] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0f7a6e]"
              >
                <MessageCircle className="size-4" aria-hidden />
                📲 Enviar direto no WhatsApp
              </a>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Simulador de ganhos
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Quantos sites você quer fechar por semana? (comissão do seu VIP
              atual)
            </p>
            <div className="mt-4">
              <div className="flex items-end justify-between gap-3">
                <span className="text-3xl font-semibold tracking-tight text-[#0B1F3A]">
                  {sitesSemana}
                </span>
                <span className="text-sm text-slate-500">sites / semana</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                step={1}
                value={sitesSemana}
                onChange={(e) => setSitesSemana(Number(e.target.value))}
                className="mt-3 w-full accent-amber-600"
                aria-label="Quantos sites você quer fechar por semana?"
              />
              <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-950">
                <strong>
                  {sitesSemana}/sem = {ganhosMes.sitesMes}/mês ={" "}
                  {ganhosMes.label}
                </strong>{" "}
                livres no Pix
                <span className="mt-1 block text-xs text-amber-800/80">
                  Cálculo: sites/semana × 4 × {ganhosMes.comissaoLabel} (
                  {nivelAtual.nome})
                </span>
              </p>
            </div>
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
              hint={comissaoLabel + " / venda"}
            />
            <StatCard
              label="Saldo Pix disponível"
              value={stats?.saldoLabel || "R$ 0,00"}
              hint={
                stats && stats.solicitadoCentavos > 0
                  ? `${stats.solicitadoLabel} em saque`
                  : `${comissaoLabel} por venda ativa`
              }
            />
          </section>

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Histórico / timeline
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Em Negociação → Disponível para Saque → Saque Solicitado /
                  Pago
                </p>
              </div>
            </div>
            {timeline.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                Ainda sem movimentação. Prospeite um comércio e monte a prévia.
              </p>
            ) : (
              <ol className="mt-4 space-y-2">
                {timeline.map((item) => (
                  <li
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 text-sm ${toneClass[item.tone]}`}
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-xs opacity-80">{item.subtitle}</p>
                    </div>
                    {item.when ? (
                      <span className="shrink-0 text-xs opacity-70">
                        {item.when}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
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
                disabled={saqueLoading || !podeSacar}
                onClick={() => void solicitarSaque()}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saqueLoading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Wallet className="size-4" aria-hidden />
                )}
                Solicitar Saque via Pix
              </button>
            </div>
            {saqueHint ? (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                {saqueHint}
              </p>
            ) : (
              <p className="mt-3 text-sm text-emerald-800">
                Pronto para saque · saldo {stats?.saldoLabel} · chave Pix salva.
              </p>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto]">
              <select
                value={pixTipo}
                onChange={(e) => setPixTipo(e.target.value as PixTipo | "")}
                className="wiz-input min-h-11"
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
                className="wiz-input min-h-11"
              />
              <button
                type="button"
                disabled={savingPix}
                onClick={() => void savePix()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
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
                        : s.status === "pago"
                          ? "Pago"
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
                        Nenhum cliente ainda. Use o gerador de WhatsApp ou
                        “Criar Site/Loja para um Cliente Agora”.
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
                            {statusClienteLabel(row, comissaoLabel)}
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
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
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

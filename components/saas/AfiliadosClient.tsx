"use client";

import {
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  MessageCircle,
  RefreshCw,
  Store,
  Trophy,
  User,
  Utensils,
  Wallet,
  Zap,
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
  VIP_BONUS_CENTAVOS,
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
  "rounded-3xl border border-black/[0.06] bg-white shadow-[0_4px_24px_rgba(0,0,0,0.04)]";
const labelMuted = "text-[13px] font-medium text-[#86868B]";
const titleTight = "tracking-tight text-[#1D1D1F]";
const btnPill =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40";
const btnBlue = `${btnPill} bg-[#0071E3] text-white hover:bg-[#0077ED]`;
const btnDark = `${btnPill} bg-[#1D1D1F] text-white hover:bg-black`;
const btnGhost = `${btnPill} border border-black/[0.08] bg-white text-[#1D1D1F] hover:bg-black/[0.03]`;
const inputApple =
  "min-h-11 w-full rounded-2xl border border-black/[0.08] bg-[#F5F5F7] px-4 text-[15px] text-[#1D1D1F] outline-none placeholder:text-[#86868B] focus:border-[#0071E3]/40 focus:ring-2 focus:ring-[#0071E3]/15";

function vipDisplayName(nivel: Pick<VipNivel, "id" | "nome">): string {
  if (/^VIP\s*\d$/i.test(nivel.nome)) return nivel.nome;
  return `VIP ${nivel.id}`;
}

function nivelProgressPct(
  nivel: VipNivel,
  vendas: number,
  atualId: VipNivelId,
): number {
  if (vendas >= (nivel.maxVendas ?? Infinity) || nivel.id < atualId) return 100;
  if (nivel.id > atualId) return 0;
  if (nivel.maxVendas == null) return 100;
  const span = Math.max(1, nivel.maxVendas - nivel.minVendas);
  const done = Math.max(0, vendas - nivel.minVendas);
  return Math.min(100, Math.round((done / span) * 100));
}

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
  amber: "bg-[#F5F5F7] text-[#1D1D1F]",
  emerald: "bg-[#0071E3]/8 text-[#0071E3]",
  blue: "bg-[#F5F5F7] text-[#1D1D1F]",
  slate: "bg-transparent text-[#86868B]",
};

export function AfiliadosClient() {
  const [authChecked, setAuthChecked] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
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
        setUserEmail(data.session?.user?.email || null);
        if (ok) void loadMe();
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
        if (!mounted) return;
        const ok = Boolean(session);
        setLoggedIn(ok);
        setAuthChecked(true);
        setUserEmail(session?.user?.email || null);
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

  async function logout() {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    try {
      await fetch("/api/painel/logout", { method: "POST" });
    } catch {
      /* ignore */
    }
    setLoggedIn(false);
    setPayload(null);
    setUserEmail(null);
  }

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
      if (!res.ok) throw new Error(data.error || "Falha ao resgatar prêmio.");

      const codigo = payload?.afiliado?.codigo || "";
      const next = mergeResgates(
        data.resgates || [
          { nivel, resgatado_em: new Date().toISOString(), status: "solicitado" },
        ],
        localResgates,
      );
      setLocalResgates(next);
      if (codigo) writeLocalVipResgates(codigo, next);

      setNotice(
        data.warning
          ? `${data.message || "Resgate solicitado."} ${data.warning}`
          : data.message || "Resgate de prêmio solicitado via Pix.",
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

  function criarLojaExpressParaCliente() {
    if (!payload?.afiliado?.codigo) return;
    persistAfiliadoRefClient(payload.afiliado.codigo);
    window.location.href = `/?ref=${encodeURIComponent(payload.afiliado.codigo)}&modo=express`;
  }

  const header = (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className={`text-[17px] font-semibold ${titleTight}`}>
          Vitrine Partners
        </Link>
        <div className="flex items-center gap-2">
          {loggedIn ? (
            <>
              <span className="hidden max-w-[10rem] truncate text-[13px] text-[#86868B] sm:inline">
                {userEmail || payload?.afiliado?.email || "Parceiro"}
              </span>
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F]">
                <User className="size-4" strokeWidth={1.5} aria-hidden />
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#86868B] transition hover:bg-black/[0.04] hover:text-[#1D1D1F]"
              >
                <LogOut className="size-3.5" strokeWidth={1.5} aria-hidden />
                Sair
              </button>
            </>
          ) : (
            <Link
              href="/painel"
              className="rounded-full px-3 py-1.5 text-[13px] font-medium text-[#86868B] transition hover:text-[#1D1D1F]"
            >
              Área do Cliente
            </Link>
          )}
        </div>
      </div>
    </header>
  );

  if (!authChecked) {
    return (
      <>
        {header}
        <div className="flex items-center justify-center py-20 text-[#86868B]">
          <Loader2 className="size-5 animate-spin" strokeWidth={1.5} aria-hidden />
        </div>
      </>
    );
  }

  if (!loggedIn) {
    return (
      <>
        {header}
        <main className="mx-auto max-w-md px-4 py-10 sm:px-6">
          <ClientAuthPanel
            nextPath="/afiliados"
            title="Vitrine Partners"
            subtitle="Acesse VIP 1–7, saldo Pix e ranking Top 10."
            onAuthenticated={() => {
              setLoggedIn(true);
              void loadMe();
            }}
          />
        </main>
      </>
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
    <>
      {header}
      <main className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className={`text-[28px] font-semibold sm:text-[34px] ${titleTight}`}>
              Partners
            </h1>
            <p className="mt-1 max-w-xl text-[15px] leading-relaxed text-[#86868B]">
              Comissão dinâmica até{" "}
              <span className="tabular-nums text-[#1D1D1F]">R$ 180</span> por
              conta · VIP 1–7 · Ranking Top 10.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadMe()}
              disabled={loading}
              className={btnGhost}
            >
              <RefreshCw
                className={`size-4 ${loading ? "animate-spin" : ""}`}
                strokeWidth={1.5}
                aria-hidden
              />
              Atualizar
            </button>
            <Link href="/painel/gerenciar" className={btnGhost}>
              Painel do Cliente
            </Link>
          </div>
        </div>

        {payload?.warning && (
          <p className={`${card} px-5 py-4 text-[15px] text-[#86868B]`}>
            {payload.warning}
          </p>
        )}
        {error && (
          <p className="rounded-3xl border border-red-200 bg-red-50 px-5 py-4 text-[15px] text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p className="rounded-3xl border border-[#0071E3]/20 bg-[#0071E3]/8 px-5 py-4 text-[15px] text-[#0071E3]">
            {notice}
          </p>
        )}

        {loading && !payload ? (
          <div className="flex items-center gap-2 py-16 text-[#86868B]">
            <Loader2 className="size-5 animate-spin" strokeWidth={1.5} aria-hidden />
            Carregando…
          </div>
        ) : (
          <>
            {/* Apple Partner Card */}
            <section className="space-y-4">
              <div
                className="relative overflow-hidden rounded-3xl px-6 py-7 text-white sm:px-8 sm:py-8"
                style={{
                  background:
                    "linear-gradient(145deg, #2C2C2E 0%, #1D1D1F 42%, #0A0A0A 100%)",
                  boxShadow:
                    "0 8px 32px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.08)",
                }}
              >
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-40"
                  style={{
                    background:
                      "linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.08) 48%, transparent 62%)",
                  }}
                />
                <div className="relative flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[13px] font-medium text-white/50">
                      Código do parceiro
                    </p>
                    <p className="mt-2 font-mono text-[26px] font-semibold tracking-wide tabular-nums sm:text-[32px]">
                      {codigo}
                    </p>
                    <p className="mt-3 text-[15px] font-medium text-white/90">
                      {vipDisplayName(nivelAtual)}
                      <span className="ml-2 text-white/45">
                        · {nivelAtual.metal}
                      </span>
                    </p>
                    <p className="mt-1 text-[13px] text-white/45">
                      Comissão{" "}
                      <span className="tabular-nums text-white/70">
                        {formatBRLFromCentavos(nivelAtual.comissaoCentavos)}
                      </span>{" "}
                      / conta
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saqueLoading || !podeSacar}
                    onClick={() => void solicitarSaque()}
                    className={`${btnPill} bg-white text-[#1D1D1F] hover:bg-white/90`}
                  >
                    {saqueLoading ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Wallet className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Transferir via Pix
                  </button>
                </div>

                <div className="relative mt-8 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl bg-white/[0.06] px-5 py-5 ring-1 ring-white/[0.08]">
                    <p className="text-[13px] font-medium text-white/45">
                      Contas Ativadas
                    </p>
                    <p className="mt-2 text-[44px] font-semibold leading-none tracking-tight tabular-nums">
                      {stats?.vendasAtivadas ?? 0}
                    </p>
                    <p className="mt-2 text-[13px] text-white/40">
                      {stats?.emNegociacao ?? 0} em negociação ·{" "}
                      {stats?.sitesCriados ?? 0} no total
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/[0.06] px-5 py-5 ring-1 ring-white/[0.08]">
                    <p className="text-[13px] font-medium text-white/45">
                      Saldo Pix
                    </p>
                    <p className="mt-2 text-[36px] font-semibold leading-none tracking-tight tabular-nums sm:text-[40px]">
                      {stats?.saldoLabel || "R$ 0,00"}
                    </p>
                    <p className="mt-2 text-[13px] text-white/40">
                      {stats && stats.solicitadoCentavos > 0
                        ? `${stats.solicitadoLabel} em transferência`
                        : `${comissaoLabel} por conta ativada`}
                    </p>
                  </div>
                </div>

                {saqueHint ? (
                  <p className="relative mt-5 text-[13px] text-white/40">
                    {saqueHint}
                  </p>
                ) : (
                  <p className="relative mt-5 text-[13px] text-white/55">
                    Pronto para transferência · chave Pix cadastrada.
                  </p>
                )}
              </div>

              <div className={`${card} space-y-5 p-6 sm:p-7`}>
                <div>
                  <h2 className={`text-[17px] font-semibold ${titleTight}`}>
                    Chave Pix
                  </h2>
                  <p className={`mt-1 ${labelMuted}`}>
                    Necessária para transferências e resgates.
                  </p>
                  <div className="mt-4 grid gap-2 sm:grid-cols-[9rem_1fr_auto]">
                    <select
                      value={pixTipo}
                      onChange={(e) => setPixTipo(e.target.value as PixTipo | "")}
                      className={inputApple}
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
                      className={inputApple}
                    />
                    <button
                      type="button"
                      disabled={savingPix}
                      onClick={() => void savePix()}
                      className={btnDark}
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
                  <ul className="space-y-2 border-t border-black/[0.06] pt-4 text-[15px]">
                    {payload.saques.slice(0, 5).map((s) => (
                      <li
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="tabular-nums text-[#1D1D1F]">
                          {formatBRLFromCentavos(s.valor_centavos)}
                        </span>
                        <span className="text-[13px] text-[#86868B]">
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
                  <div className="border-t border-black/[0.06] pt-4">
                    <p className={labelMuted}>Movimentação recente</p>
                    <ol className="mt-3 space-y-2">
                      {timeline.slice(0, 8).map((item) => (
                        <li
                          key={item.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-[14px] ${toneClass[item.tone]}`}
                        >
                          <div className="min-w-0">
                            <p className="font-medium">{item.title}</p>
                            <p className="mt-0.5 text-[13px] opacity-70">
                              {item.subtitle}
                            </p>
                          </div>
                          {item.when ? (
                            <span className="shrink-0 text-[12px] opacity-60">
                              {item.when}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </section>

            {/* Bento VIP 1–7 */}
            <section className="space-y-4">
              <div>
                <h2 className={`text-[22px] font-semibold ${titleTight}`}>
                  VIP 1–7
                </h2>
                <p className={`mt-1 ${labelMuted}`}>
                  Comissões R$ 150–180 · bônus até R$ 20.000
                </p>
              </div>

              <div className={`${card} p-6 sm:p-7`}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className={`text-[17px] font-semibold ${titleTight}`}>
                      {vipDisplayName(nivelAtual)}
                    </p>
                    <p className="mt-1 text-[13px] text-[#86868B]">
                      {vendasAtivadas} conta
                      {vendasAtivadas === 1 ? "" : "s"} ativada
                      {vendasAtivadas === 1 ? "" : "s"}
                    </p>
                  </div>
                  {proximo ? (
                    <p className="text-[13px] text-[#86868B]">
                      Próximo:{" "}
                      <span className="text-[#1D1D1F]">
                        {vipDisplayName(proximo)}
                      </span>
                      {vendasParaProximo != null
                        ? ` · ${vendasParaProximo} conta${vendasParaProximo === 1 ? "" : "s"}`
                        : ""}
                    </p>
                  ) : (
                    <p className="text-[13px] font-medium text-[#1D1D1F]">
                      Topo · VIP 7
                    </p>
                  )}
                </div>

                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
                  <div
                    className="h-full rounded-full bg-[#0071E3] transition-[width] duration-700 ease-out"
                    style={{ width: `${proximo ? progressoPct : 100}%` }}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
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
                  const bonus = VIP_BONUS_CENTAVOS[nivel.id as VipNivelId];
                  const pct = nivelProgressPct(
                    nivel,
                    vendasAtivadas,
                    nivelAtual.id,
                  );
                  return (
                    <div
                      key={nivel.id}
                      className={`${card} flex flex-col p-5 ${
                        current ? "ring-2 ring-[#0071E3]/25" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className={`text-[17px] font-semibold ${titleTight}`}>
                            {vipDisplayName(nivel)}
                          </p>
                          <p className="mt-0.5 text-[12px] text-[#86868B]">
                            {nivel.metal}
                          </p>
                        </div>
                        {claimed ? (
                          <span className="rounded-full bg-[#0071E3]/10 px-2 py-0.5 text-[11px] font-medium text-[#0071E3]">
                            Resgatado
                          </span>
                        ) : unlocked ? (
                          <span className="rounded-full bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#86868B]">
                            Ativo
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
                        <div
                          className="h-full rounded-full bg-[#0071E3] transition-[width] duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <dl className="mt-4 space-y-2 text-[13px]">
                        <div className="flex justify-between gap-2">
                          <dt className="text-[#86868B]">Contas</dt>
                          <dd className="tabular-nums text-[#1D1D1F]">{faixa}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-[#86868B]">Comissão</dt>
                          <dd className="tabular-nums font-medium text-[#1D1D1F]">
                            {formatBRLFromCentavos(nivel.comissaoCentavos)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-[#86868B]">Bônus</dt>
                          <dd className="text-right tabular-nums text-[#1D1D1F]">
                            {bonus == null
                              ? "Kit Pro"
                              : formatBRLFromCentavos(bonus)}
                          </dd>
                        </div>
                      </dl>

                      <p className="mt-3 flex-1 text-[12px] leading-relaxed text-[#86868B]">
                        {nivel.recompensa}
                      </p>
                    </div>
                  );
                })}
              </div>

              {showResgateBtn && nextClaimNivel ? (
                <button
                  type="button"
                  disabled={vipLoading}
                  onClick={() => void resgatarVip(nextClaimNivel)}
                  className={btnBlue}
                >
                  {vipLoading ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <ArrowUpRight className="size-4" strokeWidth={1.5} aria-hidden />
                  )}
                  Resgatar Prêmio
                  <span className="tabular-nums opacity-80">
                    · VIP {nextClaimNivel}
                  </span>
                </button>
              ) : null}
            </section>

            {/* Ranking Top 10 */}
            <section className="space-y-4">
              <div>
                <h2
                  className={`flex items-center gap-2 text-[22px] font-semibold ${titleTight}`}
                >
                  <Trophy className="size-5 text-[#1D1D1F]" strokeWidth={1.5} aria-hidden />
                  Ranking Top 10
                </h2>
                <p className={`mt-1 ${labelMuted}`}>
                  {ranking?.mesLabel || "Este mês"} ·{" "}
                  {podioMeta
                    .map(
                      (p) =>
                        `${p.posicao}º ${p.premioLabel || formatBRLFromCentavos(p.premioCentavos)}`,
                    )
                    .join(" · ")}
                  {ranking?.source === "demo" ? " · amostra" : ""}
                </p>
              </div>

              <div className={`${card} overflow-hidden`}>
                <div className="grid grid-cols-3 gap-px border-b border-black/[0.06] bg-black/[0.04]">
                  {podioMeta.map((p) => (
                    <div key={p.posicao} className="bg-white px-4 py-4 text-center">
                      <p className="text-[12px] font-medium text-[#86868B]">
                        {p.posicao}º
                      </p>
                      <p className="mt-1 text-[17px] font-semibold tabular-nums tracking-tight text-[#1D1D1F]">
                        {p.premioLabel ||
                          formatBRLFromCentavos(p.premioCentavos)}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-[14px]">
                    <thead>
                      <tr className="border-b border-black/[0.06] text-[12px] font-medium text-[#86868B]">
                        <th className="px-5 py-3.5">#</th>
                        <th className="px-5 py-3.5">Parceiro</th>
                        <th className="px-5 py-3.5">VIP</th>
                        <th className="px-5 py-3.5">Contas</th>
                        <th className="px-5 py-3.5">Volume</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankingRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-10 text-center text-[#86868B]"
                          >
                            Ranking ainda sem dados neste mês.
                          </td>
                        </tr>
                      ) : (
                        rankingRows.map((row) => (
                          <tr
                            key={`${row.posicao}-${row.codigo}`}
                            className={`border-b border-black/[0.04] ${
                              row.isYou ? "bg-[#0071E3]/5" : ""
                            }`}
                          >
                            <td
                              className={`px-5 py-3.5 tabular-nums ${
                                row.posicao <= 3
                                  ? "font-semibold text-[#1D1D1F]"
                                  : "text-[#86868B]"
                              }`}
                            >
                              {row.posicao}
                            </td>
                            <td className="px-5 py-3.5 text-[#1D1D1F]">
                              {row.nome}
                              {row.isYou ? (
                                <span className="ml-1.5 text-[12px] text-[#0071E3]">
                                  você
                                </span>
                              ) : null}
                              {row.isDemo ? (
                                <span className="ml-1.5 text-[11px] uppercase tracking-wide text-[#86868B]">
                                  demo
                                </span>
                              ) : null}
                              <span className="mt-0.5 block text-[12px] text-[#86868B]">
                                {row.cidade}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-[13px] text-[#1D1D1F]">
                              {/^VIP/i.test(row.vipLabel)
                                ? row.vipLabel
                                : `VIP ${row.vipNivel}`}
                            </td>
                            <td className="px-5 py-3.5 tabular-nums text-[#1D1D1F]">
                              {row.sitesVendidos}
                            </td>
                            <td className="px-5 py-3.5 tabular-nums text-[#1D1D1F]">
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

            {/* Prospecção */}
            <section className="space-y-4">
              <div>
                <h2 className={`text-[22px] font-semibold ${titleTight}`}>
                  Prospecção
                </h2>
                <p className={`mt-1 ${labelMuted}`}>
                  Link ?ref=, WhatsApp e carteira de indicados
                </p>
              </div>

              <div className={`${card} p-6 sm:p-7`}>
                <p className={labelMuted}>Link de indicação</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    readOnly
                    value={referralLink}
                    className={`${inputApple} font-mono text-[13px]`}
                    aria-label="Link de indicação"
                  />
                  <button
                    type="button"
                    onClick={() => void copyText("link", referralLink)}
                    className={btnGhost}
                  >
                    {copiedKey === "link" ? (
                      <Check className="size-4 text-[#0071E3]" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    {copiedKey === "link" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={criarSiteParaCliente}
                  className={`mt-4 ${btnDark}`}
                >
                  <Store className="size-4" strokeWidth={1.5} aria-hidden />
                  Criar site/loja para cliente
                  <ExternalLink className="size-3.5 opacity-60" strokeWidth={1.5} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={criarLojaExpressParaCliente}
                  className={`mt-2 ${btnGhost}`}
                >
                  <Zap className="size-4" strokeWidth={1.5} aria-hidden />
                  <Utensils className="size-3.5 opacity-70" strokeWidth={1.5} aria-hidden />
                  Criar Loja Express para Cliente (Estilo iFood)
                  <ExternalLink className="size-3.5 opacity-60" strokeWidth={1.5} aria-hidden />
                </button>
              </div>

              <div className={`${card} p-6 sm:p-7`}>
                <p className={labelMuted}>WhatsApp por nome da loja</p>
                <h3 className={`mt-1 text-[17px] font-semibold ${titleTight}`}>
                  Mensagem personalizada
                </h3>
                <label className="mt-4 block text-[13px] text-[#86868B]">
                  Nome da loja
                  <input
                    value={lojaNome}
                    onChange={(e) => setLojaNome(e.target.value)}
                    placeholder="Ex.: Burger do Zé"
                    className={`mt-1.5 ${inputApple}`}
                  />
                </label>
                <div className="mt-3 rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[14px] leading-relaxed text-[#86868B]">
                  {whatsappProspectMsg}
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void copyText("wa-msg", whatsappProspectMsg)}
                    className={`flex-1 ${btnGhost}`}
                  >
                    {copiedKey === "wa-msg" ? (
                      <Check className="size-4 text-[#0071E3]" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    {copiedKey === "wa-msg" ? "Copiado" : "Copiar mensagem"}
                  </button>
                  <a
                    href={whatsappProspectUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`flex-1 ${btnBlue}`}
                  >
                    <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                    Abrir WhatsApp
                  </a>
                </div>
              </div>

              <div className={`${card} p-6 sm:p-7`}>
                <p className={labelMuted}>Simulador de volume</p>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <span
                    className={`text-[36px] font-semibold tabular-nums ${titleTight}`}
                  >
                    {sitesSemana}
                  </span>
                  <span className="text-[13px] text-[#86868B]">
                    contas / semana
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={sitesSemana}
                  onChange={(e) => setSitesSemana(Number(e.target.value))}
                  className="mt-3 w-full accent-[#0071E3]"
                  aria-label="Contas por semana"
                />
                <p className="mt-4 text-[15px] text-[#86868B]">
                  <span className="font-medium tabular-nums text-[#1D1D1F]">
                    {sitesSemana}/sem = {ganhosMes.sitesMes}/mês ={" "}
                    {ganhosMes.label}
                  </span>
                  <span className="mt-1 block text-[13px]">
                    × {ganhosMes.comissaoLabel} ({vipDisplayName(nivelAtual)})
                  </span>
                </p>
              </div>

              <div className={`${card} overflow-hidden`}>
                <div className="border-b border-black/[0.06] px-6 py-4">
                  <p className={`text-[17px] font-semibold ${titleTight}`}>
                    Carteira de indicados
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-[14px]">
                    <thead>
                      <tr className="border-b border-black/[0.06] text-[12px] font-medium text-[#86868B]">
                        <th className="px-5 py-3">Empresa</th>
                        <th className="px-5 py-3">Domínio</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Preview</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(payload?.clientes || []).length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="px-5 py-8 text-center text-[#86868B]"
                          >
                            Nenhum indicado ainda. Use o WhatsApp ou crie a
                            prévia.
                          </td>
                        </tr>
                      ) : (
                        payload!.clientes.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-black/[0.04] text-[#1D1D1F]"
                          >
                            <td className="px-5 py-3.5 font-medium">
                              {row.nome_empresa}
                            </td>
                            <td className="px-5 py-3.5 text-[#86868B]">
                              {row.dominio}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`text-[13px] ${
                                  row.status_pagamento === "ativo"
                                    ? "text-[#0071E3]"
                                    : "text-[#86868B]"
                                }`}
                              >
                                {statusClienteLabel(row, comissaoLabel)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/preview/${row.id}`}
                                className="text-[#0071E3] underline-offset-2 hover:underline"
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
                <p className={labelMuted}>Scripts comerciais</p>
                {SCRIPTS_VENDA.map((script) => (
                  <div key={script.id} className={`${card} p-5 sm:p-6`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className={`text-[15px] font-semibold ${titleTight}`}>
                        {script.titulo}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void copyText(script.id, script.texto)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#86868B] transition hover:bg-black/[0.04] hover:text-[#1D1D1F]"
                      >
                        {copiedKey === script.id ? (
                          <Check
                            className="size-3.5 text-[#0071E3]"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        ) : (
                          <Copy className="size-3.5" strokeWidth={1.5} aria-hidden />
                        )}
                        {copiedKey === script.id ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                    <pre className="mt-3 whitespace-pre-wrap font-[family-name:var(--font-afiliado-sans)] text-[14px] leading-relaxed text-[#86868B]">
                      {script.texto}
                    </pre>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}

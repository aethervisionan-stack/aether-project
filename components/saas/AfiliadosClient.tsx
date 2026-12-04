"use client";

import {
  ArrowUpRight,
  Check,
  Copy,
  Eye,
  ExternalLink,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Snowflake,
  Store,
  Trophy,
  User,
  Utensils,
  Wallet,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import { VitrineShellHeader, vt } from "@/components/saas/VitrineShell";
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
import {
  NICHOS_PREVIA,
  type NichoPreviaId,
} from "@/lib/saas/previas";
import {
  PALETAS_ALTA_CONVERSAO,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";

type PreviaListItem = {
  id: string;
  slug: string;
  nome_empresa: string;
  nicho: string;
  nichoLabel: string;
  cidade: string;
  whatsapp: string;
  corPrimaria: string;
  status_pagamento: string;
  afiliado_ref: string;
  afiliado_id: string;
  comissao_centavos: number;
  created_label: string;
  link_previa: string;
  link_ativar: string;
  link_wizard: string;
};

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
  previas?: PreviaListItem[];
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

const card = vt.cardFlush;
const labelMuted = vt.label;
const titleTight = "tracking-tight text-zinc-900";
const btnPill = vt.btn;
const btnBlue = `${btnPill} bg-[#18181B] text-white hover:bg-black`;
const btnDark = vt.btnDark;
const btnGhost = vt.btnGhost;
const inputApple = vt.input;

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
  amber: "bg-[#F5F5F7] text-zinc-900",
  emerald: "bg-zinc-900/5 text-zinc-900",
  blue: "bg-[#F5F5F7] text-zinc-900",
  slate: "bg-transparent text-zinc-500",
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
  const [previaModalOpen, setPreviaModalOpen] = useState(false);
  const [previaCreating, setPreviaCreating] = useState(false);
  const [previaNome, setPreviaNome] = useState("");
  const [previaNicho, setPreviaNicho] = useState<NichoPreviaId>("restaurante");
  const [previaPaleta, setPreviaPaleta] =
    useState<PaletaPreset>("vermelho_apetite");
  const [previaWhatsapp, setPreviaWhatsapp] = useState("");
  const [previaCidade, setPreviaCidade] = useState("");
  const [lastPrevia, setLastPrevia] = useState<PreviaListItem | null>(null);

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

  function abrirPreviaDetalhada() {
    if (!payload?.afiliado?.codigo) return;
    persistAfiliadoRefClient(payload.afiliado.codigo);
    window.location.href = `/?ref=${encodeURIComponent(payload.afiliado.codigo)}&modo=detalhada`;
  }

  const detalhadaLink = useMemo(() => {
    if (!payload?.afiliado?.codigo) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/?ref=${encodeURIComponent(payload.afiliado.codigo)}&modo=detalhada`;
  }, [payload?.afiliado?.codigo]);

  const whatsappModosScript = useMemo(() => {
    const codigo = payload?.afiliado?.codigo || "CODIGO";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const linkRapida = referralLink || `${origin}/?ref=${codigo}`;
    const linkDetalhada =
      detalhadaLink || `${origin}/?ref=${codigo}&modo=detalhada`;
    const nome = lojaNomeTrim || "sua loja";
    return `Oi! Montei 2 formas de te mostrar o site da ${nome} na Vitrine:

1) Prévia Rápida — em segundos, com nicho e cores prontas (eu monto e te mando o link)
2) Prévia Detalhada — você sobe a logo e a gente extrai a paleta automática (cores + hero)

Prévia detalhada: ${linkDetalhada}
Indicação geral: ${linkRapida}

Qual prefere ver primeiro?`;
  }, [
    payload?.afiliado?.codigo,
    referralLink,
    detalhadaLink,
    lojaNomeTrim,
  ]);

  const previas = payload?.previas || [];
  const previaPalette =
    PALETAS_ALTA_CONVERSAO.find((p) => p.id === previaPaleta) ||
    PALETAS_ALTA_CONVERSAO[0];

  function absoluteLink(path: string) {
    if (typeof window === "undefined") return path;
    if (path.startsWith("http")) return path;
    return `${window.location.origin}${path}`;
  }

  function whatsappMsgForPrevia(p: PreviaListItem) {
    const link = absoluteLink(p.link_previa);
    return `Oi! Montei uma prévia digital pra ${p.nome_empresa} na Vitrine. Dá uma olhada e me fala o que achou: ${link}`;
  }

  async function criarPreviaRapida() {
    setPreviaCreating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/afiliados/previas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeEmpresa: previaNome.trim(),
          nichoId: previaNicho,
          paletaPreset: previaPaleta,
          corPrimaria: previaPalette.primary,
          corSecundaria: previaPalette.secondary,
          whatsapp: previaWhatsapp.trim() || undefined,
          cidade: previaCidade.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        previa?: PreviaListItem;
      };
      if (!res.ok || !data.previa) {
        throw new Error(data.error || "Falha ao criar prévia.");
      }
      setLastPrevia(data.previa);
      setNotice(`Prévia de ${data.previa.nome_empresa} criada.`);
      setPreviaNome("");
      setPreviaWhatsapp("");
      setPreviaCidade("");
      await loadMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao criar prévia.");
    } finally {
      setPreviaCreating(false);
    }
  }

  const trailing = loggedIn ? (
    <div className="flex items-center gap-1.5">
      <span className="hidden max-w-[8rem] truncate text-[12px] text-zinc-500 lg:inline">
        {userEmail || payload?.afiliado?.email || "Parceiro"}
      </span>
      <span className="inline-flex size-8 items-center justify-center rounded-full bg-[#F5F5F7] text-zinc-900">
        <User className="size-4" strokeWidth={1.5} aria-hidden />
      </span>
      <button
        type="button"
        onClick={() => void logout()}
        className="inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 sm:px-3"
      >
        <LogOut className="size-3.5" strokeWidth={1.5} aria-hidden />
        <span className="hidden sm:inline">Sair</span>
      </button>
    </div>
  ) : null;

  const header = (
    <VitrineShellHeader active="afiliados" trailing={trailing} />
  );

  if (!authChecked) {
    return (
      <>
        {header}
        <div className="flex items-center justify-center py-20 text-zinc-500">
          <Loader2 className="size-5 animate-spin" strokeWidth={1.5} aria-hidden />
        </div>
      </>
    );
  }

  if (!loggedIn) {
    return (
      <>
        {header}
        <main className={vt.main}>
          <div>
            <h1 className={vt.title}>Parceiros</h1>
            <p className={`mt-2 max-w-xl ${vt.subtitle}`}>
              Criar Conta de Parceiro ou Entrar — VIP, Pix e vendas ficam
              vinculados à sua conta.
            </p>
          </div>
          <div className="mx-auto w-full max-w-md">
            <ClientAuthPanel
              variant="parceiro"
              initialMode="criar"
              showModeSwitch
              nextPath="/afiliados"
              title="Vitrine Partners"
              subtitle="Google, e-mail + senha ou OTP. Seu código PARCEIRO-XXXX é gerado ao entrar."
              onAuthenticated={() => {
                setLoggedIn(true);
                void loadMe();
              }}
            />
          </div>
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
      <main className={vt.main}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className={vt.title}>Parceiros</h1>
            <p className={`mt-2 max-w-xl ${vt.subtitle}`}>
              Comissão dinâmica até{" "}
              <span className="tabular-nums text-zinc-900">R$ 180</span> por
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
          </div>
        </div>

        {payload?.warning && (
          <p className={`${card} p-6 text-[15px] text-zinc-500 sm:p-8`}>
            {payload.warning}
          </p>
        )}
        {error && (
          <p className="rounded-3xl border border-red-200 bg-red-50 px-5 py-4 text-[15px] text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p className="rounded-3xl border border-zinc-200 bg-white px-5 py-4 text-[15px] text-zinc-700 shadow-[0_2px_20px_rgba(0,0,0,0.03)]">
            {notice}
          </p>
        )}

        {loading && !payload ? (
          <div className="flex items-center gap-2 py-16 text-zinc-500">
            <Loader2 className="size-5 animate-spin" strokeWidth={1.5} aria-hidden />
            Carregando…
          </div>
        ) : (
          <>
            {/* Top hero: código / VIP / vendas / saldo */}
            <section className="space-y-4">
              <div className={vt.hero}>
                <div className="flex flex-wrap items-start justify-between gap-4">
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
                    className={vt.btnLight}
                  >
                    {saqueLoading ? (
                      <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Wallet className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Transferir via Pix
                  </button>
                </div>

                <div className="mt-8 grid gap-4 sm:grid-cols-2">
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
                  <p className="mt-5 text-[13px] text-white/40">
                    {saqueHint}
                  </p>
                ) : (
                  <p className="mt-5 text-[13px] text-white/55">
                    Pronto para transferência · chave Pix cadastrada.
                  </p>
                )}
              </div>

              <div className={`${card} space-y-5 p-6 sm:p-8`}>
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
                        <span className="tabular-nums text-zinc-900">
                          {formatBRLFromCentavos(s.valor_centavos)}
                        </span>
                        <span className="text-[13px] text-zinc-500">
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

            {/* Middle: VIP + Express */}
            <section className="space-y-4">
              <div>
                <h2 className={vt.sectionTitle}>VIP &amp; Express</h2>
                <p className={`mt-1 ${vt.subtitle}`}>
                  Trilha VIP 1–7 e criação rápida estilo iFood para seus clientes.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className={`${card} p-6 sm:p-8`}>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className={`text-[17px] font-semibold ${titleTight}`}>
                        {vipDisplayName(nivelAtual)}
                      </p>
                      <p className="mt-1 text-[13px] text-zinc-500">
                        {vendasAtivadas} conta
                        {vendasAtivadas === 1 ? "" : "s"} ativada
                        {vendasAtivadas === 1 ? "" : "s"}
                      </p>
                    </div>
                    {proximo ? (
                      <p className="text-[13px] text-zinc-500">
                        Próximo:{" "}
                        <span className="text-zinc-900">
                          {vipDisplayName(proximo)}
                        </span>
                        {vendasParaProximo != null
                          ? ` · ${vendasParaProximo} conta${vendasParaProximo === 1 ? "" : "s"}`
                          : ""}
                      </p>
                    ) : (
                      <p className="text-[13px] font-medium text-zinc-900">
                        Topo · VIP 7
                      </p>
                    )}
                  </div>

                  <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-[#18181B] transition-[width] duration-700 ease-out"
                      style={{ width: `${proximo ? progressoPct : 100}%` }}
                    />
                  </div>
                  <p className="mt-4 text-[13px] text-zinc-500">
                    Comissões R$ 150–180 · bônus até R$ 20.000
                  </p>
                </div>

                <div className={`${card} flex flex-col justify-between gap-5 p-6 sm:p-8`}>
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-500">
                      <Zap className="size-3.5" strokeWidth={1.5} aria-hidden />
                      Modo Express
                    </p>
                    <h3 className={`mt-2 text-[17px] font-semibold ${titleTight}`}>
                      Loja Express para Cliente
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                      Cardápio digital estilo iFood — sem personalização, com seu
                      link de indicação.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLastPrevia(null);
                        setPreviaModalOpen(true);
                      }}
                      className={btnDark}
                    >
                      <Wand2 className="size-4" strokeWidth={1.5} aria-hidden />
                      Criar Prévia Rápida
                    </button>
                    <button
                      type="button"
                      onClick={criarLojaExpressParaCliente}
                      className={btnGhost}
                    >
                      <Utensils className="size-4" strokeWidth={1.5} aria-hidden />
                      Criar Loja Express
                      <ExternalLink className="size-3.5 opacity-60" strokeWidth={1.5} aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={criarSiteParaCliente}
                      className={btnGhost}
                    >
                      <Store className="size-4" strokeWidth={1.5} aria-hidden />
                      Criar site/loja completo
                      <ExternalLink className="size-3.5 opacity-60" strokeWidth={1.5} aria-hidden />
                    </button>
                  </div>
                </div>
              </div>

              {/* Minhas Prévias */}
              <div className={`${card} overflow-hidden`}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-6 py-4">
                  <div>
                    <p className={`text-[17px] font-semibold ${titleTight}`}>
                      Minhas Prévias
                    </p>
                    <p className="mt-0.5 text-[13px] text-zinc-500">
                      Status PREVIEW · comissão e ref preservados
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLastPrevia(null);
                      setPreviaModalOpen(true);
                    }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#18181B] px-3.5 text-[13px] font-medium text-white"
                  >
                    <Plus className="size-3.5" strokeWidth={1.5} aria-hidden />
                    Nova prévia
                  </button>
                </div>
                {previas.length === 0 ? (
                  <p className="px-6 py-8 text-center text-[14px] text-zinc-500">
                    Nenhuma prévia ainda. Monte em segundos e envie no WhatsApp.
                  </p>
                ) : (
                  <ul className="divide-y divide-black/[0.04]">
                    {previas.map((p) => (
                      <li
                        key={p.id}
                        className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ background: p.corPrimaria || "#18181B" }}
                              aria-hidden
                            />
                            <p className="truncate font-medium text-zinc-900">
                              {p.nome_empresa}
                            </p>
                          </div>
                          <p className="mt-1 text-[13px] text-zinc-500">
                            {p.nichoLabel}
                            {p.cidade ? ` · ${p.cidade}` : ""} · {p.created_label}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                `previa-${p.id}`,
                                absoluteLink(p.link_previa),
                              )
                            }
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                          >
                            {copiedKey === `previa-${p.id}` ? (
                              <Check className="size-3.5" strokeWidth={1.5} aria-hidden />
                            ) : (
                              <Copy className="size-3.5" strokeWidth={1.5} aria-hidden />
                            )}
                            Copiar link
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                `wa-${p.id}`,
                                whatsappMsgForPrevia(p),
                              )
                            }
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                          >
                            {copiedKey === `wa-${p.id}` ? (
                              <Check className="size-3.5" strokeWidth={1.5} aria-hidden />
                            ) : (
                              <MessageCircle className="size-3.5" strokeWidth={1.5} aria-hidden />
                            )}
                            Copiar WhatsApp
                          </button>
                          <Link
                            href={p.link_previa}
                            target="_blank"
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                          >
                            <Eye className="size-3.5" strokeWidth={1.5} aria-hidden />
                            Visualizar
                          </Link>
                          <Link
                            href={p.link_wizard}
                            className="inline-flex min-h-9 items-center gap-1 rounded-full bg-zinc-900 px-3 text-[12px] font-medium text-white"
                          >
                            Preencher passo a passo
                          </Link>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                `ativar-${p.id}`,
                                absoluteLink(p.link_ativar),
                              )
                            }
                            className="inline-flex min-h-9 items-center gap-1 rounded-full border border-zinc-200 px-3 text-[12px] font-medium text-zinc-700"
                          >
                            {copiedKey === `ativar-${p.id}` ? (
                              <Check className="size-3.5" strokeWidth={1.5} aria-hidden />
                            ) : (
                              <ExternalLink className="size-3.5" strokeWidth={1.5} aria-hidden />
                            )}
                            Enviar link cliente finalizar
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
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
                        current ? "ring-2 ring-zinc-900/20" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className={`text-[17px] font-semibold ${titleTight}`}>
                            {vipDisplayName(nivel)}
                          </p>
                          <p className="mt-0.5 text-[12px] text-zinc-500">
                            {nivel.metal}
                          </p>
                        </div>
                        {claimed ? (
                          <span className="rounded-full bg-zinc-900/5 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                            Resgatado
                          </span>
                        ) : unlocked ? (
                          <span className="rounded-full bg-black/[0.04] px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                            Ativo
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
                        <div
                          className="h-full rounded-full bg-[#18181B] transition-[width] duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <dl className="mt-4 space-y-2 text-[13px]">
                        <div className="flex justify-between gap-2">
                          <dt className="text-zinc-500">Contas</dt>
                          <dd className="tabular-nums text-zinc-900">{faixa}</dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-zinc-500">Comissão</dt>
                          <dd className="tabular-nums font-medium text-zinc-900">
                            {formatBRLFromCentavos(nivel.comissaoCentavos)}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-zinc-500">Bônus</dt>
                          <dd className="text-right tabular-nums text-zinc-900">
                            {bonus == null
                              ? "Kit Pro"
                              : formatBRLFromCentavos(bonus)}
                          </dd>
                        </div>
                      </dl>

                      <p className="mt-3 flex-1 text-[12px] leading-relaxed text-zinc-500">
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
                  <Trophy className="size-5 text-zinc-900" strokeWidth={1.5} aria-hidden />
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
                      <p className="text-[12px] font-medium text-zinc-500">
                        {p.posicao}º
                      </p>
                      <p className="mt-1 text-[17px] font-semibold tabular-nums tracking-tight text-zinc-900">
                        {p.premioLabel ||
                          formatBRLFromCentavos(p.premioCentavos)}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-[14px]">
                    <thead>
                      <tr className="border-b border-black/[0.06] text-[12px] font-medium text-zinc-500">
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
                            className="px-5 py-10 text-center text-zinc-500"
                          >
                            Ranking ainda sem dados neste mês.
                          </td>
                        </tr>
                      ) : (
                        rankingRows.map((row) => (
                          <tr
                            key={`${row.posicao}-${row.codigo}`}
                            className={`border-b border-black/[0.04] ${
                              row.isYou ? "bg-zinc-900/5" : ""
                            }`}
                          >
                            <td
                              className={`px-5 py-3.5 tabular-nums ${
                                row.posicao <= 3
                                  ? "font-semibold text-zinc-900"
                                  : "text-zinc-500"
                              }`}
                            >
                              {row.posicao}
                            </td>
                            <td className="px-5 py-3.5 text-zinc-900">
                              {row.nome}
                              {row.isYou ? (
                                <span className="ml-1.5 text-[12px] text-zinc-900">
                                  você
                                </span>
                              ) : null}
                              {row.isDemo ? (
                                <span className="ml-1.5 text-[11px] uppercase tracking-wide text-zinc-500">
                                  demo
                                </span>
                              ) : null}
                              <span className="mt-0.5 block text-[12px] text-zinc-500">
                                {row.cidade}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-[13px] text-zinc-900">
                              {/^VIP/i.test(row.vipLabel)
                                ? row.vipLabel
                                : `VIP ${row.vipNivel}`}
                            </td>
                            <td className="px-5 py-3.5 tabular-nums text-zinc-900">
                              {row.sitesVendidos}
                            </td>
                            <td className="px-5 py-3.5 tabular-nums text-zinc-900">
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

            {/* Guia Rápido / Playbook */}
            <section className="space-y-4">
              <div>
                <h2 className={`text-[22px] font-semibold ${titleTight}`}>
                  Guia Rápido para Maximizar Suas Vendas
                </h2>
                <p className={`mt-1 ${labelMuted}`}>
                  Playbook em 4 passos — da rua à bola de neve VIP
                </p>
              </div>
              <ol className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    n: "1",
                    icon: MapPin,
                    title: "Prospecte no iFood e no Maps",
                    body: "Liste restaurantes e comércios locais no iFood e Google Maps. Aborde com o script pronto e seu ?ref=.",
                  },
                  {
                    n: "2",
                    icon: Zap,
                    title: "Mostre a Prévia Rápida",
                    body: "Em segundos monte um site fictício do nicho e envie no WhatsApp — o dono vê o valor na hora.",
                  },
                  {
                    n: "3",
                    icon: Wand2,
                    title: "Feche com a Prévia Detalhada",
                    body: "Peça a logo, abra /?ref=CODIGO&modo=detalhada e mostre a paleta automática + hero do negócio.",
                  },
                  {
                    n: "4",
                    icon: Snowflake,
                    title: "Bola de neve VIP",
                    body: "Cada ativação sobe seu VIP (1–7). Reinvista comissões em mais abordagens e multiplique o ranking.",
                  },
                ].map((step) => {
                  const Icon = step.icon;
                  return (
                    <li
                      key={step.n}
                      className={`${card} flex gap-4 p-5 sm:p-6`}
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-[13px] font-semibold text-white">
                        {step.n}
                      </span>
                      <div className="min-w-0">
                        <p className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-zinc-900">
                          <Icon
                            className="size-3.5 text-zinc-500"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                          {step.title}
                        </p>
                        <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                          {step.body}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Prospecção */}
            <section className="space-y-4">
              <div>
                <h2 className={`text-[22px] font-semibold ${titleTight}`}>
                  Prospecção
                </h2>
                <p className={`mt-1 ${labelMuted}`}>
                  Duas prévias · link ?ref= · WhatsApp
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className={`${card} flex flex-col justify-between gap-5 p-6 sm:p-8`}>
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-500">
                      <Zap className="size-3.5" strokeWidth={1.5} aria-hidden />
                      Segundos
                    </p>
                    <h3 className={`mt-2 text-[17px] font-semibold ${titleTight}`}>
                      Prévia Rápida
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                      Modal atual: nome, nicho e paleta. Link `/previa/[slug]`
                      pronto para WhatsApp.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLastPrevia(null);
                      setPreviaModalOpen(true);
                    }}
                    className={btnDark}
                  >
                    <Wand2 className="size-4" strokeWidth={1.5} aria-hidden />
                    Abrir Prévia Rápida
                  </button>
                </div>

                <div className={`${card} flex flex-col justify-between gap-5 p-6 sm:p-8`}>
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-500">
                      <Wand2 className="size-3.5" strokeWidth={1.5} aria-hidden />
                      Logo → paleta
                    </p>
                    <h3 className={`mt-2 text-[17px] font-semibold ${titleTight}`}>
                      Prévia Detalhada
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
                      Wizard completo com upload de logo, cores automática e
                      hero do nicho.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={abrirPreviaDetalhada}
                    className={btnDark}
                  >
                    <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden />
                    Abrir Prévia Detalhada
                  </button>
                </div>
              </div>

              <div className={`${card} p-6 sm:p-8`}>
                <p className={labelMuted}>Script WhatsApp · 2 modos</p>
                <h3 className={`mt-1 text-[17px] font-semibold ${titleTight}`}>
                  Explique Prévia Rápida vs Detalhada
                </h3>
                <div className="mt-3 max-h-40 overflow-y-auto rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[13px] leading-relaxed whitespace-pre-wrap text-zinc-600">
                  {whatsappModosScript}
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText("wa-modos", whatsappModosScript)
                    }
                    className={`flex-1 ${btnGhost}`}
                  >
                    {copiedKey === "wa-modos" ? (
                      <Check className="size-4 text-zinc-900" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    {copiedKey === "wa-modos"
                      ? "Copiado"
                      : "Copiar script WhatsApp"}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(whatsappModosScript)}`}
                    target="_blank"
                    rel="noreferrer"
                    className={`flex-1 ${btnBlue}`}
                  >
                    <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                    Abrir WhatsApp
                  </a>
                </div>
              </div>

              <div className={`${card} p-6 sm:p-8`}>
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
                      <Check className="size-4 text-zinc-900" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    {copiedKey === "link" ? "Copiado" : "Copiar"}
                  </button>
                </div>
                {detalhadaLink ? (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      readOnly
                      value={detalhadaLink}
                      className={`${inputApple} font-mono text-[13px]`}
                      aria-label="Link prévia detalhada"
                    />
                    <button
                      type="button"
                      onClick={() => void copyText("link-det", detalhadaLink)}
                      className={btnGhost}
                    >
                      {copiedKey === "link-det" ? (
                        <Check className="size-4 text-zinc-900" strokeWidth={1.5} aria-hidden />
                      ) : (
                        <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                      )}
                      {copiedKey === "link-det" ? "Copiado" : "Copiar detalhada"}
                    </button>
                  </div>
                ) : null}
              </div>

              <div className={`${card} p-6 sm:p-8`}>
                <p className={labelMuted}>WhatsApp por nome da loja</p>
                <h3 className={`mt-1 text-[17px] font-semibold ${titleTight}`}>
                  Mensagem personalizada
                </h3>
                <label className="mt-4 block text-[13px] text-zinc-500">
                  Nome da loja
                  <input
                    value={lojaNome}
                    onChange={(e) => setLojaNome(e.target.value)}
                    placeholder="Ex.: Burger do Zé"
                    className={`mt-1.5 ${inputApple}`}
                  />
                </label>
                <div className="mt-3 rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[14px] leading-relaxed text-zinc-500">
                  {whatsappProspectMsg}
                </div>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => void copyText("wa-msg", whatsappProspectMsg)}
                    className={`flex-1 ${btnGhost}`}
                  >
                    {copiedKey === "wa-msg" ? (
                      <Check className="size-4 text-zinc-900" strokeWidth={1.5} aria-hidden />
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

              <div className={`${card} p-6 sm:p-8`}>
                <p className={labelMuted}>Simulador de volume</p>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <span
                    className={`text-[36px] font-semibold tabular-nums ${titleTight}`}
                  >
                    {sitesSemana}
                  </span>
                  <span className="text-[13px] text-zinc-500">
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
                  className="mt-3 w-full accent-[#18181B]"
                  aria-label="Contas por semana"
                />
                <p className="mt-4 text-[15px] text-zinc-500">
                  <span className="font-medium tabular-nums text-zinc-900">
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
                      <tr className="border-b border-black/[0.06] text-[12px] font-medium text-zinc-500">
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
                            className="px-5 py-8 text-center text-zinc-500"
                          >
                            Nenhum indicado ainda. Use o WhatsApp ou crie a
                            prévia.
                          </td>
                        </tr>
                      ) : (
                        payload!.clientes.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b border-black/[0.04] text-zinc-900"
                          >
                            <td className="px-5 py-3.5 font-medium">
                              {row.nome_empresa}
                            </td>
                            <td className="px-5 py-3.5 text-zinc-500">
                              {row.dominio}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`text-[13px] ${
                                  row.status_pagamento === "ativo"
                                    ? "text-zinc-900"
                                    : "text-zinc-500"
                                }`}
                              >
                                {statusClienteLabel(row, comissaoLabel)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/preview/${row.id}`}
                                className="text-zinc-900 underline-offset-2 hover:underline"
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
                  <div key={script.id} className={`${card} p-6 sm:p-8`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className={`text-[15px] font-semibold ${titleTight}`}>
                        {script.titulo}
                      </h3>
                      <button
                        type="button"
                        onClick={() => void copyText(script.id, script.texto)}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-zinc-500 transition hover:bg-black/[0.04] hover:text-zinc-900"
                      >
                        {copiedKey === script.id ? (
                          <Check
                            className="size-3.5 text-zinc-900"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        ) : (
                          <Copy className="size-3.5" strokeWidth={1.5} aria-hidden />
                        )}
                        {copiedKey === script.id ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                    <pre className="mt-3 whitespace-pre-wrap font-[family-name:var(--font-afiliado-sans)] text-[14px] leading-relaxed text-zinc-500">
                      {script.texto}
                    </pre>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {previaModalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Criar Prévia Rápida"
          onClick={() => !previaCreating && setPreviaModalOpen(false)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={labelMuted}>Partners</p>
                <h2 className={`mt-1 text-[20px] font-semibold ${titleTight}`}>
                  Criar Prévia Rápida
                </h2>
                <p className="mt-1 text-[13px] text-zinc-500">
                  Site fictício por nicho · status PREVIEW · seu ref no link
                </p>
              </div>
              <button
                type="button"
                disabled={previaCreating}
                onClick={() => setPreviaModalOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600"
                aria-label="Fechar"
              >
                <X className="size-4" strokeWidth={1.5} aria-hidden />
              </button>
            </div>

            {lastPrevia ? (
              <div className="mt-5 space-y-3">
                <div className="rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[14px] text-zinc-700">
                  Prévia pronta:{" "}
                  <span className="font-semibold text-zinc-900">
                    {lastPrevia.nome_empresa}
                  </span>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        "modal-link",
                        absoluteLink(lastPrevia.link_previa),
                      )
                    }
                    className={btnGhost}
                  >
                    {copiedKey === "modal-link" ? (
                      <Check className="size-4" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Copiar link
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copyText(
                        "modal-wa",
                        whatsappMsgForPrevia(lastPrevia),
                      )
                    }
                    className={btnGhost}
                  >
                    {copiedKey === "modal-wa" ? (
                      <Check className="size-4" strokeWidth={1.5} aria-hidden />
                    ) : (
                      <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                    )}
                    Copiar WhatsApp
                  </button>
                  <Link
                    href={lastPrevia.link_previa}
                    target="_blank"
                    className={btnDark}
                  >
                    <Eye className="size-4" strokeWidth={1.5} aria-hidden />
                    Visualizar
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setLastPrevia(null);
                      setPreviaNome("");
                    }}
                    className="text-[13px] font-medium text-zinc-500"
                  >
                    Criar outra
                  </button>
                </div>
              </div>
            ) : (
              <form
                className="mt-5 space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void criarPreviaRapida();
                }}
              >
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Nome *</span>
                  <input
                    required
                    value={previaNome}
                    onChange={(e) => setPreviaNome(e.target.value)}
                    className={inputApple}
                    placeholder="Nome do negócio"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Nicho</span>
                  <select
                    value={previaNicho}
                    onChange={(e) =>
                      setPreviaNicho(e.target.value as NichoPreviaId)
                    }
                    className={inputApple}
                  >
                    {NICHOS_PREVIA.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                  <span className="block text-[12px] text-zinc-400">
                    {
                      NICHOS_PREVIA.find((n) => n.id === previaNicho)?.blurb
                    }
                  </span>
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Cor / tema</span>
                  <select
                    value={previaPaleta}
                    onChange={(e) =>
                      setPreviaPaleta(e.target.value as PaletaPreset)
                    }
                    className={inputApple}
                  >
                    {PALETAS_ALTA_CONVERSAO.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <span className="mt-2 flex items-center gap-2 text-[12px] text-zinc-500">
                    <span
                      className="size-4 rounded-full ring-1 ring-black/10"
                      style={{ background: previaPalette.primary }}
                    />
                    <span
                      className="size-4 rounded-full ring-1 ring-black/10"
                      style={{ background: previaPalette.secondary }}
                    />
                    {previaPalette.primary} · {previaPalette.secondary}
                  </span>
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>WhatsApp (opcional)</span>
                  <input
                    value={previaWhatsapp}
                    onChange={(e) => setPreviaWhatsapp(e.target.value)}
                    className={inputApple}
                    placeholder="11999999999"
                    inputMode="tel"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className={labelMuted}>Cidade (opcional)</span>
                  <input
                    value={previaCidade}
                    onChange={(e) => setPreviaCidade(e.target.value)}
                    className={inputApple}
                    placeholder="São Paulo"
                  />
                </label>
                <button
                  type="submit"
                  disabled={previaCreating || previaNome.trim().length < 2}
                  className={`w-full ${btnDark}`}
                >
                  {previaCreating ? (
                    <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <Wand2 className="size-4" strokeWidth={1.5} aria-hidden />
                  )}
                  Gerar prévia
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

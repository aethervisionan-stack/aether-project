"use client";

import {
  Bike,
  CalendarClock,
  Check,
  Clock3,
  Copy,
  CreditCard,
  ExternalLink,
  Home,
  ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Palette,
  ShoppingBag,
  Sparkles,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AjudaTooltip } from "@/components/saas/AjudaTooltip";
import {
  PersonalizarVisual,
  type EditStudioTab,
} from "@/components/saas/PersonalizarVisual";
import { UberDirectSettingsPanel } from "@/components/saas/UberDirectSettingsPanel";
import { Badge } from "@/components/saas/ui";
import { VitrineLogo } from "@/components/VitrineLogo";
import { VitrineShellHeader, vt } from "@/components/saas/VitrineShell";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { VITRINEAPP_ROOT_DOMAIN } from "@/lib/saas/domain";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";

type PainelNavId =
  | "resumo"
  | "agenda"
  | "acoes"
  | "entrega"
  | "assinatura";

function isOwnedComBrDomain(dominio: string): boolean {
  const host = String(dominio || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .split("/")[0]
    .split(":")[0];
  if (!host.endsWith(".com.br")) return false;
  if (
    host === VITRINEAPP_ROOT_DOMAIN ||
    host.endsWith(`.${VITRINEAPP_ROOT_DOMAIN}`)
  ) {
    return false;
  }
  return true;
}

type MeResponse = {
  site?: SiteRecord | null;
  sites?: SiteRecord[];
  auth?: string;
  error?: string;
};

type PainelAppointment = {
  id: string;
  status: string;
  dateLabel: string;
  timeSlot: string;
  customerName: string;
  customerWhatsapp: string;
  total: number;
  services: { nome: string; qty: number }[];
  createdAt: string;
};

type ActionTile = {
  id: string;
  title: string;
  desc: string;
  tab: EditStudioTab;
  icon: typeof ShoppingBag;
  ajuda?: string;
};

const ACTION_TILES: ActionTile[] = [
  {
    id: "catalogo",
    title: "Cardápio / Produtos",
    desc: "Itens, preços e categorias",
    tab: "catalogo",
    icon: ShoppingBag,
  },
  {
    id: "identidade",
    title: "Identidade Visual",
    desc: "Logo, fotos e paleta",
    tab: "visual",
    icon: Palette,
    ajuda: AJUDA.paletaConversao,
  },
  {
    id: "pix",
    title: "Pagamentos",
    desc: "Conta bancária e Pix",
    tab: "textos",
    icon: WalletCards,
    ajuda: AJUDA.chavePixCarteira,
  },
  {
    id: "local",
    title: "Local & Horários",
    desc: "Endereço e funcionamento",
    tab: "textos",
    icon: MapPin,
  },
];

const PAINEL_NAV: {
  id: PainelNavId;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "resumo", label: "Resumo", icon: LayoutDashboard },
  { id: "agenda", label: "Agenda", icon: CalendarClock },
  { id: "acoes", label: "Loja", icon: ShoppingBag },
  { id: "entrega", label: "Entrega", icon: Bike },
  { id: "assinatura", label: "Plano", icon: CreditCard },
];

function formatDateBR(iso: string | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function ConnectStripeButton({
  siteId,
  email,
  businessName,
  cpfCnpj,
  alreadyLinked,
  enabled,
  onLinked,
}: {
  siteId: string;
  email: string;
  businessName: string;
  cpfCnpj: string;
  alreadyLinked?: boolean;
  enabled?: boolean;
  onLinked?: (accountId: string, enabled: boolean) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function startOnboarding() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/stripe/connect/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          email,
          nomeRazaoSocial: businessName,
          cpfCnpj,
        }),
      });
      const data = (await res.json()) as {
        accountId?: string;
        stripeAccountId?: string;
        url?: string | null;
        onboardingUrl?: string | null;
        simulated?: boolean;
        stripe_connect_enabled?: boolean;
        error?: string;
        hint?: string;
      };
      if (!res.ok || !(data.accountId || data.stripeAccountId)) {
        throw new Error(
          [data.error, data.hint].filter(Boolean).join(" — ") ||
            "Falha ao conectar conta bancária",
        );
      }
      const accountId = String(data.accountId || data.stripeAccountId || "");
      onLinked?.(accountId, Boolean(data.stripe_connect_enabled));
      const link = data.onboardingUrl || data.url;
      if (link) {
        window.location.href = link;
        return;
      }
      setMsg(
        data.simulated
          ? "Conta bancária simulada — ambiente de teste."
          : "Conta bancária vinculada.",
      );
    } catch (err) {
      setMsg(
        err instanceof Error ? err.message : "Erro ao conectar conta bancária",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => void startOnboarding()}
        className={vt.btnDark}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
        ) : null}
        {enabled
          ? "🏦 Gerenciar Conta Bancária"
          : alreadyLinked
            ? "🏦 Continuar Conexão Bancária"
            : "🏦 Conectar Minha Conta Bancária Agora"}
      </button>
      {msg ? <p className="text-[12px] text-zinc-500">{msg}</p> : null}
    </div>
  );
}

export function PainelGerenciarClient() {
  const router = useRouter();
  const search = useSearchParams();
  const [site, setSite] = useState<SiteRecord | null>(null);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [emptySites, setEmptySites] = useState(false);
  const [authMode, setAuthMode] = useState<string>("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<EditStudioTab>("visual");
  const [portalMsg, setPortalMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saveFlash, setSaveFlash] = useState(false);
  const [stripeLoading, setStripeLoading] = useState(false);
  const [stripeError, setStripeError] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<PainelAppointment[]>([]);
  const [painelNav, setPainelNav] = useState<PainelNavId>("resumo");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setEmptySites(false);
    try {
      const res = await fetch("/api/painel/me", { cache: "no-store" });
      const data = (await res.json()) as MeResponse;
      if (!res.ok) {
        setError(data.error || "Não autenticado.");
        setSite(null);
        setSites([]);
        return;
      }
      const list = Array.isArray(data.sites)
        ? data.sites
        : data.site
          ? [data.site]
          : [];
      setAuthMode(data.auth || "");
      if (list.length === 0) {
        setEmptySites(true);
        setSite(null);
        setSites([]);
        return;
      }
      setSites(list);
      setSite(list[0]);
    } catch {
      setError("Falha ao carregar o painel.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const tab = search.get("tab");
    if (
      tab === "visual" ||
      tab === "textos" ||
      tab === "catalogo" ||
      tab === "fotos"
    ) {
      setStudioTab(tab);
      setDrawerOpen(true);
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const siteId = site?.id;
    if (!siteId) {
      setAppointments([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/appointments?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          appointments?: PainelAppointment[];
        };
        if (!cancelled) {
          setAppointments(
            Array.isArray(data.appointments) ? data.appointments : [],
          );
        }
      } catch {
        if (!cancelled) setAppointments([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [site?.id]);

  // After Stripe Connect Account Link return/refresh, sync charges_enabled.
  useEffect(() => {
    const flag = search.get("stripe_connect");
    if (flag !== "return" && flag !== "refresh") return;
    const siteId = site?.id;
    if (!siteId) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/stripe/connect/status?siteId=${encodeURIComponent(siteId)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          stripeAccountId?: string;
          stripe_connect_enabled?: boolean;
          error?: string;
        };
        if (!res.ok || cancelled) return;
        setSite((prev) => {
          if (!prev || prev.id !== siteId) return prev;
          const nextContent = withContentDefaults(
            {
              ...prev.conteudo_json,
              stripe_account_id:
                data.stripeAccountId ||
                prev.conteudo_json?.stripe_account_id ||
                "",
              stripe_connect_enabled: Boolean(data.stripe_connect_enabled),
            },
            { cidade: prev.cidade, estilo: prev.estilo },
          );
          const next = { ...prev, conteudo_json: nextContent };
          setSites((list) =>
            list.map((s) => (s.id === next.id ? next : s)),
          );
          return next;
        });
        setPortalMsg(
          data.stripe_connect_enabled
            ? "✓ Conta Bancária Conectada — Recebimentos Ativos"
            : "Status: Aguardando conexão bancária",
        );
      } catch {
        /* ignore soft status failures */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [search, site?.id]);

  const content = useMemo(() => {
    if (!site) return null;
    return withContentDefaults(site.conteudo_json, {
      cidade: site.cidade,
      estilo: site.estilo,
    });
  }, [site]);

  const isLoja =
    content?.modoPrincipal === "loja" ||
    content?.layout_tipo === "ifood-express";

  function openStudio(tab: EditStudioTab) {
    setStudioTab(tab);
    setDrawerOpen(true);
  }

  function flashSaved() {
    setSaveFlash(true);
    window.setTimeout(() => setSaveFlash(false), 2800);
  }

  async function logout() {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    await fetch("/api/painel/logout", { method: "POST" });
    router.replace("/painel");
    router.refresh();
  }

  async function copyLink(url: string) {
    try {
      const absolute =
        url.startsWith("http") ? url : `${window.location.origin}${url}`;
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* ignore */
    }
  }

  async function startStripeCheckout() {
    if (!site) return;
    setStripeLoading(true);
    setStripeError(null);
    try {
      const email =
        site.owner_email ||
        site.conteudo_json?.owner_email ||
        "";
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: site.id,
          dominio: site.dominio,
          nomeEmpresa: site.nome_empresa,
          emailCliente: email,
          afiliado_ref:
            site.conteudo_json?.afiliado_ref || undefined,
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        throw new Error(
          data.error ||
            "Não foi possível abrir a tela de pagamento. Tente de novo.",
        );
      }
      window.location.href = data.url;
    } catch (err) {
      setStripeError(
        err instanceof Error ? err.message : "Falha ao iniciar o Stripe.",
      );
      setStripeLoading(false);
    }
  }

  const logoutBtn = (
    <button
      type="button"
      onClick={() => void logout()}
      className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
    >
      <LogOut className="size-3.5" strokeWidth={1.5} aria-hidden />
      <span className="hidden sm:inline">Sair</span>
    </button>
  );

  if (loading) {
    return (
      <>
        <VitrineShellHeader active="painel" trailing={logoutBtn} />
        <main className={vt.main} aria-busy="true" aria-label="Carregando painel">
          <div className="space-y-3">
            <div className={`${vt.skeleton} h-4 w-28`} />
            <div className={`${vt.skeleton} h-9 w-64 max-w-full`} />
            <div className={`${vt.skeleton} h-4 w-48`} />
          </div>
          <div className={`${vt.skeleton} h-36 w-full`} />
          <div className="grid items-stretch gap-4 sm:grid-cols-2">
            <div className={`${vt.skeleton} h-24`} />
            <div className={`${vt.skeleton} h-24`} />
            <div className={`${vt.skeleton} h-24`} />
            <div className={`${vt.skeleton} h-24`} />
          </div>
          <div className={`${vt.skeleton} h-48 w-full`} />
        </main>
      </>
    );
  }

  if (emptySites) {
    return (
      <>
        <VitrineShellHeader active="painel" trailing={logoutBtn} />
        <main className={vt.main}>
          <div className={`${vt.card} mx-auto max-w-md text-center`}>
            <h2 className={vt.title}>Nenhum site vinculado</h2>
            <p className={`mt-2 ${vt.subtitle}`}>
              Crie seu primeiro site institucional ou loja No MyStore — com você
              logado, o projeto entra automaticamente no painel.
            </p>
            <Link href="/" className={`mt-6 w-full ${vt.btnDark}`}>
              Criar primeiro site ou loja
            </Link>
          </div>
        </main>
      </>
    );
  }

  if (error || !site || !content) {
    return (
      <>
        <VitrineShellHeader active="painel" trailing={logoutBtn} />
        <main className={vt.main}>
          <div className={`${vt.card} mx-auto max-w-md text-center`}>
            <p className="text-sm text-red-600">{error || "Não autenticado."}</p>
            <div className="mt-4 flex flex-col gap-2">
              <Link href="/painel" className="text-sm font-medium text-zinc-900 underline underline-offset-2">
                Ir para o login
              </Link>
              <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-800">
                Voltar ao início
              </Link>
            </div>
          </div>
        </main>
      </>
    );
  }

  const current = site;
  const isActive = current.status_pagamento === "ativo";
  const planLabel = isActive ? "Ativo · R$ 70/mês" : "Prévia pendente";
  const siteUrl = isActive
    ? `https://${current.dominio}`
    : `/preview/${current.id}`;
  const publicLabel = isActive
    ? current.dominio
    : `preview/${current.id.slice(0, 8)}`;

  function shareWhatsApp() {
    const absolute = isActive
      ? `https://${current.dominio}`
      : `${window.location.origin}/preview/${current.id}`;
    const msg = `Olá! Conheça ${current.nome_empresa}: ${absolute}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <>
      {saveFlash && (
        <div
          role="status"
          className="fixed left-1/2 top-4 z-[100] w-[min(92vw,24rem)] -translate-x-1/2 rounded-full border border-emerald-200 bg-white px-4 py-3 text-center text-sm font-medium text-emerald-700 shadow-[0_2px_20px_rgba(0,0,0,0.08)]"
        >
          Alterações salvas no ar
        </div>
      )}

      <VitrineShellHeader active="painel" trailing={logoutBtn} />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-0 px-0 lg:flex-row lg:gap-0">
        {/* Sidebar */}
        <aside className="shrink-0 border-b border-black/5 bg-[#F5F5F7] lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:w-56 lg:border-b-0 lg:border-r lg:border-black/5">
          <nav
            aria-label="Menu do painel"
            className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-col lg:overflow-visible lg:px-3 lg:py-6"
          >
            {PAINEL_NAV.map((item) => {
              const Icon = item.icon;
              const active = painelNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPainelNav(item.id);
                    const el = document.getElementById(`painel-${item.id}`);
                    el?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition-all duration-200 ${
                    active
                      ? "bg-white text-[#1D1D1F] shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
                      : "text-[#6E6E73] hover:bg-white/70 hover:text-[#1D1D1F]"
                  }`}
                >
                  <Icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  {item.label}
                </button>
              );
            })}
            <Link
              href="/"
              className="mt-auto hidden items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-semibold text-[#6E6E73] transition hover:bg-white/70 hover:text-[#1D1D1F] lg:inline-flex"
            >
              <Home className="size-4" strokeWidth={1.75} aria-hidden />
              Criar outra loja
            </Link>
          </nav>
        </aside>

      <main className="min-w-0 flex-1 space-y-8 bg-white px-5 py-8 pb-36 sm:px-8 sm:pb-40 lg:px-10">
        {/* Top: title + hero */}
        <div id="painel-resumo" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className={`flex flex-wrap items-center gap-2 ${vt.label}`}>
                <span>
                  {authMode === "demo"
                    ? "Simulação"
                    : "Painel da Sua Loja"}
                </span>
                <span aria-hidden>·</span>
                <VitrineLogo size="sm" href={false} className="text-[#6E6E73]" />
              </div>
              <h1 className={`mt-1 ${vt.title}`}>{site.nome_empresa}</h1>
              <p className={`mt-1 ${vt.subtitle}`}>
                Modo {isLoja ? "Loja Completa" : "Site Catálogo"}
                <AjudaTooltip texto={AJUDA.siteVitrineVsLoja} className="ml-1" />
              </p>
            </div>
            {sites.length > 1 && (
              <div className={vt.tabsScroll}>
                <div
                  role="tablist"
                  aria-label="Seus sites"
                  className="inline-flex min-w-max gap-2"
                >
                  {sites.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={s.id === site.id}
                      onClick={() => setSite(s)}
                      className={`h-9 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition ${
                        s.id === site.id
                          ? "bg-[#18181B] text-white"
                          : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                      }`}
                    >
                      {s.nome_empresa}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {!isActive && (
            <div className={`${vt.card} border-amber-200/80`}>
              <p className="text-[13px] font-medium text-amber-700">
                Domínio oficial
              </p>
              <h3 className="mt-1 text-lg font-semibold tracking-tight text-zinc-900">
                Prévia pronta — ative o domínio .com.br
              </h3>
              <p className={`mt-2 max-w-xl ${vt.subtitle}`}>
                A ativação libera o endereço oficial, SSL e o plano mensal com 30
                dias de trial.
              </p>
              <button
                type="button"
                disabled={stripeLoading}
                onClick={() => void startStripeCheckout()}
                className={`mt-4 ${vt.btnDark}`}
              >
                {stripeLoading ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                ) : null}
                Ativar domínio oficial
              </button>
              {stripeError && (
                <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {stripeError}
                </p>
              )}
            </div>
          )}

          <section className={vt.hero}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 text-[13px] font-medium text-white/60">
                  <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
                  Online e seguro
                  <AjudaTooltip texto={AJUDA.sslSeguranca} />
                </div>
                <p className="mt-3 font-mono text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">
                  {publicLabel}
                </p>
                <p className="mt-2 text-[13px] text-white/45">
                  Domínio .com.br
                  <AjudaTooltip texto={AJUDA.dominioComBr} className="ml-1" />
                  {" · "}
                  {content.dominio_status || (isActive ? "ativo" : "pendente")}
                  {" · "}
                  <span className="tabular-nums">{planLabel}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={siteUrl}
                  target={isActive ? "_blank" : undefined}
                  rel={isActive ? "noreferrer" : undefined}
                  className={vt.btnLight}
                >
                  <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden />
                  Abrir Site
                </a>
                <button
                  type="button"
                  onClick={() => void copyLink(siteUrl)}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 text-[15px] font-medium text-white transition hover:bg-white/15"
                >
                  {copied ? (
                    <Check className="size-4" strokeWidth={1.5} aria-hidden />
                  ) : (
                    <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                  )}
                  {copied ? "Copiado" : "Copiar"}
                </button>
                <button
                  type="button"
                  onClick={shareWhatsApp}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-5 text-[15px] font-medium text-white transition hover:bg-white/15"
                >
                  <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                  WhatsApp
                </button>
              </div>
            </div>
          </section>

          {/* Big sales metric cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-3xl border border-black/5 bg-[#F5F5F7] p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-6">
              <p className="text-[12px] font-semibold text-[#6E6E73]">
                Vendas do mês
              </p>
              <p className="mt-2 text-[2rem] font-semibold tracking-tight tabular-nums text-[#1D1D1F]">
                R$&nbsp;0
              </p>
              <p className="mt-1 text-[12px] text-[#6E6E73]">
                100% na sua conta · 0% de comissão
              </p>
            </div>
            <div className="rounded-3xl border border-black/5 bg-[#F5F5F7] p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-6">
              <p className="text-[12px] font-semibold text-[#6E6E73]">
                Pedidos
              </p>
              <p className="mt-2 text-[2rem] font-semibold tracking-tight tabular-nums text-[#1D1D1F]">
                {appointments.length}
              </p>
              <Badge tone="success" className="mt-2" dot>
                Ativo
              </Badge>
            </div>
            <div className="rounded-3xl border border-black/5 bg-[#F5F5F7] p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-6">
              <p className="text-[12px] font-semibold text-[#6E6E73]">
                Lucro vs apps
              </p>
              <p className="mt-2 text-[2rem] font-semibold tracking-tight tabular-nums text-emerald-600">
                +27%
              </p>
              <p className="mt-1 text-[12px] text-[#6E6E73]">
                Margem que os apps levavam
              </p>
            </div>
          </div>

          {/* macOS/iOS-style order alert */}
          <div className="apple-ios-toast flex items-start gap-3 p-4">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#1D1D1F] text-white">
              <Sparkles className="size-4" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6E73]">
                Alerta da loja
              </p>
              <p className="text-[14px] font-semibold tracking-tight text-[#1D1D1F]">
                {appointments[0]
                  ? `${appointments[0].customerName} agendou · ${appointments[0].dateLabel}`
                  : "Quando chegar um pedido ou agenda, o aviso aparece aqui."}
              </p>
              <p className="mt-0.5 text-[12px] text-[#6E6E73]">
                Confirme no WhatsApp · sem comissão por pedido
              </p>
            </div>
          </div>
        </div>

        {/* Plano Recomendado — escada de preços / cartãozinho */}
        <section className="rounded-3xl border border-black/5 bg-[#F5F5F7] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-8">
          <p className="text-[12px] font-semibold tracking-tight text-[#6E6E73]">
            Playbook · margem própria
          </p>
          <h2 className="mt-2 text-[1.15rem] font-semibold tracking-tight text-zinc-900 sm:text-[1.25rem]">
            🎯 Plano Recomendado: Como Transformar Clientes do iFood/99Food em
            Clientes Fixos do Seu Site
          </h2>
          <ol className="mt-5 space-y-3.5 text-[14px] leading-relaxed text-zinc-600">
            <li className="flex gap-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[11px] font-semibold text-white">
                1
              </span>
              <span>
                Mantenha iFood e 99Food ligados como{" "}
                <strong className="font-medium text-zinc-900">
                  captura de clientes novos
                </strong>{" "}
                — não desligue os apps.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[11px] font-semibold text-white">
                2
              </span>
              <span>
                Coloque o{" "}
                <strong className="font-medium text-zinc-900">cartãozinho</strong>{" "}
                em toda sacola e o link do site na bio do Instagram/WhatsApp —
                o cliente pede direto no seu canal.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[11px] font-semibold text-white">
                3
              </span>
              <span>
                Nos meses 1–6, deixe a escada visível: cardápio a{" "}
                <strong className="font-medium text-zinc-900">−17%</strong> vs
                apps — você ainda fica com cerca de{" "}
                <strong className="font-medium text-zinc-900">+10% líquido</strong>{" "}
                (apps ~27% de comissão).
              </span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[11px] font-semibold text-white">
                4
              </span>
              <span>
                Depois de 6 meses, suba para{" "}
                <strong className="font-medium text-zinc-900">−10%</strong> ou{" "}
                <strong className="font-medium text-zinc-900">−5%</strong> eterno —
                margem líquida sobe para cerca de{" "}
                <strong className="font-medium text-zinc-900">
                  +17% a +22%
                </strong>
                .
              </span>
            </li>
          </ol>
          <p className="mt-5 rounded-xl bg-[#F5F5F7] px-4 py-3 text-[13px] leading-relaxed text-zinc-500">
            Dica: se a conversão cair, volte ao{" "}
            <strong className="font-medium text-zinc-800">−17%</strong>{" "}
            temporariamente. Aplique a escada em 1 clique no editor de Cardápio /
            Produtos.
          </p>
          <button
            type="button"
            onClick={() => openStudio("catalogo")}
            className={`mt-4 ${vt.btnGhost}`}
          >
            Abrir editor de preços
          </button>
        </section>

        {/* Agenda — appointments from storefront booking */}
        <section id="painel-agenda" className="scroll-mt-24 space-y-4">
          <div>
            <h2 className={vt.sectionTitle}>
              <span className="inline-flex items-center gap-2">
                <CalendarClock className="size-5" strokeWidth={1.75} aria-hidden />
                Agenda & agendamentos
              </span>
            </h2>
            <p className={`mt-1 ${vt.subtitle}`}>
              Solicitações enviadas pela loja (serviços com hora marcada). Confirme
              no WhatsApp do cliente — sem pré-pagamento obrigatório.
            </p>
          </div>
          {appointments.length === 0 ? (
            <div className={vt.card}>
              <p className="text-[14px] text-zinc-600">
                Nenhum agendamento recente. Quando um cliente confirmar horário na
                loja, o registro aparece aqui.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {appointments.slice(0, 12).map((appt) => {
                const lista = appt.services
                  .map((s) => (s.qty > 1 ? `${s.qty}× ${s.nome}` : s.nome))
                  .join(", ");
                return (
                  <li key={appt.id} className={vt.card}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-zinc-900">
                          {appt.customerName}
                        </p>
                        <p className="mt-0.5 text-[13px] text-zinc-500">
                          {appt.dateLabel} às {appt.timeSlot}
                          {" · "}
                          <span className="tabular-nums">
                            {appt.customerWhatsapp}
                          </span>
                        </p>
                        <p className="mt-2 text-[13px] text-zinc-700">{lista}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-700">
                          Aguardando
                        </p>
                        <p className="mt-1 text-[14px] font-semibold tabular-nums text-zinc-900">
                          {new Intl.NumberFormat("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          }).format(appt.total)}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Middle: 2×2 actions */}
        <section id="painel-acoes" className="scroll-mt-24 space-y-4">
          <div>
            <h2 className={vt.sectionTitle}>Ações rápidas</h2>
            <p className={`mt-1 ${vt.subtitle}`}>
              Edite catálogo, visual, pagamentos e local — alterações salvam ao vivo.
            </p>
          </div>
          <div className="grid grid-cols-1 items-stretch gap-4 min-[480px]:grid-cols-2">
            {ACTION_TILES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openStudio(item.tab)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openStudio(item.tab);
                    }
                  }}
                  className={`${vt.card} flex h-full min-h-[5.5rem] cursor-pointer items-center justify-between gap-4 text-left transition hover:border-zinc-300 active:scale-[0.99]`}
                >
                  <span className="rounded-2xl border border-black/5 bg-[#F5F5F7] p-3 text-[#1D1D1F]">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[15px] font-semibold text-zinc-900">
                      {item.title}
                      {item.ajuda ? <AjudaTooltip texto={item.ajuda} /> : null}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-zinc-500">
                      {item.desc}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>

          {isLoja && (
            <div className={vt.card}>
              <h3 className="flex items-center gap-2 text-[15px] font-semibold text-zinc-900">
                <WalletCards className="size-4" strokeWidth={1.5} aria-hidden />
                Receba Pedidos Online (Pix e Cartão Direto na Sua Conta)
                <AjudaTooltip texto={AJUDA.chavePixCarteira} />
              </h3>
              <p className={`mt-1 ${vt.subtitle}`}>
                Você fica com 100% do valor das suas vendas (0% de comissão da
                MyStore). Enquanto não conectar sua conta bancária, seus
                clientes continuam fazendo pedidos normalmente pelo WhatsApp.
              </p>
              <p
                className={`mt-4 rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                  content.stripe_connect_enabled
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                {content.stripe_connect_enabled
                  ? "✓ Conta Bancária Conectada — Recebimentos Ativos"
                  : "Status: Aguardando conexão bancária"}
              </p>
              <ConnectStripeButton
                siteId={site.id}
                email={content.lojista_email}
                businessName={
                  content.lojista_razao_social || site.nome_empresa
                }
                cpfCnpj={content.lojista_cpf_cnpj}
                alreadyLinked={Boolean(content.stripe_account_id)}
                enabled={Boolean(content.stripe_connect_enabled)}
                onLinked={(accountId, enabled) => {
                  setSite((prev) => {
                    if (!prev) return prev;
                    const nextContent = withContentDefaults(
                      {
                        ...prev.conteudo_json,
                        stripe_account_id: accountId,
                        stripe_connect_enabled: enabled,
                        asaas_wallet_id: "",
                      },
                      { cidade: prev.cidade, estilo: prev.estilo },
                    );
                    const next = { ...prev, conteudo_json: nextContent };
                    setSites((list) =>
                      list.map((s) => (s.id === next.id ? next : s)),
                    );
                    return next;
                  });
                }}
              />
              <button
                type="button"
                onClick={() => openStudio("textos")}
                className={`mt-2 ${vt.btnGhost}`}
              >
                Editar dados do lojista no studio
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openStudio("fotos")}
              className={vt.btnGhost}
            >
              <ImageIcon className="size-4" strokeWidth={1.5} aria-hidden />
              Fotos &amp; logo
            </button>
            <button
              type="button"
              onClick={() => openStudio("textos")}
              className={vt.btnGhost}
            >
              <Clock3 className="size-4" strokeWidth={1.5} aria-hidden />
              Horários
            </button>
          </div>
        </section>

        {isLoja ? (
          <div id="painel-entrega" className="scroll-mt-24">
          <UberDirectSettingsPanel
            siteId={site.id}
            content={content}
            storeName={site.nome_empresa}
            onSaved={(uber) => {
              setSite((prev) => {
                if (!prev) return prev;
                const nextContent = withContentDefaults(
                  {
                    ...prev.conteudo_json,
                    uber_direct_enabled: uber.uber_direct_enabled,
                    uber_direct_mode: uber.uber_direct_mode,
                    uber_pickup_address: uber.uber_pickup_address,
                    uber_pickup_phone: uber.uber_pickup_phone,
                    uber_pickup_name: uber.uber_pickup_name,
                    delivery_mode: uber.delivery_mode || "",
                    own_delivery_fee_type:
                      uber.own_delivery_fee_type || "fixed",
                    own_delivery_fixed_fee: uber.own_delivery_fixed_fee || 0,
                    own_delivery_estimated_minutes:
                      uber.own_delivery_estimated_minutes || 40,
                    uber_customer_id: "",
                    uber_client_id: "",
                    uber_client_secret: "",
                  },
                  { cidade: prev.cidade, estilo: prev.estilo },
                );
                const next = {
                  ...prev,
                  conteudo_json: nextContent,
                  uber_direct_enabled: uber.uber_direct_enabled,
                  uber_direct_mode: uber.uber_direct_mode,
                  uber_pickup_address: uber.uber_pickup_address,
                  uber_pickup_phone: uber.uber_pickup_phone,
                  uber_pickup_name: uber.uber_pickup_name,
                  delivery_mode: uber.delivery_mode || null,
                  own_delivery_fee_type: uber.own_delivery_fee_type || "fixed",
                  own_delivery_fixed_fee: uber.own_delivery_fixed_fee || 0,
                  own_delivery_estimated_minutes:
                    uber.own_delivery_estimated_minutes || 40,
                };
                setSites((list) =>
                  list.map((s) => (s.id === next.id ? next : s)),
                );
                return next;
              });
            }}
          />
          </div>
        ) : null}

        {/* Google da cidade — discreet, always-on notice */}
        <section className="rounded-3xl border border-black/5 bg-[#F5F5F7] px-5 py-4 sm:px-6">
          <p className="text-[12px] font-semibold tracking-tight text-[#6E6E73]">
            Sua loja no Google
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-600">
            Sua loja aparecendo nas buscas do Google da sua cidade (Grátis) —
            nome, cidade, telefone e cardápio já vão automaticamente.
          </p>
          {isActive && isOwnedComBrDomain(current.dominio) ? (
            <div className="mt-3 border-t border-zinc-200/80 pt-3">
              <p className="text-[12px] font-medium text-zinc-700">
                Ferramenta do Google · domínio .com.br
              </p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 text-[12px] leading-relaxed text-zinc-500">
                <li>
                  Abra a{" "}
                  <a
                    href="https://search.google.com/search-console"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2 hover:text-zinc-800"
                  >
                    ferramenta do Google
                  </a>{" "}
                  e adicione o site{" "}
                  <span className="font-mono text-zinc-700">
                    {current.dominio}
                  </span>
                  .
                </li>
                <li>Confirme a propriedade no Registro.br ou no site.</li>
                <li>
                  Envie o mapa do site{" "}
                  <span className="font-mono text-zinc-700">/sitemap.xml</span>{" "}
                  do domínio da plataforma.
                </li>
              </ol>
            </div>
          ) : null}
        </section>

        {/* Base: assinatura / domínio */}
        <section id="painel-assinatura" className={`${vt.card} scroll-mt-24`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className={`flex items-center gap-2 ${vt.sectionTitle}`}>
                Assinatura &amp; Domínio
                <AjudaTooltip texto={AJUDA.dominioComBr} />
              </h2>
              <p className="mt-3 flex items-center gap-2 text-sm text-[#6E6E73]">
                <CalendarClock className="size-4 text-[#6E6E73]" strokeWidth={1.75} aria-hidden />
                Próxima cobrança de R$ 70:{" "}
                <strong className="font-medium tabular-nums text-[#1D1D1F]">
                  {formatDateBR(content.assinatura_proxima_cobranca)}
                </strong>
              </p>
              <p className="mt-1 text-[13px] text-[#6E6E73]">
                Status:{" "}
                {content.assinatura_status || (isActive ? "ativa" : "pendente")} ·
                Domínio{" "}
                {content.dominio_status || (isActive ? "ativo" : "pendente")} · SSL{" "}
                <AjudaTooltip texto={AJUDA.sslSeguranca} />
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setPortalMsg(
                  "Portal de assinatura Stripe em breve. Por enquanto este botão é um stub.",
                )
              }
              className={vt.btnGhost}
            >
              Gerenciar / Cancelar
            </button>
          </div>
          {portalMsg && (
            <p className="mt-4 rounded-xl bg-[#F5F5F7] px-3 py-2 text-sm text-zinc-500">
              {portalMsg}
            </p>
          )}
          <div className={`mt-6 ${vt.tableWrap}`}>
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-[12px] font-medium text-zinc-500">
                  <th className="px-4 py-3 text-left">Item</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="text-zinc-900">
                <tr className="border-b border-zinc-100">
                  <td className="px-4 py-3.5 text-left">Plano mensal</td>
                  <td className="px-4 py-3.5 text-right tabular-nums">R$ 70,00</td>
                  <td className="px-4 py-3.5 text-left">{planLabel}</td>
                </tr>
                <tr className="border-b border-zinc-100">
                  <td className="px-4 py-3.5 text-left">Domínio .com.br</td>
                  <td className="px-4 py-3.5 text-right font-mono text-[13px]">
                    {publicLabel}
                  </td>
                  <td className="px-4 py-3.5 text-left">
                    {content.dominio_status || (isActive ? "ativo" : "pendente")}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3.5 text-left">SSL</td>
                  <td className="px-4 py-3.5 text-right">Incluso</td>
                  <td className="px-4 py-3.5 text-left">
                    {isActive ? "ativo" : "na prévia"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
      </div>

      <PersonalizarVisual
        site={site}
        content={content}
        initialTab={studioTab}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onChange={(partial) => {
          setSite((prev) => {
            if (!prev) return prev;
            const next = {
              ...prev,
              conteudo_json: withContentDefaults(
                { ...prev.conteudo_json, ...partial },
                { cidade: prev.cidade, estilo: prev.estilo },
              ),
            };
            setSites((list) =>
              list.map((s) => (s.id === next.id ? next : s)),
            );
            return next;
          });
        }}
        onSiteMetaChange={(patch) =>
          setSite((prev) => {
            if (!prev) return prev;
            const next = { ...prev, ...patch };
            setSites((list) =>
              list.map((s) => (s.id === next.id ? next : s)),
            );
            return next;
          })
        }
        onSaved={(next) => {
          setSite(next);
          setSites((list) => list.map((s) => (s.id === next.id ? next : s)));
          flashSaved();
        }}
      />
    </>
  );
}

"use client";

import {
  CalendarClock,
  Check,
  Clock3,
  Copy,
  ExternalLink,
  ImageIcon,
  Loader2,
  LogOut,
  MapPin,
  MessageCircle,
  Palette,
  ShoppingBag,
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
import { VitrineShellHeader, vt } from "@/components/saas/VitrineShell";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";

type MeResponse = {
  site?: SiteRecord | null;
  sites?: SiteRecord[];
  auth?: string;
  error?: string;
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
    desc: "Chave Pix e carteira",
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
  alreadyConnected,
  onConnected,
}: {
  siteId: string;
  email: string;
  businessName: string;
  cpfCnpj: string;
  alreadyConnected?: boolean;
  onConnected?: (accountId: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function connect() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/lojista/connect-stripe", {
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
        stripeAccountId?: string;
        url?: string | null;
        onboardingUrl?: string | null;
        simulated?: boolean;
        error?: string;
      };
      if (!res.ok || !data.stripeAccountId) {
        throw new Error(data.error || "Falha ao conectar Stripe");
      }
      onConnected?.(data.stripeAccountId);
      const url = data.url || data.onboardingUrl;
      if (url && !data.simulated) {
        window.location.href = url;
        return;
      }
      setMsg(
        data.simulated
          ? `Conta simulada: ${data.stripeAccountId}`
          : `Conta conectada: ${data.stripeAccountId}`,
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Erro no Stripe Connect");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 space-y-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => void connect()}
        className={vt.btnDark}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
        ) : null}
        Conectar Conta Bancária (Stripe Connect)
      </button>
      {alreadyConnected && !msg ? (
        <p className="text-[12px] text-emerald-700">
          Conta Stripe já vinculada — clique para reabrir o onboarding.
        </p>
      ) : null}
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
            "Não foi possível abrir o checkout Stripe. Tente de novo.",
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
        <div className="flex min-h-[50vh] items-center justify-center text-zinc-500">
          <Loader2 className="size-6 animate-spin text-zinc-400" strokeWidth={1.5} />
        </div>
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
              Crie seu primeiro site institucional ou loja na Vitrine — com você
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
  const planLabel = isActive ? "Ativo · R$ 50/mês" : "Prévia pendente";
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

      <main className={vt.main}>
        {/* Top: title + hero */}
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className={vt.label}>
                {authMode === "demo" ? "Demo" : "Painel"} · Vitrine
              </p>
              <h1 className={`mt-1 ${vt.title}`}>{site.nome_empresa}</h1>
              <p className={`mt-1 ${vt.subtitle}`}>
                Modo {isLoja ? "Loja Completa" : "Site Vitrine"}
                <AjudaTooltip texto={AJUDA.siteVitrineVsLoja} className="ml-1" />
              </p>
            </div>
            {sites.length > 1 && (
              <div className="flex flex-wrap gap-2">
                {sites.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSite(s)}
                    className={`h-9 rounded-full px-3 text-xs font-semibold transition ${
                      s.id === site.id
                        ? "bg-[#18181B] text-white"
                        : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                    }`}
                  >
                    {s.nome_empresa}
                  </button>
                ))}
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
        </div>

        {/* Middle: 2×2 actions */}
        <section className="space-y-4">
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
                  className={`${vt.card} flex h-full min-h-[5.5rem] cursor-pointer items-center justify-between gap-4 p-5 text-left transition hover:border-zinc-300 active:scale-[0.99] sm:p-6`}
                >
                  <span className="rounded-2xl border border-zinc-200/80 bg-[#F5F5F7] p-3 text-zinc-700">
                    <Icon className="size-5" strokeWidth={1.5} aria-hidden />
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
                Conta bancária (Stripe Connect)
                <AjudaTooltip texto={AJUDA.chavePixCarteira} />
              </h3>
              <p className={`mt-1 ${vt.subtitle}`}>
                Destination Charges: produtos vão para sua conta Stripe; o frete
                99 fica retido na plataforma.
              </p>
              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className={vt.label}>Documento</dt>
                  <dd className="mt-1 font-mono tabular-nums text-zinc-900">
                    {content.lojista_cpf_cnpj || "—"}
                  </dd>
                </div>
                <div>
                  <dt className={vt.label}>E-mail</dt>
                  <dd className="mt-1 text-zinc-900">
                    {content.lojista_email || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className={vt.label}>Razão social</dt>
                  <dd className="mt-1 text-zinc-900">
                    {content.lojista_razao_social || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className={vt.label}>stripe_account_id</dt>
                  <dd className="mt-1 break-all font-mono text-sm text-zinc-900">
                    {content.stripe_account_id || "ainda não conectado"}
                  </dd>
                </div>
                <div>
                  <dt className={vt.label}>Comissão da plataforma</dt>
                  <dd className="mt-1 font-medium tabular-nums text-zinc-900">0%</dd>
                </div>
                <div>
                  <dt className={vt.label}>Retenção (frete 99)</dt>
                  <dd className="mt-1 tabular-nums text-zinc-900">
                    application_fee_amount
                  </dd>
                </div>
              </dl>
              <p className="mt-4 rounded-2xl bg-[#F5F5F7] px-4 py-3 text-[13px] leading-relaxed text-zinc-500">
                Você recebe os{" "}
                <strong className="font-medium text-zinc-800">produtos</strong>.
                A plataforma retém o{" "}
                <strong className="font-medium text-zinc-800">frete 99</strong>.{" "}
                <span className="inline-flex items-center gap-1">
                  99Entrega
                  <AjudaTooltip texto={AJUDA.entrega99} />
                </span>
              </p>
              <ConnectStripeButton
                siteId={site.id}
                email={content.lojista_email}
                businessName={
                  content.lojista_razao_social || site.nome_empresa
                }
                cpfCnpj={content.lojista_cpf_cnpj}
                alreadyConnected={Boolean(content.stripe_account_id)}
                onConnected={(accountId) => {
                  setSite((prev) => {
                    if (!prev) return prev;
                    const nextContent = withContentDefaults(
                      {
                        ...prev.conteudo_json,
                        stripe_account_id: accountId,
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
                Editar dados no studio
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

        {/* Base: assinatura / domínio */}
        <section className={vt.card}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className={`flex items-center gap-2 ${vt.sectionTitle}`}>
                Assinatura &amp; Domínio
                <AjudaTooltip texto={AJUDA.dominioComBr} />
              </h2>
              <p className="mt-3 flex items-center gap-2 text-sm text-zinc-600">
                <CalendarClock className="size-4 text-zinc-400" strokeWidth={1.5} aria-hidden />
                Próxima cobrança de R$ 50:{" "}
                <strong className="font-medium tabular-nums text-zinc-900">
                  {formatDateBR(content.assinatura_proxima_cobranca)}
                </strong>
              </p>
              <p className="mt-1 text-[13px] text-zinc-500">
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
                  <td className="px-4 py-3.5 text-right tabular-nums">R$ 50,00</td>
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

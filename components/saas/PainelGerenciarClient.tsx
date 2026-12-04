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
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

type MeResponse = {
  site?: SiteRecord | null;
  sites?: SiteRecord[];
  auth?: string;
  error?: string;
};

type Shortcut = {
  id: string;
  title: string;
  desc: string;
  tab: EditStudioTab;
  icon: typeof ShoppingBag;
  ajuda?: string;
};

const EDIT_SHORTCUTS: Shortcut[] = [
  {
    id: "cardapio",
    title: "Cardápio / Produtos",
    desc: "Itens, preços e categorias",
    tab: "catalogo",
    icon: ShoppingBag,
  },
  {
    id: "fotos",
    title: "Fotos",
    desc: "Galeria do site",
    tab: "fotos",
    icon: ImageIcon,
  },
  {
    id: "logo",
    title: "Logo",
    desc: "Marca visual",
    tab: "fotos",
    icon: ImageIcon,
  },
  {
    id: "cores",
    title: "Cores",
    desc: "Paleta de conversão",
    tab: "visual",
    icon: Palette,
    ajuda: AJUDA.paletaConversao,
  },
  {
    id: "pix",
    title: "Chave Pix",
    desc: "Recebimento da loja",
    tab: "textos",
    icon: WalletCards,
    ajuda: AJUDA.chavePixCarteira,
  },
  {
    id: "endereco",
    title: "Endereço",
    desc: "Localização no site",
    tab: "textos",
    icon: MapPin,
  },
  {
    id: "horarios",
    title: "Horários",
    desc: "Funcionamento",
    tab: "textos",
    icon: Clock3,
  },
];

function formatDateBR(iso: string | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

const glass =
  "rounded-3xl border border-white/10 bg-white/[0.035] shadow-[0_0_0_1px_rgba(255,255,255,0.04)_inset] backdrop-blur-xl";
const glassHover =
  "transition duration-300 hover:border-blue-400/25 hover:bg-white/[0.055] hover:shadow-[0_0_40px_-18px_rgba(37,99,235,0.55)]";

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

  const isLoja = content?.modoPrincipal === "loja";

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

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-300">
        <Loader2 className="size-6 animate-spin text-blue-400" />
      </div>
    );
  }

  if (emptySites) {
    return (
      <div className="mx-auto max-w-md space-y-5">
        <div className={`${glass} p-6 text-center sm:p-8`}>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-300/90">
            Seu painel está pronto
          </p>
          <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
            Nenhum site vinculado a esta conta ainda
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Crie seu primeiro site institucional ou loja na Vitrine — com você
            logado, o projeto já entra automaticamente no painel.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-blue-500 px-4 py-3.5 text-sm font-bold text-white transition hover:bg-blue-400"
          >
            Criar Meu Primeiro Site ou Loja Agora
          </Link>
          <Link
            href="/"
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
          >
            Voltar para a Página Inicial
          </Link>
        </div>
      </div>
    );
  }

  if (error || !site || !content) {
    return (
      <div className={`${glass} mx-auto max-w-md p-6 text-center`}>
        <p className="text-sm text-red-200">{error || "Não autenticado."}</p>
        <div className="mt-4 flex flex-col gap-2">
          <Link
            href="/painel"
            className="text-sm font-semibold text-blue-300 underline"
          >
            Ir para o login
          </Link>
          <Link href="/" className="text-sm text-slate-400 hover:text-slate-200">
            ← Voltar para o Início
          </Link>
        </div>
      </div>
    );
  }

  const current = site;
  const isActive = current.status_pagamento === "ativo";
  const planLabel = isActive ? "Ativo • R$ 50/mês" : "Prévia Pendente";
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
          className="fixed left-1/2 top-4 z-[100] w-[min(92vw,24rem)] -translate-x-1/2 rounded-2xl border border-emerald-400/40 bg-emerald-500/95 px-4 py-3 text-center text-sm font-semibold text-white shadow-lg"
        >
          ✅ Alterações salvas no ar!
        </div>
      )}

      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            Vitrine · {authMode === "demo" ? "Demo" : "Painel"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {site.nome_empresa}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/10"
        >
          <LogOut className="size-4" aria-hidden />
          Sair
        </button>
      </header>

      {sites.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2">
          {sites.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSite(s)}
              className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold transition ${
                s.id === site.id
                  ? "bg-blue-500 text-white shadow-[0_0_24px_-8px_rgba(37,99,235,0.9)]"
                  : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {s.nome_empresa}
            </button>
          ))}
        </div>
      )}

      {!isActive && (
        <section className="mb-5 overflow-hidden rounded-3xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/20 via-blue-500/10 to-transparent p-5 sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-200">
            Domínio oficial
          </p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-white">
            Sua prévia está pronta — ative o domínio .com.br
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-200/90">
            Com a ativação você libera o endereço oficial, SSL e o plano
            mensal com 30 dias de trial.
          </p>
          <button
            type="button"
            disabled={stripeLoading}
            onClick={() => void startStripeCheckout()}
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3.5 text-sm font-bold text-white shadow-[0_0_32px_-10px_rgba(16,185,129,0.9)] transition hover:bg-emerald-400 disabled:opacity-60 sm:w-auto"
          >
            {stripeLoading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : null}
            Ativar Meu Domínio Oficial Agora
          </button>
          {stripeError && (
            <p className="mt-3 rounded-xl border border-red-300/30 bg-red-500/15 px-3 py-2 text-sm text-red-100">
              {stripeError}
            </p>
          )}
        </section>
      )}

      <section className={`${glass} relative mb-5 p-5 sm:p-6`}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-200/90">
          Divulgue sua Loja Agora
        </p>
        <h2 className="mt-2 text-lg font-semibold text-white">
          Compartilhe o link e receba pedidos
        </h2>
        <p className="mt-1 break-all font-mono text-sm text-slate-300">
          {publicLabel}
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void copyLink(siteUrl)}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:border-white/25 hover:bg-white/10"
          >
            {copied ? (
              <Check className="size-4 text-emerald-300" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            {copied ? "Link copiado" : "Copiar Link da Minha Loja"}
          </button>
          <button
            type="button"
            onClick={shareWhatsApp}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#128C7E] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0f7a6e]"
          >
            <MessageCircle className="size-4" aria-hidden />
            Mandar Link no WhatsApp
          </button>
        </div>
      </section>

      {/* Live status header */}
      <section className={`${glass} relative p-5 sm:p-6`}>
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-blue-500/20 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 left-10 size-48 rounded-full bg-emerald-400/15 blur-3xl"
        />

        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-200">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
            </span>
            ● ONLINE E SEGURO
            <AjudaTooltip texto={AJUDA.sslSeguranca} />
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
              isActive
                ? "border-emerald-300/35 bg-emerald-400/10 text-emerald-100"
                : "border-amber-300/35 bg-amber-400/10 text-amber-100"
            }`}
          >
            {planLabel}
          </span>
        </div>

        <div className="relative mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-400">
              Modo {isLoja ? "Loja Completa" : "Site Vitrine"}{" "}
              <AjudaTooltip texto={AJUDA.siteVitrineVsLoja} className="ml-1" />
            </p>
            <p className="mt-1 font-mono text-lg text-white sm:text-xl">
              {publicLabel}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                Domínio .com.br
                <AjudaTooltip texto={AJUDA.dominioComBr} />
              </span>
              <span>·</span>
              <span>
                {content.dominio_status || (isActive ? "ativo" : "pendente")}
              </span>
            </p>
          </div>
          <a
            href={siteUrl}
            target={isActive ? "_blank" : undefined}
            rel={isActive ? "noreferrer" : undefined}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-blue-500 px-4 py-2.5 text-sm font-bold text-white shadow-[0_0_28px_-10px_rgba(37,99,235,0.95)] transition hover:bg-blue-400"
          >
            <ExternalLink className="size-4" aria-hidden />
            Abrir
          </a>
        </div>
      </section>

      {/* Quick actions — mobile-first touch targets */}
      <section className="mt-8">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-white">Editar minha loja</h2>
            <p className="mt-1 text-sm text-slate-400">
              Toque para editar — salva ao vivo no ar.
            </p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          {EDIT_SHORTCUTS.map((item, i) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openStudio(item.tab)}
                className={`${glass} ${glassHover} flex min-h-[4.5rem] items-center gap-3 p-4 text-left active:scale-[0.99]`}
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <span className="rounded-2xl border border-blue-400/20 bg-blue-500/10 p-3 text-blue-200">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    {item.title}
                    {item.ajuda ? <AjudaTooltip texto={item.ajuda} /> : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-400">
                    {item.desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {isLoja && (
        <section className={`${glass} mt-8 p-5 sm:p-6`}>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            Carteira de recebimento
            <AjudaTooltip texto={AJUDA.chavePixCarteira} />
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            CPF/CNPJ, razão social e e-mail geram o{" "}
            <code className="text-blue-200">asaas_wallet_id</code>.
          </p>
          <dl className="mt-4 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Documento
              </dt>
              <dd className="font-mono text-white">
                {content.lojista_cpf_cnpj || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                E-mail
              </dt>
              <dd className="text-white">{content.lojista_email || "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Razão social
              </dt>
              <dd className="text-white">
                {content.lojista_razao_social || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                asaas_wallet_id
              </dt>
              <dd className="break-all font-mono text-emerald-300">
                {content.asaas_wallet_id || "ainda não criado"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Comissão da plataforma
              </dt>
              <dd className="font-semibold text-emerald-300">0%</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Taxa Pix (banco)
              </dt>
              <dd className="text-white">R$ 1,99 por pedido</dd>
            </div>
            <div className="sm:col-span-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs leading-relaxed text-slate-300">
              Você recebe{" "}
              <strong className="text-white">produtos − R$ 1,99</strong>. A
              master retém o{" "}
              <strong className="text-white">frete 99 + R$ 1,99</strong> (taxa
              Pix padrão).{" "}
              <span className="inline-flex items-center gap-1">
                99Entrega
                <AjudaTooltip texto={AJUDA.entrega99} />
              </span>
            </div>
          </dl>
          <button
            type="button"
            onClick={() => openStudio("textos")}
            className="mt-4 min-h-11 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
          >
            Editar / criar carteira no studio
          </button>
        </section>
      )}

      {/* Assinatura & Domínio */}
      <section className={`${glass} mt-8 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
              Assinatura & Domínio
              <AjudaTooltip texto={AJUDA.dominioComBr} />
            </h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
              <CalendarClock className="size-4 text-blue-300" aria-hidden />
              Próxima cobrança de R$ 50:{" "}
              <strong className="text-white">
                {formatDateBR(content.assinatura_proxima_cobranca)}
              </strong>
            </p>
            <p className="mt-1 text-xs text-slate-400">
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
                "Portal Stripe/Asaas em breve. Por enquanto este botão é um stub.",
              )
            }
            className="min-h-11 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
          >
            Gerenciar / Cancelar
          </button>
        </div>
        {portalMsg && (
          <p className="mt-3 rounded-xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">
            {portalMsg}
          </p>
        )}
      </section>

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

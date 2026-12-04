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
  section: "catalogo" | "identidade" | "pagamentos";
};

const EDIT_SHORTCUTS: Shortcut[] = [
  {
    id: "cardapio",
    title: "Cardápio / Produtos",
    desc: "Itens, preços e categorias",
    tab: "catalogo",
    icon: ShoppingBag,
    section: "catalogo",
  },
  {
    id: "fotos",
    title: "Fotos",
    desc: "Galeria do site",
    tab: "fotos",
    icon: ImageIcon,
    section: "identidade",
  },
  {
    id: "logo",
    title: "Logo",
    desc: "Marca visual",
    tab: "fotos",
    icon: ImageIcon,
    section: "identidade",
  },
  {
    id: "cores",
    title: "Cores",
    desc: "Paleta de conversão",
    tab: "visual",
    icon: Palette,
    ajuda: AJUDA.paletaConversao,
    section: "identidade",
  },
  {
    id: "pix",
    title: "Chave Pix",
    desc: "Recebimento da loja",
    tab: "textos",
    icon: WalletCards,
    ajuda: AJUDA.chavePixCarteira,
    section: "pagamentos",
  },
  {
    id: "endereco",
    title: "Endereço",
    desc: "Localização no site",
    tab: "textos",
    icon: MapPin,
    section: "pagamentos",
  },
  {
    id: "horarios",
    title: "Horários",
    desc: "Funcionamento",
    tab: "textos",
    icon: Clock3,
    section: "pagamentos",
  },
];

function formatDateBR(iso: string | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

const card = "rounded-xl border border-zinc-800/80 bg-[#0F1015]";
const sectionLabel =
  "text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500";
const emerald = "text-[#10B981]";
const gold = "text-[#D4AF37]";

function ShortcutGrid({
  items,
  onOpen,
}: {
  items: Shortcut[];
  onOpen: (tab: EditStudioTab) => void;
}) {
  return (
    <div className="mt-4 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onOpen(item.tab)}
            className={`${card} flex min-h-[4.5rem] items-center gap-3 p-4 text-left transition hover:border-zinc-700 active:scale-[0.99]`}
          >
            <span className="rounded-lg border border-zinc-800 bg-black/40 p-3 text-zinc-300">
              <Icon className="size-5" strokeWidth={1.5} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-sm font-medium text-zinc-100">
                {item.title}
                {item.ajuda ? <AjudaTooltip texto={item.ajuda} /> : null}
              </span>
              <span className="mt-0.5 block text-xs text-zinc-500">{item.desc}</span>
            </span>
          </button>
        );
      })}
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
      <div className="flex min-h-[50vh] items-center justify-center text-zinc-500">
        <Loader2 className="size-6 animate-spin text-zinc-400" strokeWidth={1.5} />
      </div>
    );
  }

  if (emptySites) {
    return (
      <div className="mx-auto max-w-md space-y-5">
        <div className={`${card} p-6 text-center sm:p-8`}>
          <p className={sectionLabel}>Painel operacional</p>
          <h2 className="mt-3 text-xl font-semibold tracking-tight text-zinc-50">
            Nenhum site vinculado a esta conta
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-500">
            Crie seu primeiro site institucional ou loja na Vitrine — com você
            logado, o projeto entra automaticamente no painel.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-900 transition hover:bg-white"
          >
            Criar primeiro site ou loja
          </Link>
          <Link
            href="/"
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-zinc-800 bg-transparent px-4 py-3 text-sm font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-200"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  if (error || !site || !content) {
    return (
      <div className={`${card} mx-auto max-w-md p-6 text-center`}>
        <p className="text-sm text-red-300">{error || "Não autenticado."}</p>
        <div className="mt-4 flex flex-col gap-2">
          <Link
            href="/painel"
            className="text-sm font-medium text-zinc-200 underline underline-offset-2"
          >
            Ir para o login
          </Link>
          <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-300">
            Voltar ao início
          </Link>
        </div>
      </div>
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

  const catalogoItems = EDIT_SHORTCUTS.filter((s) => s.section === "catalogo");
  const identidadeItems = EDIT_SHORTCUTS.filter((s) => s.section === "identidade");
  const pagamentoItems = EDIT_SHORTCUTS.filter((s) => s.section === "pagamentos");

  return (
    <>
      {saveFlash && (
        <div
          role="status"
          className="fixed left-1/2 top-4 z-[100] w-[min(92vw,24rem)] -translate-x-1/2 rounded-xl border border-[#10B981]/40 bg-[#0F1015] px-4 py-3 text-center text-sm font-medium text-[#10B981] shadow-lg"
        >
          Alterações salvas no ar
        </div>
      )}

      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={sectionLabel}>
            Vitrine · {authMode === "demo" ? "Demo" : "Painel"}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            {site.nome_empresa}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-zinc-800/80 bg-[#0F1015] px-3 py-2 text-sm font-medium text-zinc-300 transition hover:border-zinc-700"
        >
          <LogOut className="size-4" strokeWidth={1.5} aria-hidden />
          Sair
        </button>
      </header>

      {sites.length > 1 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {sites.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSite(s)}
              className={`min-h-9 rounded-lg px-3 py-2 text-xs font-medium transition ${
                s.id === site.id
                  ? "border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]"
                  : "border border-zinc-800/80 bg-[#0F1015] text-zinc-400 hover:border-zinc-700"
              }`}
            >
              {s.nome_empresa}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-10">
        {/* Visão Geral */}
        <section className="space-y-4">
          <div>
            <p className={sectionLabel}>Seção</p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
              Visão Geral
            </h2>
          </div>

          {!isActive && (
            <div className={`${card} border-[#D4AF37]/25 p-5 sm:p-6`}>
              <p className={`text-xs font-medium uppercase tracking-[0.16em] ${gold}`}>
                Domínio oficial
              </p>
              <h3 className="mt-2 text-lg font-semibold tracking-tight text-zinc-50">
                Prévia pronta — ative o domínio .com.br
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-500">
                A ativação libera o endereço oficial, SSL e o plano mensal com 30
                dias de trial.
              </p>
              <button
                type="button"
                disabled={stripeLoading}
                onClick={() => void startStripeCheckout()}
                className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-[#04140e] transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
              >
                {stripeLoading ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                ) : null}
                Ativar domínio oficial
              </button>
              {stripeError && (
                <p className="mt-3 rounded-lg border border-red-900/50 bg-red-950/40 px-3 py-2 text-sm text-red-200">
                  {stripeError}
                </p>
              )}
            </div>
          )}

          <div className={`${card} p-5 sm:p-6`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className={`inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] ${emerald}`}>
                <span className="size-1.5 rounded-full bg-[#10B981]" aria-hidden />
                Online e seguro
                <AjudaTooltip texto={AJUDA.sslSeguranca} />
              </div>
              <span
                className={`text-[11px] font-medium uppercase tracking-wide ${
                  isActive ? emerald : "text-zinc-500"
                }`}
              >
                {planLabel}
              </span>
            </div>

            <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm text-zinc-500">
                  Modo {isLoja ? "Loja Completa" : "Site Vitrine"}{" "}
                  <AjudaTooltip texto={AJUDA.siteVitrineVsLoja} className="ml-1" />
                </p>
                <p className="mt-1 font-mono text-lg text-zinc-100 sm:text-xl">
                  {publicLabel}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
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
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:border-zinc-600"
              >
                <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden />
                Abrir
              </a>
            </div>
          </div>

          <div className={`${card} p-5 sm:p-6`}>
            <p className={sectionLabel}>Divulgação</p>
            <h3 className="mt-2 text-base font-medium text-zinc-100">
              Compartilhe o link e receba pedidos
            </h3>
            <p className="mt-1 break-all font-mono text-sm text-zinc-500">
              {publicLabel}
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void copyLink(siteUrl)}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100"
              >
                {copied ? (
                  <Check className="size-4 text-[#10B981]" strokeWidth={1.5} aria-hidden />
                ) : (
                  <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                )}
                {copied ? "Link copiado" : "Copiar link"}
              </button>
              <button
                type="button"
                onClick={shareWhatsApp}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-4 text-sm font-semibold text-[#10B981]"
              >
                <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                WhatsApp
              </button>
            </div>
          </div>
        </section>

        {/* Catálogo & Operação */}
        <section>
          <p className={sectionLabel}>Seção</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
            Catálogo &amp; Operação
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Produtos e cardápio — alterações salvam ao vivo.
          </p>
          <ShortcutGrid items={catalogoItems} onOpen={openStudio} />
        </section>

        {/* Identidade Visual */}
        <section>
          <p className={sectionLabel}>Seção</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
            Identidade Visual
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Logo, fotos e paleta de conversão.
          </p>
          <ShortcutGrid items={identidadeItems} onOpen={openStudio} />
        </section>

        {/* Pagamentos & Logística */}
        <section>
          <p className={sectionLabel}>Seção</p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-zinc-100">
            Pagamentos &amp; Logística
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Pix, endereço e horários de atendimento.
          </p>
          <ShortcutGrid items={pagamentoItems} onOpen={openStudio} />

          {isLoja && (
            <div className={`${card} mt-4 p-5 sm:p-6`}>
              <h3 className="flex items-center gap-2 text-base font-medium text-zinc-100">
                Carteira de recebimento
                <AjudaTooltip texto={AJUDA.chavePixCarteira} />
              </h3>
              <p className="mt-1 text-sm text-zinc-500">
                CPF/CNPJ, razão social e e-mail geram o{" "}
                <code className="text-zinc-300">asaas_wallet_id</code>.
              </p>
              <dl className="mt-4 grid gap-3 text-sm text-zinc-400 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-zinc-600">
                    Documento
                  </dt>
                  <dd className="mt-0.5 font-mono text-zinc-100">
                    {content.lojista_cpf_cnpj || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-zinc-600">
                    E-mail
                  </dt>
                  <dd className="mt-0.5 text-zinc-100">
                    {content.lojista_email || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[11px] uppercase tracking-wide text-zinc-600">
                    Razão social
                  </dt>
                  <dd className="mt-0.5 text-zinc-100">
                    {content.lojista_razao_social || "—"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[11px] uppercase tracking-wide text-zinc-600">
                    asaas_wallet_id
                  </dt>
                  <dd className={`mt-0.5 break-all font-mono ${emerald}`}>
                    {content.asaas_wallet_id || "ainda não criado"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-zinc-600">
                    Comissão da plataforma
                  </dt>
                  <dd className={`mt-0.5 font-medium ${emerald}`}>0%</dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-zinc-600">
                    Taxa Pix (banco)
                  </dt>
                  <dd className="mt-0.5 tabular-nums text-zinc-100">
                    R$ 1,99 por pedido
                  </dd>
                </div>
                <div className="sm:col-span-2 rounded-lg border border-zinc-800 bg-black/30 px-3 py-2 text-xs leading-relaxed text-zinc-500">
                  Você recebe{" "}
                  <strong className="font-medium text-zinc-200">
                    produtos − R$ 1,99
                  </strong>
                  . A master retém o{" "}
                  <strong className="font-medium text-zinc-200">
                    frete 99 + R$ 1,99
                  </strong>{" "}
                  (taxa Pix padrão).{" "}
                  <span className="inline-flex items-center gap-1">
                    99Entrega
                    <AjudaTooltip texto={AJUDA.entrega99} />
                  </span>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => openStudio("textos")}
                className="mt-4 min-h-10 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:border-zinc-600"
              >
                Editar carteira no studio
              </button>
            </div>
          )}
        </section>

        {/* Assinatura & Domínio */}
        <section className={`${card} p-5 sm:p-6`}>
          <p className={sectionLabel}>Seção</p>
          <div className="mt-1 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-zinc-100">
                Assinatura &amp; Domínio
                <AjudaTooltip texto={AJUDA.dominioComBr} />
              </h2>
              <p className="mt-3 flex items-center gap-2 text-sm text-zinc-400">
                <CalendarClock className="size-4 text-zinc-500" strokeWidth={1.5} aria-hidden />
                Próxima cobrança de R$ 50:{" "}
                <strong className="font-medium tabular-nums text-zinc-100">
                  {formatDateBR(content.assinatura_proxima_cobranca)}
                </strong>
              </p>
              <p className="mt-1 text-xs text-zinc-500">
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
              className="min-h-10 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:border-zinc-600"
            >
              Gerenciar / Cancelar
            </button>
          </div>
          {portalMsg && (
            <p className="mt-3 rounded-lg border border-zinc-700 bg-zinc-900/60 px-3 py-2 text-sm text-zinc-400">
              {portalMsg}
            </p>
          )}
        </section>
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

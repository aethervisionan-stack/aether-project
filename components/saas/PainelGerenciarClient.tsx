"use client";

import {
  CalendarClock,
  ExternalLink,
  HelpCircle,
  ImageIcon,
  Loader2,
  LogOut,
  MessageSquareQuote,
  Palette,
  ShoppingBag,
  Sparkles,
  TextCursorInput,
  Truck,
  WalletCards,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  PersonalizarVisual,
  type EditStudioTab,
} from "@/components/saas/PersonalizarVisual";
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
};

const LOJA_SHORTCUTS: Shortcut[] = [
  {
    id: "cats",
    title: "Categorias",
    desc: "Organize o cardápio",
    tab: "catalogo",
    icon: ShoppingBag,
  },
  {
    id: "produtos",
    title: "Produtos",
    desc: "Itens e descrições",
    tab: "catalogo",
    icon: Sparkles,
  },
  {
    id: "precos",
    title: "Preços",
    desc: "Valores em R$",
    tab: "catalogo",
    icon: WalletCards,
  },
  {
    id: "pix",
    title: "Pix",
    desc: "Chave de recebimento",
    tab: "textos",
    icon: WalletCards,
  },
  {
    id: "entregas",
    title: "Entregas",
    desc: "99 / Lalamove / Própria",
    tab: "textos",
    icon: Truck,
  },
  {
    id: "cores",
    title: "Cores",
    desc: "Paleta e identidade",
    tab: "visual",
    icon: Palette,
  },
];

const SITE_SHORTCUTS: Shortcut[] = [
  {
    id: "textos",
    title: "Textos",
    desc: "Headline e sobre nós",
    tab: "textos",
    icon: TextCursorInput,
  },
  {
    id: "servicos",
    title: "Serviços",
    desc: "Ofertas principais",
    tab: "textos",
    icon: Wrench,
  },
  {
    id: "galeria",
    title: "Galeria",
    desc: "Fotos e logo",
    tab: "fotos",
    icon: ImageIcon,
  },
  {
    id: "depoimentos",
    title: "Depoimentos",
    desc: "Prova social",
    tab: "textos",
    icon: MessageSquareQuote,
  },
  {
    id: "faq",
    title: "FAQ",
    desc: "Perguntas frequentes",
    tab: "textos",
    icon: HelpCircle,
  },
  {
    id: "cores",
    title: "Cores",
    desc: "Visual da marca",
    tab: "visual",
    icon: Palette,
  },
];

function formatDateBR(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function PainelGerenciarClient() {
  const router = useRouter();
  const search = useSearchParams();
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [site, setSite] = useState<SiteRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<EditStudioTab>("visual");
  const [portalMsg, setPortalMsg] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<string>("");
  const [emptySites, setEmptySites] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setEmptySites(false);
    try {
      const claim = search.get("claim");
      if (claim) {
        await fetch("/api/painel/claim-site", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ siteId: claim }),
        });
      }

      const res = await fetch("/api/painel/me", { cache: "no-store" });
      const data = (await res.json()) as MeResponse;
      if (!res.ok) {
        throw new Error(data.error || "Sessão expirada.");
      }
      const list = data.sites?.length
        ? data.sites
        : data.site
          ? [data.site]
          : [];
      setAuthMode(data.auth || "");
      if (!list.length) {
        setEmptySites(true);
        setSites([]);
        setSite(null);
        return;
      }
      setSites(list);
      const preferred =
        (claim && list.find((s) => s.id === claim)) || list[0];
      setSite(preferred);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar.");
      setSite(null);
      setSites([]);
      setEmptySites(false);
    } finally {
      setLoading(false);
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
  const shortcuts = isLoja ? LOJA_SHORTCUTS : SITE_SHORTCUTS;

  function openStudio(tab: EditStudioTab) {
    setStudioTab(tab);
    setDrawerOpen(true);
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

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-slate-300">
        <Loader2 className="size-6 animate-spin text-emerald-300" />
      </div>
    );
  }

  if (emptySites) {
    return (
      <div className="mx-auto max-w-md space-y-5">
        <div className="rounded-3xl border border-white/10 bg-[#0c2744]/80 p-6 text-center sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300/90">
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
            className="mt-6 inline-flex w-full items-center justify-center rounded-2xl bg-emerald-400 px-4 py-3.5 text-sm font-bold text-[#062018] transition hover:bg-emerald-300"
          >
            Criar Meu Primeiro Site ou Loja Agora
          </Link>
          <Link
            href="/"
            className="mt-3 inline-flex w-full items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
          >
            Voltar para a Página Inicial
          </Link>
        </div>
      </div>
    );
  }

  if (error || !site || !content) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-[#0c2744]/80 p-6 text-center">
        <p className="text-sm text-red-200">{error || "Não autenticado."}</p>
        <div className="mt-4 flex flex-col gap-2">
          <Link
            href="/painel"
            className="text-sm font-semibold text-emerald-300 underline"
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

  const isActive = site.status_pagamento === "ativo";
  const planLabel = isActive ? "Ativo • R$ 50/mês" : "Prévia Pendente";
  const siteUrl = isActive
    ? `https://${site.dominio}`
    : `/preview/${site.id}`;

  return (
    <>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300/90">
            Vitrine · {authMode === "demo" ? "Demo" : "Meu Painel"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {site.nome_empresa}
          </h1>
          <p className="mt-1 font-mono text-sm text-emerald-200/90">
            {site.dominio}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10"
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
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                s.id === site.id
                  ? "bg-emerald-400 text-[#062018]"
                  : "border border-white/10 bg-white/5 text-slate-300"
              }`}
            >
              {s.nome_empresa}
            </button>
          ))}
        </div>
      )}

      <section className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-[#0d3a36]/80 to-[#0c2744]/90 p-5 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-300">Empresa</p>
            <p className="text-xl font-semibold text-white">{site.nome_empresa}</p>
            <p className="mt-1 font-mono text-sm text-emerald-200">
              {site.dominio}
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wide ${
              isActive
                ? "border-emerald-300/40 bg-emerald-400/15 text-emerald-100"
                : "border-amber-300/40 bg-amber-400/15 text-amber-100"
            }`}
          >
            {planLabel}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a
            href={siteUrl}
            target={isActive ? "_blank" : undefined}
            rel={isActive ? "noreferrer" : undefined}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-[#062018] hover:bg-emerald-300"
          >
            <ExternalLink className="size-4" aria-hidden />
            Ver Site no Ar
          </a>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200">
            Domínio: {content.dominio_status || (isActive ? "ativo" : "pendente")}
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200">
            Modo {isLoja ? "Loja" : "Site"}
          </span>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-white">
          {isLoja ? "Atalhos da Loja" : "Atalhos do Site"}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Alterações salvam no Supabase e atualizam o site ao vivo.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openStudio(item.tab)}
                className="flex items-start gap-3 rounded-3xl border border-white/10 bg-[#0c2744]/75 p-4 text-left transition hover:border-emerald-300/30 hover:bg-[#0e2f52]"
              >
                <span className="rounded-2xl bg-emerald-400/15 p-2 text-emerald-200">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-white">
                    {item.title}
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
        <section className="mt-8 rounded-3xl border border-white/10 bg-[#0c2744]/75 p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">
            Carteira split (Asaas)
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            CPF/CNPJ, razão social e e-mail geram o{" "}
            <code className="text-emerald-200">asaas_wallet_id</code> no
            conteúdo da loja.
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
              <dd className="break-all font-mono text-emerald-200">
                {content.asaas_wallet_id || "ainda não criado"}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Comissão da plataforma
              </dt>
              <dd className="font-semibold text-emerald-200">0%</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">
                Taxa Pix (banco)
              </dt>
              <dd className="text-white">R$ 1,99 por pedido</dd>
            </div>
            <div className="sm:col-span-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-xs leading-relaxed text-slate-300">
              Você recebe <strong className="text-white">produtos − R$ 1,99</strong>.
              A master retém o <strong className="text-white">frete 99 + R$ 1,99</strong>{" "}
              (taxa Pix padrão). Sem comissão percentual da Vitrine.
            </div>
          </dl>
          <button
            type="button"
            onClick={() => openStudio("textos")}
            className="mt-4 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10"
          >
            Editar / criar carteira no studio
          </button>
        </section>
      )}

      <section className="mt-8 rounded-3xl border border-white/10 bg-[#0c2744]/75 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Minha Assinatura</h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
              <CalendarClock className="size-4 text-emerald-300" aria-hidden />
              Próxima cobrança de R$ 50:{" "}
              <strong className="text-white">
                {formatDateBR(content.assinatura_proxima_cobranca)}
              </strong>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Status: {content.assinatura_status || (isActive ? "ativa" : "pendente")}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setPortalMsg(
                "Portal Stripe/Asaas em breve. Por enquanto este botão é um stub.",
              )
            }
            className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/10"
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
        }}
      />
    </>
  );
}

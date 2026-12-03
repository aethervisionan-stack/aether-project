"use client";

import {
  CalendarClock,
  ExternalLink,
  ImageIcon,
  Loader2,
  LogOut,
  Palette,
  ShoppingBag,
  TextCursorInput,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  PersonalizarVisual,
  type EditStudioTab,
} from "@/components/saas/PersonalizarVisual";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

type MeResponse = { site?: SiteRecord; error?: string };

const SHORTCUTS: {
  id: string;
  title: string;
  desc: string;
  tab: EditStudioTab;
  icon: typeof ShoppingBag;
}[] = [
  {
    id: "cardapio",
    title: "Cardápio / Produtos",
    desc: "Categorias, itens e preços",
    tab: "catalogo",
    icon: ShoppingBag,
  },
  {
    id: "visual",
    title: "Fotos / Logo / Cores",
    desc: "Identidade visual e galeria",
    tab: "visual",
    icon: Palette,
  },
  {
    id: "pix",
    title: "Pix / Entrega",
    desc: "Chave Pix e área de entrega",
    tab: "textos",
    icon: WalletCards,
  },
  {
    id: "textos",
    title: "Textos / Horários",
    desc: "Headline, horários e CTA",
    tab: "textos",
    icon: TextCursorInput,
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
  const [site, setSite] = useState<SiteRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<EditStudioTab>("visual");
  const [portalMsg, setPortalMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/painel/me", { cache: "no-store" });
      const data = (await res.json()) as MeResponse;
      if (!res.ok || !data.site) {
        throw new Error(data.error || "Sessão expirada.");
      }
      setSite(data.site);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao carregar.");
      setSite(null);
    } finally {
      setLoading(false);
    }
  }, []);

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

  function openStudio(tab: EditStudioTab) {
    setStudioTab(tab);
    setDrawerOpen(true);
  }

  async function logout() {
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

  if (error || !site || !content) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-[#0c2744]/80 p-6 text-center">
        <p className="text-sm text-red-200">{error || "Não autenticado."}</p>
        <Link
          href="/painel"
          className="mt-4 inline-block text-sm font-semibold text-emerald-300 underline"
        >
          Ir para o login
        </Link>
      </div>
    );
  }

  const dominioStatus = content.dominio_status || "ativo";
  const nextCharge = content.assinatura_proxima_cobranca;
  const siteUrl = `https://${site.dominio}`;

  return (
    <>
      <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300/90">
            Vitrine · Painel
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Olá, {site.nome_empresa}
          </h1>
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

      <section className="rounded-3xl border border-emerald-400/20 bg-gradient-to-br from-[#0d3a36]/80 to-[#0c2744]/90 p-5 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-300">Empresa</p>
            <p className="text-xl font-semibold text-white">{site.nome_empresa}</p>
            <p className="mt-1 font-mono text-sm text-emerald-200">
              {site.dominio}
            </p>
          </div>
          <span className="inline-flex items-center rounded-full border border-emerald-300/40 bg-emerald-400/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-emerald-100">
            Ativo • Plano R$ 50/mês
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a
            href={siteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-400 px-4 py-2.5 text-sm font-bold text-[#062018] hover:bg-emerald-300"
          >
            <ExternalLink className="size-4" aria-hidden />
            Abrir Meu Site no Ar
          </a>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200">
            Domínio: {dominioStatus}
          </span>
          {content.codigo_acesso && (
            <span className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-3 py-1.5 font-mono text-xs tracking-widest text-cyan-100">
              Código {content.codigo_acesso}
            </span>
          )}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-white">Edição rápida</h2>
        <p className="mt-1 text-sm text-slate-400">
          Abre o Edit Studio com salvamento permanente no Supabase.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {SHORTCUTS.map((item) => {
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
          <button
            type="button"
            onClick={() => openStudio("fotos")}
            className="flex items-start gap-3 rounded-3xl border border-white/10 bg-[#0c2744]/75 p-4 text-left transition hover:border-emerald-300/30 hover:bg-[#0e2f52] sm:col-span-2"
          >
            <span className="rounded-2xl bg-emerald-400/15 p-2 text-emerald-200">
              <ImageIcon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-semibold text-white">
                Galeria de fotos
              </span>
              <span className="mt-0.5 block text-xs text-slate-400">
                Envie logo e imagens do negócio
              </span>
            </span>
          </button>
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-white/10 bg-[#0c2744]/75 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Minha Assinatura</h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
              <CalendarClock className="size-4 text-emerald-300" aria-hidden />
              Próxima cobrança de R$ 50:{" "}
              <strong className="text-white">{formatDateBR(nextCharge)}</strong>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Status: {content.assinatura_status || "ativa"}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setPortalMsg(
                "Portal Stripe/Asaas em breve. Por enquanto este botão é um stub de gerenciamento/cancelamento.",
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
            return {
              ...prev,
              conteudo_json: withContentDefaults(
                { ...prev.conteudo_json, ...partial },
                { cidade: prev.cidade, estilo: prev.estilo },
              ),
            };
          });
        }}
        onSiteMetaChange={(patch) =>
          setSite((prev) => (prev ? { ...prev, ...patch } : prev))
        }
        onSaved={(next) => setSite(next)}
      />
    </>
  );
}

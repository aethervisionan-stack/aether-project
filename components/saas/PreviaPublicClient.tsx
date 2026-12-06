"use client";

import {
  Loader2,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  ShoppingBag,
  Star,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { TestDriveEditor } from "@/components/saas/TestDriveEditor";
import {
  formatBRLFromCentavos,
  isAfiliadoCodigoAtivo,
  normalizeAfiliadoCodigo,
  persistAfiliadoRefClient,
  readAfiliadoRefClient,
  resolveAffiliateCustomPricing,
  tipoDominioToDomainType,
} from "@/lib/saas/afiliados";
import { formatBRL } from "@/lib/saas/commerce";
import {
  getNichePhotoPack,
  NICHE_PHOTO_PLACEHOLDER,
  photosForPreviaNicho,
} from "@/lib/saas/niche-photos";
import { isStatusPrevia } from "@/lib/saas/previas";
import {
  withContentDefaults,
  type SiteRecord,
} from "@/lib/saas/types";

type CartLine = {
  id: string;
  nome: string;
  preco: number;
  qty: number;
};

type CatalogItem = {
  id: string;
  nome: string;
  descricao: string;
  preco: number;
  categoria: string;
  photoUrl: string;
  destaque: boolean;
};

function SafePhoto({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState(src || NICHE_PHOTO_PLACEHOLDER);
  useEffect(() => {
    setUrl(src || NICHE_PHOTO_PLACEHOLDER);
  }, [src]);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Unsplash + SVG placeholder with onError
    <img
      src={url}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setUrl(NICHE_PHOTO_PLACEHOLDER)}
    />
  );
}

export function PreviaPublicClient({
  initialSite,
}: {
  initialSite: SiteRecord;
}) {
  const router = useRouter();
  const search = useSearchParams();
  const [site, setSite] = useState(initialSite);
  const [activating, setActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const content = useMemo(
    () =>
      withContentDefaults(site.conteudo_json, {
        cidade: site.cidade,
        estilo: site.estilo,
      }),
    [site],
  );

  const affiliatePricing = useMemo(
    () =>
      resolveAffiliateCustomPricing({
        domainType:
          content.domain_type ||
          tipoDominioToDomainType(content.tipo_dominio),
        customMonthlyPrice:
          content.custom_monthly_price > 0
            ? content.custom_monthly_price
            : 70,
      }),
    [
      content.domain_type,
      content.tipo_dominio,
      content.custom_monthly_price,
    ],
  );

  const priceBarLabel = useMemo(() => {
    const mensal = formatBRLFromCentavos(affiliatePricing.monthlyCentavos);
    if (affiliatePricing.domainType === "paid") {
      const first = formatBRLFromCentavos(affiliatePricing.firstMonthCentavos);
      return `1º mês ${first} · depois ${mensal}/mês · 0% por pedido`;
    }
    return `${mensal}/mês · 0% de Comissão por Pedido`;
  }, [affiliatePricing]);

  const ctaPriceLabel = useMemo(() => {
    if (affiliatePricing.domainType === "paid") {
      return `🚀 Publicar Loja Oficial (${formatBRLFromCentavos(affiliatePricing.firstMonthCentavos)} no 1º mês)`;
    }
    return `🚀 Publicar Loja Oficial e Ativar Pix (${formatBRLFromCentavos(affiliatePricing.monthlyCentavos)}/mês)`;
  }, [affiliatePricing]);

  useEffect(() => {
    if (!saveToast) return;
    const t = window.setTimeout(() => setSaveToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [saveToast]);

  const nichoKey = String(content.nicho || "restaurante");
  const photoPack = getNichePhotoPack(nichoKey);
  const accent =
    String(content.corPrimaria || "").trim() || photoPack.accentHex;
  const heroFromBank = photosForPreviaNicho(nichoKey).heroUrl;
  const heroUrl =
    String(content.hero_photo_url || "").trim() ||
    (Array.isArray(site.imagens_urls) && site.imagens_urls[1]) ||
    (Array.isArray(site.imagens_urls) && site.imagens_urls[0]) ||
    heroFromBank;
  const logoCandidate =
    (Array.isArray(site.imagens_urls) && site.imagens_urls[0]) || "";
  const logoUrl =
    logoCandidate && logoCandidate !== heroUrl ? logoCandidate : "";
  const previaSlug =
    String(content.previa_slug || "").trim() || site.id;

  const catalog: CatalogItem[] = useMemo(() => {
    const fromContent = Array.isArray(content.catalogo) ? content.catalogo : [];
    const bank = photosForPreviaNicho(nichoKey).items;
    const used = new Set<string>();

    if (fromContent.length > 0) {
      return fromContent.map((item, i) => {
        const row = item as CatalogItem & {
          imagemUrl?: string;
          photoUrl?: string;
        };
        let photoUrl = String(row.photoUrl || row.imagemUrl || "").trim();
        if (!photoUrl || used.has(photoUrl)) {
          const next = bank.find((b) => !used.has(b.photoUrl));
          photoUrl = next?.photoUrl || heroUrl;
        }
        if (photoUrl) used.add(photoUrl);
        return {
          id: String(row.id || `item-${i + 1}`),
          nome: String(row.nome || "Item"),
          descricao: String(row.descricao || ""),
          preco: Number(row.preco) || 0,
          categoria: String(row.categoria || ""),
          photoUrl,
          destaque: Boolean(row.destaque) || i === 0,
        };
      });
    }

    return bank.map((item, i) => ({
      id: `bank-${item.key}`,
      nome: item.label,
      descricao: item.descricao,
      preco: item.preco,
      categoria: item.categoria,
      photoUrl: item.photoUrl,
      destaque: i === 0,
    }));
  }, [content.catalogo, heroUrl, nichoKey]);

  const refFromSite = normalizeAfiliadoCodigo(content.afiliado_ref);
  const refFromQuery = normalizeAfiliadoCodigo(
    search.get("ref") || search.get("afiliado") || "",
  );

  useEffect(() => {
    const codigo =
      (isAfiliadoCodigoAtivo(refFromQuery) && refFromQuery) ||
      (isAfiliadoCodigoAtivo(refFromSite) && refFromSite) ||
      "";
    if (codigo) persistAfiliadoRefClient(codigo);
  }, [refFromQuery, refFromSite]);

  const afiliadoRef =
    (isAfiliadoCodigoAtivo(refFromQuery) && refFromQuery) ||
    (isAfiliadoCodigoAtivo(refFromSite) && refFromSite) ||
    readAfiliadoRefClient();
  const stillPrevia = isStatusPrevia(site.status_pagamento);

  useEffect(() => {
    if (search.get("ativar") === "1") {
      void handleAtivar();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot on mount query
  }, []);

  const cartCount = cart.reduce((n, l) => n + l.qty, 0);
  const cartTotal = cart.reduce((n, l) => n + l.preco * l.qty, 0);
  const [activeCat, setActiveCat] = useState<string>("Todas");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of catalog) {
      const c = item.categoria.trim();
      if (c) set.add(c);
    }
    return ["Todas", ...Array.from(set)];
  }, [catalog]);

  const visibleCatalog = useMemo(() => {
    if (activeCat === "Todas") return catalog;
    return catalog.filter((i) => i.categoria === activeCat);
  }, [catalog, activeCat]);

  const whatsappDigits = String(site.whatsapp || "").replace(/\D/g, "");
  const whatsappCheckoutHref = useMemo(() => {
    if (!whatsappDigits || cart.length === 0) return "";
    const lines = cart.map(
      (l) => `• ${l.qty}× ${l.nome} — ${formatBRL(l.preco * l.qty)}`,
    );
    const text = encodeURIComponent(
      `Olá! Quero pedir via Pix na ${site.nome_empresa}:\n${lines.join("\n")}\nTotal: ${formatBRL(cartTotal)}`,
    );
    return `https://wa.me/${whatsappDigits}?text=${text}`;
  }, [whatsappDigits, cart, cartTotal, site.nome_empresa]);

  function addToCart(item: CatalogItem) {
    setCart((prev) => {
      const hit = prev.find((l) => l.id === item.id);
      if (hit) {
        return prev.map((l) =>
          l.id === item.id ? { ...l, qty: l.qty + 1 } : l,
        );
      }
      return [
        ...prev,
        { id: item.id, nome: item.nome, preco: item.preco, qty: 1 },
      ];
    });
    setAddedId(item.id);
    window.setTimeout(() => setAddedId(null), 900);
  }

  function changeQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }

  async function handleAtivar() {
    setActivating(true);
    setError(null);
    try {
      if (afiliadoRef) persistAfiliadoRefClient(afiliadoRef);

      if (stillPrevia) {
        const res = await fetch("/api/stripe/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            siteId: site.id,
            dominio: site.dominio,
            nomeEmpresa: site.nome_empresa,
            afiliado_ref: afiliadoRef || undefined,
            domainType: affiliatePricing.domainType,
            customMonthlyPrice: affiliatePricing.customMonthlyPrice,
            tipo_dominio: affiliatePricing.tipoDominio,
          }),
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (res.ok && data.url) {
          window.location.href = data.url;
          return;
        }
        router.push(
          `/preview/${site.id}${
            afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
          }`,
        );
        return;
      }

      router.push(
        `/preview/${site.id}${
          afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
        }`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível iniciar a ativação.",
      );
      setActivating(false);
    }
  }

  const cidadeLabel =
    String(site.cidade || content.enderecoSugestao || "").trim() ||
    "sua cidade";

  return (
    <div
      className="relative min-h-dvh bg-[#FAFAFA] text-[#18181B]"
      style={
        {
          "--previa-accent": accent,
        } as CSSProperties
      }
    >
      {/* Soft atmospheric wash — not flat white */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: `
            radial-gradient(ellipse 80% 50% at 50% -10%, color-mix(in srgb, ${accent} 8%, transparent), transparent 60%),
            linear-gradient(180deg, #FFFFFF 0%, #FAFAFA 40%, #F4F4F5 100%)
          `,
        }}
      />

      {/* Cinematic full-bleed hero */}
      <header className="relative isolate overflow-hidden">
        <div className="relative min-h-[72vh] w-full sm:min-h-[78vh] md:min-h-[70vh]">
          <SafePhoto
            src={heroUrl}
            alt={`${site.nome_empresa} — capa`}
            className="absolute inset-0 h-full w-full scale-105 object-cover motion-safe:animate-[previa-kenburns_18s_ease-in-out_infinite_alternate]"
          />
          <div
            aria-hidden
            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/20"
          />
          <div
            aria-hidden
            className="absolute inset-0 opacity-45"
            style={{
              background: `radial-gradient(ellipse at 70% 20%, color-mix(in srgb, ${accent} 40%, transparent), transparent 55%)`,
            }}
          />

          {stillPrevia ? (
            <div className="absolute inset-x-0 top-0 z-20 px-4 pt-4 sm:px-8 lg:px-12">
              <div className="mx-auto flex w-full max-w-6xl justify-end">
                <button
                  type="button"
                  onClick={() => setEditorOpen(true)}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-white/40 bg-white/90 px-4 text-[13px] font-semibold text-[#18181B] shadow-lg backdrop-blur-md transition hover:bg-white"
                >
                  <Pencil className="size-3.5" strokeWidth={2} aria-hidden />
                  ✏️ Personalizar Loja (Test Drive Grátis)
                </button>
              </div>
            </div>
          ) : null}

          <div className="absolute inset-0 flex flex-col justify-end px-6 pb-12 pt-20 sm:px-10 sm:pb-14 lg:px-16">
            <div className="mx-auto w-full max-w-3xl">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/95 px-2.5 py-1 text-[12px] font-semibold text-white shadow-sm ring-1 ring-emerald-400/40">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-white" />
                  </span>
                  Aberto agora · Entrega Rápida
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-semibold text-[#18181B] shadow-sm">
                  <Star
                    className="size-3.5 fill-amber-400 text-amber-400"
                    aria-hidden
                  />
                  4.9 · Pedido Direto Sem Taxas
                </span>
                <span className="inline-flex items-center rounded-full bg-black/45 px-2.5 py-1 text-[12px] font-medium text-white backdrop-blur-sm ring-1 ring-white/15">
                  Pix · WhatsApp · 25–40 min
                </span>
              </div>

              <div className="flex items-end gap-3">
                {logoUrl ? (
                  <SafePhoto
                    src={logoUrl}
                    alt={`${site.nome_empresa} logo`}
                    className="size-16 shrink-0 rounded-2xl object-cover ring-2 ring-white/70 shadow-md sm:size-[4.5rem]"
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-white/70">
                    {photoPack.label}
                    {cidadeLabel !== "sua cidade" ? ` · ${cidadeLabel}` : ""}
                  </p>
                  <h1 className="mt-1 font-[family-name:var(--font-vt-display)] text-[2.35rem] font-semibold leading-[1.05] tracking-tight text-white sm:text-[3.25rem]">
                    {site.nome_empresa}
                  </h1>
                </div>
              </div>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/88 sm:text-[17px]">
                {content.subheadline ||
                  "Cardápio digital pronto — peça direto no Pix, sem taxa de aplicativo."}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Sticky category rail */}
      <div className="sticky top-0 z-30 border-b border-zinc-200/70 bg-[#FAFAFA]/92 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-5 py-3 sm:px-8 lg:px-12 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((cat) => {
            const active = activeCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCat(cat)}
                className={`shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold transition ${
                  active
                    ? "bg-[#18181B] text-white shadow-sm"
                    : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:text-zinc-900"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Catalog */}
      <main className="mx-auto w-full min-w-0 max-w-6xl space-y-8 break-words px-5 pb-40 pt-8 sm:px-8 lg:px-12">
        <div className="mx-auto w-full max-w-3xl">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-vt-display)] text-[1.35rem] font-semibold tracking-tight text-[#18181B]">
              {activeCat === "Todas" ? "Cardápio irresistível" : activeCat}
            </h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-500">
              Toque em Adicionar · finalize no Pix ou WhatsApp.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="relative inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-200/80 bg-white px-3 text-[13px] font-semibold text-[#18181B] shadow-sm transition hover:bg-zinc-50"
          >
            <ShoppingBag className="size-4" strokeWidth={1.75} aria-hidden />
            Carrinho
            {cartCount > 0 ? (
              <span
                className="absolute -right-1.5 -top-1.5 inline-flex size-5 items-center justify-center rounded-full text-[11px] font-bold text-white"
                style={{ background: accent }}
              >
                {cartCount}
              </span>
            ) : null}
          </button>
        </div>

        <ul className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2">
          {visibleCatalog.map((item) => {
            const inCart = cart.find((l) => l.id === item.id);
            const justAdded = addedId === item.id;
            return (
              <li
                key={item.id}
                className="group flex h-full flex-col justify-between overflow-hidden rounded-[1.35rem] border border-zinc-200/70 bg-white shadow-[0_12px_40px_-24px_rgba(24,24,27,0.35)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_22px_50px_-20px_rgba(24,24,27,0.4)]"
              >
                <div className="relative aspect-[5/4] overflow-hidden bg-zinc-100">
                  <SafePhoto
                    src={item.photoUrl}
                    alt={item.nome}
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.06]"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/35 to-transparent"
                  />
                  {item.destaque ? (
                    <span
                      className="absolute left-2.5 top-2.5 rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white shadow-sm"
                      style={{ background: accent }}
                    >
                      Mais pedido
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-col gap-3 p-5 sm:p-6">
                  <div>
                    {item.categoria ? (
                      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                        {item.categoria}
                      </p>
                    ) : null}
                    <h3 className="mt-0.5 text-[17px] font-semibold leading-snug text-[#18181B]">
                      {item.nome}
                    </h3>
                    {item.descricao ? (
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-zinc-500">
                        {item.descricao}
                      </p>
                    ) : null}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-3">
                    <p className="text-[18px] font-semibold tabular-nums text-[#18181B]">
                      {formatBRL(item.preco)}
                    </p>
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98]"
                      style={{ background: accent }}
                    >
                      {justAdded ? (
                        "Adicionado"
                      ) : (
                        <>
                          <Plus className="size-4" strokeWidth={2} aria-hidden />
                          Adicionar
                          {inCart ? (
                            <span className="ml-0.5 rounded-md bg-white/20 px-1.5 py-0.5 text-[11px]">
                              {inCart.qty}
                            </span>
                          ) : null}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <section className="mt-10 rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="font-[family-name:var(--font-vt-display)] text-[1.2rem] font-semibold text-[#18181B]">
            Por que este site converte
          </h2>
          <ul className="mt-3 grid items-stretch gap-2 sm:grid-cols-3">
            {(content.diferenciais?.length
              ? content.diferenciais
              : ["Sem taxa de app", "Pedido direto", "Visual profissional"]
            )
              .slice(0, 3)
              .map((d) => (
                <li
                  key={d}
                  className="flex h-full items-center rounded-xl bg-[#FAFAFA] px-3 py-2.5 text-[13px] font-medium text-zinc-700 ring-1 ring-zinc-200/60"
                >
                  {d}
                </li>
              ))}
          </ul>
          <p className="mt-4 text-[13px] leading-relaxed text-zinc-500">
            {content.sobreNos ||
              `Prévia demonstrativa de ${site.nome_empresa}. Ative o domínio oficial e publique de verdade.`}
          </p>
        </section>
        </div>
      </main>

      {/* Cart drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Fechar carrinho"
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setCartOpen(false)}
          />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-6 py-3">
              <h2 className="text-[15px] font-semibold text-[#18181B]">
                Seu pedido ({cartCount})
              </h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-3">
              {cart.length === 0 ? (
                <p className="py-10 text-center text-[14px] leading-relaxed text-zinc-500">
                  Carrinho vazio — adicione itens do cardápio.
                </p>
              ) : (
                <ul className="space-y-3">
                  {cart.map((line) => (
                    <li
                      key={line.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-[#FAFAFA] px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-[#18181B]">
                          {line.nome}
                        </p>
                        <p className="text-[13px] tabular-nums text-zinc-500">
                          {formatBRL(line.preco)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => changeQty(line.id, -1)}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#18181B]"
                        >
                          <Minus className="size-3.5" aria-hidden />
                        </button>
                        <span className="w-6 text-center text-[13px] font-semibold tabular-nums">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQty(line.id, 1)}
                          className="inline-flex size-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[#18181B]"
                        >
                          <Plus className="size-3.5" aria-hidden />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-zinc-200/80 p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
              <div className="mb-3 flex items-center justify-between text-[14px]">
                <span className="text-zinc-500">Total · Pix direto</span>
                <span className="font-semibold tabular-nums text-[#18181B]">
                  {formatBRL(cartTotal)}
                </span>
              </div>
              <div className="space-y-2">
                {whatsappCheckoutHref ? (
                  <a
                    href={whatsappCheckoutHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-[14px] font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                  >
                    <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />
                    Finalizar no WhatsApp · Pix
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={cart.length === 0}
                    onClick={() => {
                      setCartOpen(false);
                      void handleAtivar();
                    }}
                    className="flex h-12 w-full items-center justify-center rounded-xl text-[14px] font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
                    style={{ background: accent }}
                  >
                    Checkout Pix · ativar loja
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    void handleAtivar();
                  }}
                  className="flex h-11 w-full items-center justify-center rounded-xl border border-zinc-200 bg-white text-[13px] font-semibold text-[#18181B] transition hover:bg-zinc-50"
                >
                  Publicar loja oficial ·{" "}
                  {formatBRLFromCentavos(affiliatePricing.monthlyCentavos)}/mês
                </button>
              </div>
              <p className="mt-2 text-center text-[11px] leading-relaxed text-zinc-400">
                Pedido demonstrativo · Pix/WhatsApp sem taxa de app
              </p>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Floating glass conversion bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 px-5 sm:px-8 lg:px-12">
        <div className="pointer-events-auto mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-2 break-words rounded-2xl border border-white/50 bg-white/70 p-3.5 shadow-[0_18px_50px_-18px_rgba(24,24,27,0.35)] ring-1 ring-zinc-900/5 backdrop-blur-xl sm:flex-row sm:items-center sm:gap-3 sm:p-4">
          <div className="min-w-0 flex-1 break-words px-1">
            <p className="text-[13px] font-semibold leading-snug text-[#18181B]">
              Prévia Pronta · {priceBarLabel}
            </p>
            <p className="truncate text-[12px] leading-relaxed text-zinc-500">
              Pix direto · pedidos reais
              {afiliadoRef ? ` · ref ${afiliadoRef}` : ""}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {stillPrevia ? (
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-[#FAFAFA] px-3 text-[12px] font-semibold text-[#18181B] sm:px-3.5 sm:text-[13px]"
              >
                <Pencil className="size-3.5" aria-hidden />
                ✏️ Personalizar Loja (Test Drive Grátis)
              </button>
            ) : null}
            {cartCount > 0 ? (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="relative inline-flex h-12 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-[#FAFAFA] px-3 text-[#18181B] sm:px-3.5"
              >
                <ShoppingBag className="size-5" strokeWidth={1.75} aria-hidden />
                <span
                  className="absolute -right-1 -top-1 inline-flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ background: accent }}
                >
                  {cartCount}
                </span>
              </button>
            ) : null}
            <button
              type="button"
              disabled={activating}
              onClick={() => void handleAtivar()}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-[12px] font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60 sm:flex-none sm:px-5 sm:text-[13px]"
              style={{ background: accent }}
            >
              {activating ? (
                <Loader2
                  className="size-4 animate-spin"
                  strokeWidth={1.5}
                  aria-hidden
                />
              ) : null}
              {ctaPriceLabel}
            </button>
          </div>
        </div>
      </div>

      {saveToast ? (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-semibold text-emerald-900 shadow-lg">
            {saveToast}
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="fixed inset-x-0 bottom-28 z-40 px-5 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-3xl rounded-2xl bg-red-600 px-6 py-3 text-[13px] leading-relaxed text-white shadow-lg">
            {error}{" "}
            <Link
              href={`/preview/${site.id}${
                afiliadoRef ? `?ref=${encodeURIComponent(afiliadoRef)}` : ""
              }`}
              className="underline underline-offset-2"
            >
              Abrir prévia completa
            </Link>
          </div>
        </div>
      ) : null}

      <TestDriveEditor
        site={site}
        slug={previaSlug}
        open={editorOpen}
        onOpenChange={setEditorOpen}
        onSaved={(next) => {
          setSite(next);
          setSaveToast("✓ Alterações salvas na sua prévia");
        }}
      />
    </div>
  );
}

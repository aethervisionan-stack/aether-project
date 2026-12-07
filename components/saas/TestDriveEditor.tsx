"use client";

import {
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { compressImageFile } from "@/lib/saas/compress-image";
import {
  analyzeProductPhotoSafe,
  IA_ANALISANDO_LABEL,
  IA_GERAR_BOTAO_LABEL,
  isGenericProductName,
  shouldFillDescricaoFromIa,
} from "@/lib/saas/descrever-foto-client";
import {
  normalizeCatalogo,
  parsePriceInput,
  slugId,
  type CatalogoProduto,
} from "@/lib/saas/commerce";
import {
  BACKGROUND_THEMES,
  getBackgroundTheme,
  themesForNiche,
  type BackgroundThemeId,
} from "@/lib/saas/background-themes";
import { getNichePhotoPack } from "@/lib/saas/niche-photos";
import {
  PALETAS_ALTA_CONVERSAO,
  paletteFromPreset,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export type StudioTab = "identidade" | "tema" | "cardapio";

type Props = {
  site: SiteRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (site: SiteRecord) => void;
  /** Prefer previa_slug; falls back to site.id for /preview/[id]. */
  slug?: string;
  /** Full-viewport editor when opened via ?editar=1 / isEditing. */
  fullPanel?: boolean;
  /** Live preview while editing (no persist). */
  onLiveChange?: (patch: {
    site?: Partial<SiteRecord>;
    content?: Partial<ConteudoSite>;
  }) => void;
  initialTab?: StudioTab;
};

type DraftItem = {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  preco: string;
  photoUrl: string;
  photoFile?: File | null;
};

function catalogToDrafts(catalog: CatalogoProduto[]): DraftItem[] {
  return catalog.map((item, i) => ({
    id: item.id || slugId("item", item.nome || "item", i),
    nome: item.nome || "",
    categoria: item.categoria || "",
    descricao: item.descricao || "",
    preco:
      item.preco != null && Number.isFinite(item.preco)
        ? String(item.preco)
        : "",
    photoUrl: String(item.photoUrl || item.imagemUrl || "").trim(),
    photoFile: null,
  }));
}

function draftsToCatalog(drafts: DraftItem[]): CatalogoProduto[] {
  return drafts
    .filter((d) => d.nome.trim())
    .map((d, i) => {
      const photo = d.photoUrl.trim();
      return {
        id: d.id || slugId("item", d.nome, i),
        nome: d.nome.trim(),
        categoria: d.categoria.trim() || "Geral",
        descricao: d.descricao.trim(),
        preco: parsePriceInput(d.preco),
        destaque: i < 2,
        ...(photo ? { photoUrl: photo, imagemUrl: photo } : {}),
      };
    });
}

const TABS: { id: StudioTab; label: string }[] = [
  { id: "identidade", label: "Identidade" },
  { id: "tema", label: "🎨 Tema & Fundo" },
  { id: "cardapio", label: "Cardápio" },
];

export function TestDriveEditor({
  site,
  open,
  onOpenChange,
  onSaved,
  slug,
  fullPanel = false,
  onLiveChange,
  initialTab = "identidade",
}: Props) {
  const content = useMemo(
    () =>
      withContentDefaults(site.conteudo_json, {
        cidade: site.cidade,
        estilo: site.estilo,
      }),
    [site],
  );

  const routeSlug =
    String(slug || content.previa_slug || "").trim() || site.id;
  const nicho = content.nicho || site.estilo || "";

  const [tab, setTab] = useState<StudioTab>(initialTab);
  const [nome, setNome] = useState(site.nome_empresa);
  const [slogan, setSlogan] = useState(content.subheadline || "");
  const [whatsapp, setWhatsapp] = useState(site.whatsapp || "");
  const [cidade, setCidade] = useState(site.cidade || "");
  const [horario, setHorario] = useState(content.horarioFuncionamento || "");
  const [pedidoMinimo, setPedidoMinimo] = useState(
    content.pedido_minimo > 0 ? String(content.pedido_minimo) : "",
  );
  const [brandColor, setBrandColor] = useState(content.corPrimaria);
  const [paleta, setPaleta] = useState<PaletaPreset>(
    content.paletaPreset || "vermelho_apetite",
  );
  const [logoPreview, setLogoPreview] = useState(
    (site.imagens_urls || [])[0] || "",
  );
  const [bannerPreview, setBannerPreview] = useState(
    content.hero_photo_url || (site.imagens_urls || [])[1] || "",
  );
  const [heroVideoUrl, setHeroVideoUrl] = useState(
    content.hero_video_url || "",
  );
  const [backgroundTheme, setBackgroundTheme] = useState(
    content.background_theme || "classic_light",
  );
  const [backgroundUrl, setBackgroundUrl] = useState(
    content.background_url || "",
  );
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [items, setItems] = useState<DraftItem[]>(() =>
    catalogToDrafts(
      normalizeCatalogo(content.catalogo, {
        nomeEmpresa: site.nome_empresa,
      }),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [iaAnalyzingIndex, setIaAnalyzingIndex] = useState<number | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const iaAbortRef = useRef<AbortController | null>(null);
  const liveTimer = useRef<number | null>(null);

  const bannerSuggestions = useMemo(() => {
    const pack = getNichePhotoPack(nicho);
    const urls = [
      pack.heroUrl,
      ...pack.items.slice(0, 5).map((i) => i.photoUrl),
    ].filter(Boolean);
    return Array.from(new Set(urls)).slice(0, 6);
  }, [nicho]);

  const themeGallery = useMemo(() => {
    const suggested = themesForNiche(nicho);
    const ids = new Set(suggested.map((t) => t.id));
    const rest = BACKGROUND_THEMES.filter((t) => !ids.has(t.id));
    return [...suggested, ...rest];
  }, [nicho]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setNome(site.nome_empresa);
    setSlogan(content.subheadline || "");
    setWhatsapp(site.whatsapp || "");
    setCidade(site.cidade || "");
    setHorario(content.horarioFuncionamento || "");
    setPedidoMinimo(
      content.pedido_minimo > 0 ? String(content.pedido_minimo) : "",
    );
    setBrandColor(content.corPrimaria);
    setPaleta(content.paletaPreset || "vermelho_apetite");
    setLogoPreview((site.imagens_urls || [])[0] || "");
    setBannerPreview(
      content.hero_photo_url || (site.imagens_urls || [])[1] || "",
    );
    setHeroVideoUrl(content.hero_video_url || "");
    setBackgroundTheme(content.background_theme || "classic_light");
    setBackgroundUrl(content.background_url || "");
    setLogoFile(null);
    setBannerFile(null);
    setItems(
      catalogToDrafts(
        normalizeCatalogo(content.catalogo, {
          nomeEmpresa: site.nome_empresa,
        }),
      ),
    );
    setError(null);
  }, [open, site, content, initialTab]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  function emitLive(partial?: {
    site?: Partial<SiteRecord>;
    content?: Partial<ConteudoSite>;
  }) {
    if (!onLiveChange) return;
    if (liveTimer.current) window.clearTimeout(liveTimer.current);
    liveTimer.current = window.setTimeout(() => {
      const theme = getBackgroundTheme(backgroundTheme);
      onLiveChange({
        site: {
          nome_empresa: nome,
          whatsapp,
          cidade,
          ...partial?.site,
        },
        content: {
          headline: nome,
          subheadline: slogan,
          horarioFuncionamento: horario,
          pedido_minimo: parsePriceInput(pedidoMinimo),
          corPrimaria: brandColor,
          paletaPreset: paleta,
          hero_photo_url: bannerPreview.startsWith("blob:")
            ? content.hero_photo_url
            : bannerPreview,
          hero_video_url: heroVideoUrl.trim(),
          background_theme: backgroundTheme,
          background_url:
            backgroundUrl ||
            (theme.kind === "photo" ? theme.imageUrl || "" : ""),
          corFundo: theme.wash,
          catalogo: draftsToCatalog(items),
          ...partial?.content,
        },
      });
    }, 120);
  }

  async function onPickLogo(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 800 });
      setLogoFile(compressed);
      setLogoPreview(URL.createObjectURL(compressed));
      emitLive();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no logo.");
    }
  }

  async function onPickBanner(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1600 });
      setBannerFile(compressed);
      const url = URL.createObjectURL(compressed);
      setBannerPreview(url);
      emitLive({ content: { hero_photo_url: content.hero_photo_url } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no banner.");
    }
  }

  function applyTheme(id: BackgroundThemeId) {
    const theme = getBackgroundTheme(id);
    setBackgroundTheme(id);
    const nextUrl =
      theme.kind === "photo" && theme.imageUrl ? theme.imageUrl : "";
    setBackgroundUrl(nextUrl);
    emitLive({
      content: {
        background_theme: id,
        background_url: nextUrl,
        corFundo: theme.wash,
      },
    });
  }

  function applyIaSuggestion(
    index: number,
    suggestion: { nome?: string; descricao?: string },
    opts?: { forceNome?: boolean; forceDescricao?: boolean },
  ) {
    setItems((prev) =>
      prev.map((row, i) => {
        if (i !== index) return row;
        const nextNome =
          suggestion.nome &&
          (opts?.forceNome || isGenericProductName(row.nome))
            ? suggestion.nome
            : row.nome;
        const nextDesc =
          suggestion.descricao &&
          (opts?.forceDescricao || shouldFillDescricaoFromIa(row.descricao))
            ? suggestion.descricao
            : row.descricao;
        return { ...row, nome: nextNome, descricao: nextDesc };
      }),
    );
  }

  async function runIaFromPhoto(
    index: number,
    file: File | Blob,
    opts?: { forceNome?: boolean; forceDescricao?: boolean },
  ) {
    iaAbortRef.current?.abort();
    const ac = new AbortController();
    iaAbortRef.current = ac;
    setIaAnalyzingIndex(index);
    let nomeAtual = "";
    setItems((prev) => {
      nomeAtual = prev[index]?.nome || "";
      return prev;
    });
    const result = await analyzeProductPhotoSafe({
      file,
      nicho: content.nicho,
      nomeAtual,
      signal: ac.signal,
    });
    if (ac.signal.aborted) return;
    setIaAnalyzingIndex((cur) => (cur === index ? null : cur));
    if (!result.ok) return;
    applyIaSuggestion(index, result, opts);
  }

  async function onPickItemPhoto(index: number, file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 800 });
      const url = URL.createObjectURL(compressed);
      setItems((prev) =>
        prev.map((row, i) =>
          i === index
            ? { ...row, photoUrl: url, photoFile: compressed }
            : row,
        ),
      );
      void runIaFromPhoto(index, compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha na foto do item.");
    }
  }

  async function onGerarNomeLegenda(index: number) {
    const row = items[index];
    if (!row) return;
    const source = row.photoFile || null;
    if (!source && !row.photoUrl) {
      setToast("Envie uma foto do item primeiro.");
      return;
    }
    try {
      if (source) {
        await runIaFromPhoto(index, source, {
          forceNome: true,
          forceDescricao: true,
        });
        return;
      }
      const res = await fetch(row.photoUrl);
      const blob = await res.blob();
      await runIaFromPhoto(index, blob, {
        forceNome: true,
        forceDescricao: true,
      });
    } catch {
      setToast("Não foi possível analisar esta foto agora.");
      setIaAnalyzingIndex((cur) => (cur === index ? null : cur));
    }
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      {
        id: slugId("item", "novo", prev.length),
        nome: "",
        categoria: "Geral",
        descricao: "",
        preco: "",
        photoUrl: "",
        photoFile: null,
      },
    ]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const colors =
        paleta !== "custom"
          ? paletteFromPreset(paleta)
          : { primary: brandColor, secondary: content.corSecundaria };
      const theme = getBackgroundTheme(backgroundTheme);
      const resolvedBgUrl =
        backgroundUrl ||
        (theme.kind === "photo" ? theme.imageUrl || "" : "");

      const catalogo = draftsToCatalog(items);
      const conteudo_json: ConteudoSite = {
        ...content,
        headline: nome.trim() || site.nome_empresa,
        subheadline: slogan.trim(),
        horarioFuncionamento: horario.trim() || content.horarioFuncionamento,
        pedido_minimo: parsePriceInput(pedidoMinimo),
        paletaPreset: paleta === "custom" ? "custom" : paleta,
        corPrimaria: colors.primary,
        corSecundaria: colors.secondary,
        corFundo: theme.wash,
        catalogo,
        hero_photo_url: bannerPreview.startsWith("blob:")
          ? content.hero_photo_url
          : bannerPreview,
        hero_video_url: heroVideoUrl.trim(),
        background_theme: backgroundTheme,
        background_url: resolvedBgUrl,
        previa_slug: content.previa_slug || routeSlug,
        is_previa: true,
        nicho: content.nicho,
      };

      const form = new FormData();
      form.set("nome_empresa", nome.trim() || site.nome_empresa);
      form.set("whatsapp", whatsapp.trim());
      form.set("cidade", cidade.trim() || site.cidade || "");
      form.set("conteudo_json", JSON.stringify(conteudo_json));
      form.set("catalogo", JSON.stringify(catalogo));
      form.set(
        "imagens_urls",
        JSON.stringify(
          (site.imagens_urls || []).filter((u) => !u.startsWith("blob:")),
        ),
      );
      if (logoFile) form.append("logo", logoFile);
      if (bannerFile) form.append("banner", bannerFile);
      items.forEach((item, index) => {
        if (item.photoFile) {
          form.append(`catalogoImagem_${index}`, item.photoFile);
        }
      });

      const res = await fetch(
        `/api/previa/${encodeURIComponent(routeSlug)}`,
        { method: "PATCH", body: form },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        toast?: string;
        site?: SiteRecord;
        error?: string;
      };
      if (!res.ok || !data.site) {
        throw new Error(
          data.error || "Não foi possível salvar. Tente de novo.",
        );
      }
      onSaved(data.site);
      setToast(data.toast || "✓ Alterações salvas na sua prévia");
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar a prévia.",
      );
    } finally {
      setSaving(false);
    }
  }

  const isBeauty =
    /beleza|salao|salão|nails|estetica|estética|spa|barbearia/.test(
      String(nicho).toLowerCase(),
    );

  return (
    <>
      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
          <div className="pointer-events-auto rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[13px] font-semibold text-emerald-900 shadow-lg">
            {toast}
          </div>
        </div>
      ) : null}

      {open ? (
        <div
          className={`fixed inset-0 z-[80] flex ${
            fullPanel ? "items-stretch justify-center p-0 sm:p-4" : "justify-end"
          }`}
          role="dialog"
          aria-modal="true"
          aria-label="Estúdio de personalização ao vivo"
        >
          <button
            type="button"
            aria-label="Fechar editor"
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
            onClick={() => onOpenChange(false)}
          />
          <aside
            className={`relative flex h-full w-full flex-col bg-white shadow-2xl ${
              fullPanel
                ? "max-w-3xl sm:max-h-[min(96dvh,920px)] sm:rounded-2xl sm:border sm:border-zinc-200"
                : "max-w-lg"
            }`}
          >
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                  Estúdio ao vivo
                </p>
                <h2 className="text-[16px] font-semibold text-[#18181B]">
                  Personalizar loja completa
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="inline-flex size-9 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="flex gap-1 overflow-x-auto border-b border-zinc-100 px-3 py-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    tab === t.id
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-50 text-zinc-600"
                  }`}
                >
                  {t.id === "cardapio" && isBeauty ? "Serviços" : t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {tab === "identidade" ? (
                <>
                  <section className="space-y-3">
                    <h3 className="text-[13px] font-semibold text-zinc-900">
                      Identidade & capa
                    </h3>
                    <label className="block text-[12px] font-medium text-zinc-500">
                      Nome da loja
                      <input
                        value={nome}
                        onChange={(e) => {
                          setNome(e.target.value);
                          emitLive({
                            site: { nome_empresa: e.target.value },
                            content: { headline: e.target.value },
                          });
                        }}
                        className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                      />
                    </label>
                    <label className="block text-[12px] font-medium text-zinc-500">
                      Slogan / descrição
                      <textarea
                        value={slogan}
                        onChange={(e) => {
                          setSlogan(e.target.value);
                          emitLive({ content: { subheadline: e.target.value } });
                        }}
                        rows={2}
                        className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block text-[12px] font-medium text-zinc-500">
                        Horário
                        <input
                          value={horario}
                          onChange={(e) => {
                            setHorario(e.target.value);
                            emitLive({
                              content: {
                                horarioFuncionamento: e.target.value,
                              },
                            });
                          }}
                          placeholder="Seg–Sáb · 11h–23h"
                          className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-400"
                        />
                      </label>
                      <label className="block text-[12px] font-medium text-zinc-500">
                        Pedido mínimo (R$)
                        <input
                          value={pedidoMinimo}
                          onChange={(e) => {
                            setPedidoMinimo(e.target.value);
                            emitLive({
                              content: {
                                pedido_minimo: parsePriceInput(e.target.value),
                              },
                            });
                          }}
                          inputMode="decimal"
                          placeholder="0 = sem mínimo"
                          className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-400"
                        />
                      </label>
                    </div>
                    <label className="block text-[12px] font-medium text-zinc-500">
                      WhatsApp
                      <input
                        value={whatsapp}
                        onChange={(e) => {
                          setWhatsapp(e.target.value);
                          emitLive({ site: { whatsapp: e.target.value } });
                        }}
                        inputMode="tel"
                        placeholder="11999999999"
                        className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                      />
                    </label>
                    <label className="block text-[12px] font-medium text-zinc-500">
                      Cidade
                      <input
                        value={cidade}
                        onChange={(e) => {
                          setCidade(e.target.value);
                          emitLive({ site: { cidade: e.target.value } });
                        }}
                        placeholder="Ex.: Campinas, SP"
                        autoComplete="address-level2"
                        className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                      />
                    </label>
                    <label className="flex items-center gap-3 text-[12px] font-medium text-zinc-500">
                      Cor da marca
                      <input
                        type="color"
                        value={brandColor}
                        onChange={(e) => {
                          setBrandColor(e.target.value);
                          setPaleta("custom");
                          emitLive({
                            content: {
                              corPrimaria: e.target.value,
                              paletaPreset: "custom",
                            },
                          });
                        }}
                        className="size-10 cursor-pointer rounded-full border border-zinc-200"
                      />
                      <span className="font-mono text-[11px] text-zinc-400">
                        {brandColor}
                      </span>
                    </label>
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-[13px] font-semibold text-zinc-900">
                      Cor principal (paletas)
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      {PALETAS_ALTA_CONVERSAO.map((p) => {
                        const active = paleta === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setPaleta(p.id);
                              setBrandColor(p.primary);
                              emitLive({
                                content: {
                                  paletaPreset: p.id,
                                  corPrimaria: p.primary,
                                  corSecundaria: p.secondary,
                                },
                              });
                            }}
                            className={`rounded-xl border px-3 py-2.5 text-left transition ${
                              active
                                ? "border-zinc-900 bg-white shadow-sm"
                                : "border-zinc-200 bg-zinc-50 hover:border-zinc-300"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span
                                className="size-6 rounded-full border-2 border-white shadow-sm"
                                style={{ background: p.primary }}
                              />
                              <span className="text-[12px] font-semibold text-zinc-900">
                                {p.title.split(" ")[0]}
                              </span>
                              {active ? (
                                <Check
                                  className="ml-auto size-3.5 text-zinc-900"
                                  aria-hidden
                                />
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-[13px] font-semibold text-zinc-900">
                      Logo e banner
                    </h3>
                    <label className="block text-[12px] font-medium text-zinc-500">
                      Vídeo / GIF do hero (cole mp4, webm ou gif)
                      <input
                        value={heroVideoUrl}
                        onChange={(e) => {
                          setHeroVideoUrl(e.target.value);
                          emitLive({
                            content: { hero_video_url: e.target.value },
                          });
                        }}
                        placeholder="https://…/banner.mp4"
                        className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="mb-1.5 text-[12px] font-medium text-zinc-500">
                          Logo
                        </p>
                        <button
                          type="button"
                          onClick={() => logoRef.current?.click()}
                          className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-zinc-50"
                        >
                          {logoPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={logoPreview}
                              alt="Logo"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="inline-flex flex-col items-center gap-1 text-zinc-400">
                              <ImagePlus className="size-5" aria-hidden />
                              <span className="text-[11px]">Enviar</span>
                            </span>
                          )}
                        </button>
                        <input
                          ref={logoRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            void onPickLogo(e.target.files?.[0] || null)
                          }
                        />
                      </div>
                      <div>
                        <p className="mb-1.5 text-[12px] font-medium text-zinc-500">
                          Banner / capa
                        </p>
                        <button
                          type="button"
                          onClick={() => bannerRef.current?.click()}
                          className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-zinc-50"
                        >
                          {bannerPreview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={bannerPreview}
                              alt="Banner"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="inline-flex flex-col items-center gap-1 text-zinc-400">
                              <ImagePlus className="size-5" aria-hidden />
                              <span className="text-[11px]">Enviar</span>
                            </span>
                          )}
                        </button>
                        <input
                          ref={bannerRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) =>
                            void onPickBanner(e.target.files?.[0] || null)
                          }
                        />
                      </div>
                    </div>
                    {bannerSuggestions.length > 0 ? (
                      <div>
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-400">
                          Sugestões 4K do nicho
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {bannerSuggestions.map((url) => {
                            const active = bannerPreview === url;
                            return (
                              <button
                                key={url}
                                type="button"
                                onClick={() => {
                                  setBannerFile(null);
                                  setBannerPreview(url);
                                  emitLive({
                                    content: { hero_photo_url: url },
                                  });
                                }}
                                className={`relative aspect-[4/3] overflow-hidden rounded-lg border ${
                                  active
                                    ? "border-zinc-900 ring-2 ring-zinc-900/20"
                                    : "border-zinc-200"
                                }`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={url}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </section>
                </>
              ) : null}

              {tab === "tema" ? (
                <section className="space-y-3">
                  <div>
                    <h3 className="text-[13px] font-semibold text-zinc-900">
                      🎨 Tema & Fundo da Página
                    </h3>
                    <p className="mt-1 text-[12px] leading-relaxed text-zinc-500">
                      Classic, Night, fundos fotográficos 4K do nicho e 4
                      animações leves. Cards usam overlay + glassmorphism.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {themeGallery.map((theme) => {
                      const active = backgroundTheme === theme.id;
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() => applyTheme(theme.id)}
                          className={`overflow-hidden rounded-2xl border text-left transition ${
                            active
                              ? "border-zinc-900 shadow-md ring-2 ring-zinc-900/15"
                              : "border-zinc-200 hover:border-zinc-300"
                          }`}
                        >
                          <div
                            className="aspect-[5/3] w-full"
                            style={{ background: theme.preview }}
                          />
                          <div className="space-y-0.5 px-2.5 py-2">
                            <p className="text-[12px] font-semibold text-zinc-900">
                              {theme.label}
                            </p>
                            <p className="line-clamp-2 text-[10px] leading-snug text-zinc-500">
                              {theme.blurb}
                            </p>
                            {theme.kind === "animated" ? (
                              <span className="inline-flex rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-800">
                                Animado
                              </span>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {tab === "cardapio" ? (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[13px] font-semibold text-zinc-900">
                      {isBeauty ? "Serviços" : "Cardápio"} · CRUD + IA Vision
                    </h3>
                    <button
                      type="button"
                      onClick={addItem}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-[12px] font-semibold text-zinc-800 hover:bg-zinc-50"
                    >
                      <Plus className="size-3.5" aria-hidden />
                      Add
                    </button>
                  </div>
                  <ul className="space-y-3">
                    {items.map((item, index) => (
                      <li
                        key={item.id}
                        className="rounded-2xl border border-zinc-200/80 bg-[#FAFAFA] p-3"
                      >
                        <div className="flex gap-3">
                          <label className="relative flex size-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-white">
                            {item.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.photoUrl}
                                alt=""
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  const img = e.currentTarget;
                                  img.style.display = "none";
                                }}
                              />
                            ) : (
                              <ImagePlus
                                className="size-4 text-zinc-400"
                                aria-hidden
                              />
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                void onPickItemPhoto(
                                  index,
                                  e.target.files?.[0] || null,
                                )
                              }
                            />
                          </label>
                          <div className="min-w-0 flex-1 space-y-2">
                            <label className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                              Nome do item
                              <input
                                value={item.nome}
                                onChange={(e) =>
                                  setItems((prev) =>
                                    prev.map((row, i) =>
                                      i === index
                                        ? { ...row, nome: e.target.value }
                                        : row,
                                    ),
                                  )
                                }
                                placeholder="Ex.: Smash Burger Duplo"
                                className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] outline-none focus:border-zinc-400"
                              />
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <label className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                                Categoria
                                <input
                                  value={item.categoria}
                                  onChange={(e) =>
                                    setItems((prev) =>
                                      prev.map((row, i) =>
                                        i === index
                                          ? { ...row, categoria: e.target.value }
                                          : row,
                                      ),
                                    )
                                  }
                                  placeholder="Ex.: Burgers"
                                  className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] outline-none focus:border-zinc-400"
                                />
                              </label>
                              <label className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                                Preço (R$)
                                <input
                                  value={item.preco}
                                  onChange={(e) =>
                                    setItems((prev) =>
                                      prev.map((row, i) =>
                                        i === index
                                          ? { ...row, preco: e.target.value }
                                          : row,
                                      ),
                                    )
                                  }
                                  placeholder="29,90"
                                  inputMode="decimal"
                                  className="mt-1 h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] outline-none focus:border-zinc-400"
                                />
                              </label>
                            </div>
                            <label className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">
                              Descrição
                              <textarea
                                value={item.descricao}
                                onChange={(e) =>
                                  setItems((prev) =>
                                    prev.map((row, i) =>
                                      i === index
                                        ? { ...row, descricao: e.target.value }
                                        : row,
                                    ),
                                  )
                                }
                                rows={2}
                                placeholder="Ingredientes e detalhes que vendem"
                                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-[13px] outline-none focus:border-zinc-400"
                              />
                            </label>
                            {iaAnalyzingIndex === index ? (
                              <p className="text-[11px] font-medium text-amber-700">
                                {IA_ANALISANDO_LABEL}
                              </p>
                            ) : null}
                            <button
                              type="button"
                              disabled={
                                iaAnalyzingIndex === index ||
                                (!item.photoUrl && !item.photoFile)
                              }
                              onClick={() => void onGerarNomeLegenda(index)}
                              className="inline-flex w-full items-center justify-center rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                            >
                              {IA_GERAR_BOTAO_LABEL}
                            </button>
                            <p className="text-[11px] font-medium text-zinc-400">
                              Toque na miniatura — IA Vision preenche nome e
                              legenda
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-600"
                            aria-label="Remover item"
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="border-t border-zinc-200/80 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[14px] font-semibold text-white transition hover:bg-black disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2
                      className="size-4 animate-spin"
                      aria-hidden
                    />
                    Salvando…
                  </>
                ) : (
                  "Salvar alterações na prévia"
                )}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

/** Demo-only studio: live try without persist + CTA to create account. */
export type DemoStudioState = {
  storeName: string;
  slogan: string;
  horario: string;
  pedidoMinimo: string;
  whatsapp: string;
  brandColor: string;
  logoPreview: string;
  bannerPreview: string;
  backgroundTheme: string;
  backgroundUrl: string;
  items: Array<{
    id: string;
    label: string;
    descricao: string;
    preco: number;
    categoria: string;
    photoUrl: string;
    destaque: boolean;
    badge?: string;
  }>;
};

type DemoStudioProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nicho: string;
  nicheLabel: string;
  state: DemoStudioState;
  onChange: (next: DemoStudioState) => void;
  createAccountHref?: string;
};

export function DemoLiveStudio({
  open,
  onOpenChange,
  nicho,
  nicheLabel,
  state,
  onChange,
  createAccountHref = "/#criar",
}: DemoStudioProps) {
  const [tab, setTab] = useState<StudioTab>("identidade");
  const bannerRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const themeGallery = useMemo(() => {
    const suggested = themesForNiche(nicho);
    const ids = new Set(suggested.map((t) => t.id));
    const rest = BACKGROUND_THEMES.filter((t) => !ids.has(t.id));
    return [...suggested, ...rest];
  }, [nicho]);
  const bannerSuggestions = useMemo(() => {
    const pack = getNichePhotoPack(nicho);
    const urls = [
      pack.heroUrl,
      ...pack.items.slice(0, 5).map((i) => i.photoUrl),
    ].filter(Boolean);
    return Array.from(new Set(urls)).slice(0, 6);
  }, [nicho]);

  if (!open) return null;

  function patch(partial: Partial<DemoStudioState>) {
    onChange({ ...state, ...partial });
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Estúdio de personalização ao vivo (demo)"
    >
      <button
        type="button"
        aria-label="Fechar"
        className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
        onClick={() => onOpenChange(false)}
      />
      <aside className="relative flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-3.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-600">
              Demo ao vivo · {nicheLabel}
            </p>
            <h2 className="text-[16px] font-semibold text-[#18181B]">
              Estúdio de personalização
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex size-9 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-zinc-100 px-3 py-2">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-zinc-900 text-white"
                  : "bg-zinc-50 text-zinc-600"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <p className="rounded-xl border border-amber-200/80 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-950">
            Experimente tudo ao vivo nesta demo. Para publicar de verdade, crie
            sua conta.
          </p>

          {tab === "identidade" ? (
            <div className="space-y-3">
              <label className="block text-[12px] font-medium text-zinc-500">
                Nome
                <input
                  value={state.storeName}
                  onChange={(e) => patch({ storeName: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-[14px] outline-none focus:border-zinc-400"
                />
              </label>
              <label className="block text-[12px] font-medium text-zinc-500">
                Slogan
                <input
                  value={state.slogan}
                  onChange={(e) => patch({ slogan: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-[14px] outline-none focus:border-zinc-400"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[12px] font-medium text-zinc-500">
                  Horário
                  <input
                    value={state.horario}
                    onChange={(e) => patch({ horario: e.target.value })}
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-[13px] outline-none focus:border-zinc-400"
                  />
                </label>
                <label className="block text-[12px] font-medium text-zinc-500">
                  Pedido mín. (R$)
                  <input
                    value={state.pedidoMinimo}
                    onChange={(e) => patch({ pedidoMinimo: e.target.value })}
                    inputMode="decimal"
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-[13px] outline-none focus:border-zinc-400"
                  />
                </label>
              </div>
              <label className="block text-[12px] font-medium text-zinc-500">
                WhatsApp
                <input
                  value={state.whatsapp}
                  onChange={(e) => patch({ whatsapp: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-200 px-3 text-[14px] outline-none focus:border-zinc-400"
                />
              </label>
              <label className="flex items-center gap-3 text-[12px] font-medium text-zinc-500">
                Cor da marca
                <input
                  type="color"
                  value={state.brandColor}
                  onChange={(e) => patch({ brandColor: e.target.value })}
                  className="size-10 cursor-pointer rounded-full border border-zinc-200"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => logoRef.current?.click()}
                  className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-zinc-50"
                >
                  {state.logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={state.logoPreview}
                      alt="Logo"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] text-zinc-400">Logo</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => bannerRef.current?.click()}
                  className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-zinc-50"
                >
                  {state.bannerPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={state.bannerPreview}
                      alt="Banner"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] text-zinc-400">Banner</span>
                  )}
                </button>
              </div>
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  patch({ logoPreview: URL.createObjectURL(f) });
                }}
              />
              <input
                ref={bannerRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  patch({ bannerPreview: URL.createObjectURL(f) });
                }}
              />
              <div className="grid grid-cols-3 gap-2">
                {bannerSuggestions.map((url) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => patch({ bannerPreview: url })}
                    className="aspect-[4/3] overflow-hidden rounded-lg border border-zinc-200"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {tab === "tema" ? (
            <div className="grid grid-cols-2 gap-2.5">
              {themeGallery.map((theme) => {
                const active = state.backgroundTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() =>
                      patch({
                        backgroundTheme: theme.id,
                        backgroundUrl:
                          theme.kind === "photo" ? theme.imageUrl || "" : "",
                      })
                    }
                    className={`overflow-hidden rounded-2xl border text-left ${
                      active
                        ? "border-zinc-900 ring-2 ring-zinc-900/15"
                        : "border-zinc-200"
                    }`}
                  >
                    <div
                      className="aspect-[5/3]"
                      style={{ background: theme.preview }}
                    />
                    <div className="px-2 py-1.5">
                      <p className="text-[11px] font-semibold">{theme.label}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {tab === "cardapio" ? (
            <ul className="space-y-3">
              {state.items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3"
                >
                  <div className="flex gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.photoUrl}
                      alt=""
                      className="size-14 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        value={item.label}
                        onChange={(e) =>
                          patch({
                            items: state.items.map((row) =>
                              row.id === item.id
                                ? { ...row, label: e.target.value }
                                : row,
                            ),
                          })
                        }
                        className="h-9 w-full rounded-lg border border-zinc-200 px-2 text-[13px] font-semibold"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={item.preco}
                        onChange={(e) =>
                          patch({
                            items: state.items.map((row) =>
                              row.id === item.id
                                ? {
                                    ...row,
                                    preco:
                                      Number.parseFloat(e.target.value) || 0,
                                  }
                                : row,
                            ),
                          })
                        }
                        className="h-9 w-full rounded-lg border border-zinc-200 px-2 text-[13px]"
                      />
                    </div>
                  </div>
                </li>
              ))}
              <button
                type="button"
                onClick={() =>
                  patch({
                    items: [
                      ...state.items,
                      {
                        id: `demo-${Date.now()}`,
                        label: "Novo item",
                        descricao: "Descrição do item",
                        preco: 19.9,
                        categoria: "Geral",
                        photoUrl: bannerSuggestions[0] || "",
                        destaque: false,
                      },
                    ],
                  })
                }
                className="inline-flex h-10 w-full items-center justify-center gap-1 rounded-xl border border-zinc-200 text-[13px] font-semibold"
              >
                <Plus className="size-3.5" aria-hidden />
                Adicionar item
              </button>
            </ul>
          ) : null}
        </div>

        <div className="space-y-2 border-t border-zinc-200/80 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Link
            href={createAccountHref}
            className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#18181B] text-[14px] font-semibold text-white hover:bg-black"
          >
            Criar conta e publicar esta loja
          </Link>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-200 text-[13px] font-semibold text-zinc-700"
          >
            Continuar testando
          </button>
        </div>
      </aside>
    </div>
  );
}

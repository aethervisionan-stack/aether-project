"use client";

import { CategoryOrganizer } from "@/components/saas/CategoryOrganizer";
import { ImportarCardapioStudio } from "@/components/saas/ImportarCardapioButton";
import { compressImageFile } from "@/lib/saas/compress-image";
import {
  parsePriceInput,
  slugId,
  tipoSiteFromModo,
  type CatalogoProduto,
  type ManualCatalogDraft,
} from "@/lib/saas/commerce";
import {
  catalogoFromImport,
  fotosRecortadasFromImport,
  type CardapioImportado,
} from "@/lib/saas/cardapio-importado";
import {
  ESTILOS_VISUAIS,
  estiloToArquitetura,
  estiloToTemplateLoja,
  type EstiloVisual,
} from "@/lib/saas/estilo-visual";
import {
  getBackgroundTheme,
  type BackgroundTheme,
  type BackgroundThemeId,
} from "@/lib/saas/background-themes";
import { BackgroundThemeGallery } from "@/components/saas/storefront/BackgroundThemeGallery";
import {
  paletteFromPreset,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import { AjudaLabel } from "@/components/saas/AjudaTooltip";
import { ConversionPalettes } from "@/components/saas/ConversionPalettes";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { getNichePhotoPack } from "@/lib/saas/niche-photos";
import { Check, ImagePlus, Loader2, Palette, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

export type EditStudioTab = "visual" | "textos" | "catalogo" | "fotos";

type Props = {
  site: SiteRecord;
  content: ConteudoSite;
  onChange: (next: Partial<ConteudoSite>) => void;
  onSiteMetaChange?: (patch: Partial<SiteRecord>) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaved?: (site: SiteRecord) => void;
  /** Open Edit Studio on a specific tab (painel shortcuts). */
  initialTab?: EditStudioTab;
  /** Painel draws its own launcher so this one does not cover the mobile menu. */
  hideLauncher?: boolean;
  /** Render the editor in the page flow instead of a modal drawer. */
  embedded?: boolean;
};

const TABS: { id: EditStudioTab; label: string }[] = [
  { id: "visual", label: "Visual" },
  { id: "textos", label: "Textos" },
  { id: "catalogo", label: "Cardápio" },
  { id: "fotos", label: "Fotos" },
];

export function PersonalizarVisual({
  site,
  content,
  onChange,
  onSiteMetaChange,
  open: openProp,
  onOpenChange,
  onSaved,
  initialTab = "visual",
  hideLauncher = false,
  embedded = false,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = (v: boolean) => {
    onOpenChange?.(v);
    if (openProp === undefined) setInternalOpen(v);
  };
  const [tab, setTab] = useState<EditStudioTab>(initialTab);

  useEffect(() => {
    if (open && initialTab) setTab(initialTab);
  }, [open, initialTab]);
  const [custom, setCustom] = useState(content.corPrimaria);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const autosaveTimer = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);

  const bannerSuggestions = useMemo(() => {
    const pack = getNichePhotoPack(content.nicho || site.estilo || "");
    const urls = [
      pack.heroUrl,
      ...pack.items.slice(0, 5).map((i) => i.photoUrl),
    ].filter(Boolean);
    return Array.from(new Set(urls)).slice(0, 6);
  }, [content.nicho, site.estilo]);

  useEffect(() => {
    setCustom(content.corPrimaria);
  }, [content.corPrimaria]);

  function markDirty(partial: Partial<ConteudoSite>) {
    onChange(partial);
    setDirty(true);
    setSavedAt(null);
  }

  async function persist(
    opts?: {
      silent?: boolean;
      conteudo?: ConteudoSite;
      nomeEmpresa?: string;
      catalogoFotos?: Array<File | null>;
      /** null clears a pending file so a gallery URL is not overwritten. */
      backgroundFile?: File | null;
    },
  ): Promise<SiteRecord | null> {
    const payload = opts?.conteudo ?? content;
    const fotos = opts?.catalogoFotos || [];
    const hasFotos = fotos.some((file) => file instanceof File);
    const pendingBackground =
      opts && "backgroundFile" in opts ? opts.backgroundFile : backgroundFile;
    setSaving(true);
    setError(null);
    try {
      const res = hasFotos || pendingBackground
        ? await fetch("/api/update-site", {
            method: "POST",
            body: (() => {
              const form = new FormData();
              form.set("id", site.id);
              form.set("conteudo_json", JSON.stringify(payload));
              form.set("imagens_urls", JSON.stringify(site.imagens_urls || []));
              form.set("nome_empresa", opts?.nomeEmpresa ?? site.nome_empresa);
              form.set("whatsapp", site.whatsapp);
              form.set("cidade", site.cidade);
              fotos.forEach((file, index) => {
                if (file) form.append(`catalogoImagem_${index}`, file);
              });
              if (pendingBackground) form.append("background", pendingBackground);
              return form;
            })(),
          })
        : await fetch("/api/update-site", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              id: site.id,
              conteudo_json: payload,
              imagens_urls: site.imagens_urls,
              nome_empresa: opts?.nomeEmpresa ?? site.nome_empresa,
              whatsapp: site.whatsapp,
              cidade: site.cidade,
            }),
          });
      const data = (await res.json()) as {
        site?: SiteRecord;
        error?: string;
      };
      if (!res.ok || !data.site) {
        throw new Error(
          data.error || "Não foi possível salvar. Tente de novo.",
        );
      }
      onSaved?.(data.site);
      if (pendingBackground) setBackgroundFile(null);
      setDirty(false);
      setSavedAt(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
      if (opts?.backgroundFile !== undefined || pendingBackground) {
        setFundoNotice("✅ Fundo 4K salvo e fixado na vitrine!");
      }
      if (!opts?.silent) {
        /* toast via savedAt badge */
      }
      return data.site;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar");
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function applyCatalogDiscount(
    percentOff: 17 | 10 | 5,
    label: string,
  ) {
    if (!content.catalogo.length) {
      setError("Não há itens no cardápio para aplicar o desconto.");
      return;
    }
    const ok = window.confirm(
      `${label}\n\nRecalcular todos os preços atuais com −${percentOff}% e salvar no ar?`,
    );
    if (!ok) return;

    const factor = 1 - percentOff / 100;
    const nextCatalog = content.catalogo.map((item) => ({
      ...item,
      preco: Math.max(0, Math.round(item.preco * factor * 100) / 100),
    }));
    const nextContent: ConteudoSite = {
      ...content,
      catalogo: nextCatalog,
    };
    setLocalDrafts(catalogToDrafts(nextCatalog));
    onChange({ catalogo: nextCatalog });
    setDirty(true);
    setSavedAt(null);
    await persist({ conteudo: nextContent });
  }

  async function applyImportedMenu(
    menu: CardapioImportado,
    mode: "replace" | "append",
  ) {
    const added = catalogoFromImport(menu);
    const previewAdded = catalogoFromImport(menu, { preview: true });
    if (!added.length) {
      throw new Error("Nenhum item veio nessa leitura.");
    }
    const importedCats = added.map((item) => item.categoria || "Geral");
    const cats =
      mode === "replace"
        ? Array.from(new Set(importedCats))
        : Array.from(
            new Set([...(content.categoriasOrdem || []), ...importedCats]),
          );
    const nextNome =
      menu.nomeLoja && !site.nome_empresa.trim() ? menu.nomeLoja : site.nome_empresa;
    const merged = mode === "replace" ? added : [...content.catalogo, ...added];
    const previewMerged =
      mode === "replace" ? previewAdded : [...content.catalogo, ...previewAdded];
    const fotos = fotosRecortadasFromImport(menu);
    const catalogoFotos =
      mode === "replace"
        ? fotos
        : [...content.catalogo.map(() => null), ...fotos];
    const nextContent: ConteudoSite = {
      ...content,
      catalogo: merged,
      categoriasOrdem: cats,
    };
    if (autosaveTimer.current) {
      window.clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    onChange({ catalogo: previewMerged, categoriasOrdem: cats });
    syncOrganizerFromContent(previewMerged, cats);
    const saved = await persist({
      conteudo: nextContent,
      nomeEmpresa: nextNome,
      catalogoFotos,
    });
    if (!saved) {
      onChange({ catalogo: content.catalogo, categoriasOrdem: content.categoriasOrdem });
      syncOrganizerFromContent(content.catalogo, content.categoriasOrdem || []);
      throw new Error("Não foi possível salvar o cardápio.");
    }
    const savedCatalog = saved.conteudo_json?.catalogo?.length
      ? saved.conteudo_json.catalogo
      : merged;
    onChange({ catalogo: savedCatalog, categoriasOrdem: cats });
    syncOrganizerFromContent(savedCatalog, cats);
    if (nextNome !== site.nome_empresa) {
      onSiteMetaChange?.({ nome_empresa: nextNome });
    }
  }

  // Autosave when dirty
  useEffect(() => {
    if (!dirty || !open || saving) return;
    if (String(content.background_url || "").startsWith("blob:")) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => {
      void persist({ silent: true });
    }, 1600);
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, content, site.imagens_urls, site.nome_empresa, site.whatsapp, site.cidade, open, saving]);

  async function uploadBanner(file: File | null) {
    if (!file) return;
    setSaving(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1600 });
      const form = new FormData();
      form.set("id", site.id);
      form.set(
        "conteudo_json",
        JSON.stringify({
          ...content,
          hero_photo_url: content.hero_photo_url,
        }),
      );
      form.set("imagens_urls", JSON.stringify(site.imagens_urls || []));
      form.append("banner", compressed);
      const res = await fetch("/api/update-site", { method: "POST", body: form });
      const data = (await res.json()) as { site?: SiteRecord; error?: string };
      if (!res.ok || !data.site) {
        throw new Error(
          data.error || "Não foi possível enviar o banner. Tente de novo.",
        );
      }
      onSaved?.(data.site);
      if (data.site.conteudo_json) {
        onChange(data.site.conteudo_json as ConteudoSite);
      }
      if (Array.isArray(data.site.imagens_urls)) {
        onSiteMetaChange?.({ imagens_urls: data.site.imagens_urls });
      }
      setDirty(false);
      setSavedAt(
        new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar o banner.",
      );
    } finally {
      setSaving(false);
    }
  }

  function applyBannerUrl(url: string) {
    markDirty({ hero_photo_url: url });
  }

  async function uploadGallery(files: FileList | null) {
    if (!files?.length) return;
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("id", site.id);
      form.set("conteudo_json", JSON.stringify(content));
      form.set("imagens_urls", JSON.stringify(site.imagens_urls || []));
      form.set("nome_empresa", site.nome_empresa);
      form.set("whatsapp", site.whatsapp);
      form.set("cidade", site.cidade);
      for (const raw of Array.from(files).slice(0, 5)) {
        form.append("imagens", await compressImageFile(raw));
      }
      const res = await fetch("/api/update-site", { method: "POST", body: form });
      const data = (await res.json()) as { site?: SiteRecord; error?: string };
      if (!res.ok || !data.site) {
        throw new Error(
          data.error || "Não foi possível enviar as fotos. Tente de novo.",
        );
      }
      onSaved?.(data.site);
      setDirty(false);
      setSavedAt(
        new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar as fotos.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function uploadCatalogPhoto(index: number, file: File) {
    setSaving(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("id", site.id);
      form.set("conteudo_json", JSON.stringify(content));
      form.set("imagens_urls", JSON.stringify(site.imagens_urls || []));
      form.append(
        `catalogoImagem_${index}`,
        await compressImageFile(file, { maxWidth: 800 }),
      );
      const res = await fetch("/api/update-site", { method: "POST", body: form });
      const data = (await res.json()) as { site?: SiteRecord; error?: string };
      if (!res.ok || !data.site) {
        throw new Error(
          data.error ||
            "Não foi possível enviar a foto do produto. Tente de novo.",
        );
      }
      onSaved?.(data.site);
      if (data.site.conteudo_json) {
        onChange(data.site.conteudo_json as ConteudoSite);
      }
      setDirty(false);
      setSavedAt(
        new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar a foto do produto.",
      );
    } finally {
      setSaving(false);
    }
  }

  function applyEstilo(estiloVisual: EstiloVisual) {
    const hints: Record<
      EstiloVisual,
      { primary: string; secondary: string }
    > = {
      delivery_comercial: { primary: "#ea580c", secondary: "#9a3412" },
      moderno_clean: { primary: "#0f172a", secondary: "#64748b" },
      gourmet_dark: { primary: "#d4a017", secondary: "#1c1917" },
    };
    const h = hints[estiloVisual];
    markDirty({
      estiloVisual,
      templateLoja: estiloToTemplateLoja(estiloVisual),
      arquitetura: estiloToArquitetura(estiloVisual),
      corPrimaria: h.primary,
      corSecundaria: h.secondary,
      paletaPreset: "custom",
    });
    setCustom(h.primary);
  }

  const [backgroundFile, setBackgroundFile] = useState<File | null>(null);
  const [fundoNotice, setFundoNotice] = useState<string | null>(null);
  const [localDrafts, setLocalDrafts] = useState<ManualCatalogDraft[]>([]);
  const [localCats, setLocalCats] = useState<string[]>([]);

  function applyBackgroundTheme(themeOrId: BackgroundTheme | BackgroundThemeId) {
    const theme =
      typeof themeOrId === "string"
        ? getBackgroundTheme(themeOrId)
        : themeOrId;
    const url =
      theme.kind === "video"
        ? theme.videoUrl || ""
        : theme.kind === "photo"
          ? theme.imageUrl || ""
          : "";
    const motion = theme.kind === "video" && Boolean(url);
    const next: ConteudoSite = {
      ...content,
      background_theme: theme.id,
      background_url: url,
      background_video_url: motion ? url : "",
      background_type: motion ? "video" : url ? "photo" : "",
      corFundo: theme.wash,
    };
    setBackgroundFile(null);
    setFundoNotice(null);
    onChange(next);
    setDirty(true);
    setSavedAt(null);
    void persist({ conteudo: next, backgroundFile: null, silent: true });
  }

  function applyCustomBackground(file: File, objectUrl: string) {
    const next: ConteudoSite = {
      ...content,
      background_theme: "custom_upload",
      background_url: objectUrl,
      background_video_url: "",
      background_type: "photo",
    };
    setBackgroundFile(file);
    setFundoNotice(null);
    onChange(next);
    setDirty(true);
    setSavedAt(null);
    void persist({ conteudo: next, backgroundFile: file, silent: true });
  }

  function applyCustomGif(file: File, objectUrl: string) {
    const isVideo =
      file.type.startsWith("video/") || /\.mp4$/i.test(file.name);
    const next: ConteudoSite = {
      ...content,
      background_theme: isVideo ? "custom_gif_video" : "custom_gif",
      background_url: objectUrl,
      background_video_url: "",
      background_type: isVideo || /\.gif$/i.test(file.name) ? "video" : "photo",
    };
    setBackgroundFile(file);
    setFundoNotice(null);
    onChange(next);
    setDirty(true);
    setSavedAt(null);
    void persist({ conteudo: next, backgroundFile: file, silent: true });
  }

  function catalogToDrafts(catalog: CatalogoProduto[]): ManualCatalogDraft[] {
    return catalog.map((c) => ({
      nome: c.nome,
      preco: String(c.preco),
      categoria: c.categoria,
      descricao: c.descricao,
      pausado: Boolean(c.pausado),
      imagemPreviewUrl: c.imagemUrl,
      imagemFile: null,
      complementos_grupos: c.complementos_grupos,
    }));
  }

  function syncOrganizerFromContent(catalog: CatalogoProduto[], cats: string[]) {
    setLocalDrafts(catalogToDrafts(catalog));
    setLocalCats(
      cats.length
        ? cats
        : Array.from(
            new Set(catalog.map((c) => c.categoria || "Geral")),
          ),
    );
  }

  useEffect(() => {
    if (tab !== "catalogo") return;
    syncOrganizerFromContent(content.catalogo, content.categoriasOrdem);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, site.id]);

  function draftsToCatalog(
    drafts: ManualCatalogDraft[],
    previous: CatalogoProduto[],
  ): CatalogoProduto[] {
    const used = new Set<string>();
    return drafts.map((d, i) => {
      const nameKey = d.nome.trim().toLowerCase();
      const byName = previous.find(
        (c) =>
          !used.has(c.id) &&
          c.categoria === d.categoria &&
          c.nome.trim().toLowerCase() === nameKey &&
          Boolean(nameKey),
      );
      const bySlot =
        !byName && previous[i] && !used.has(previous[i].id)
          ? previous[i]
          : undefined;
      const matched = byName || bySlot;
      if (matched) used.add(matched.id);
      return {
        id: matched?.id || slugId("edit", d.nome || "item", i),
        nome: d.nome.trim() || "Novo item",
        descricao: d.descricao.trim(),
        preco: parsePriceInput(d.preco),
        categoria: d.categoria.trim() || "Geral",
        destaque: matched?.destaque ?? i < 2,
        imagemUrl: d.imagemPreviewUrl || matched?.imagemUrl,
        ...(byName?.adicionais?.length ? { adicionais: byName.adicionais } : {}),
        ...(Array.isArray(d.complementos_grupos)
          ? { complementos_grupos: d.complementos_grupos }
          : byName?.complementos_grupos?.length
            ? { complementos_grupos: byName.complementos_grupos }
            : {}),
        ...(d.pausado ? { pausado: true } : {}),
      };
    });
  }

  function applyCatalogDrafts(drafts: ManualCatalogDraft[]) {
    setLocalDrafts(drafts);
    const next = draftsToCatalog(drafts, content.catalogo);
    markDirty({ catalogo: next });
    drafts.forEach((d, i) => {
      if (d.imagemFile instanceof File) {
        void uploadCatalogPhoto(i, d.imagemFile).then(() => {
          setLocalDrafts((prev) =>
            prev.map((row, idx) =>
              idx === i
                ? { ...row, imagemFile: null }
                : row,
            ),
          );
        });
      }
    });
  }

  return (
    <>
      {hideLauncher || embedded ? null : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-semibold text-zinc-950 shadow-sm"
        >
          <Palette className="size-4" aria-hidden />
          Personalizar e editar site
        </button>
      )}

      {open && (
        <div
          className={
            embedded
              ? "flex w-full flex-col"
              : "fixed inset-0 z-[85] flex items-end justify-center bg-slate-900/40 sm:items-stretch sm:justify-end"
          }
          role={embedded ? "region" : "dialog"}
          aria-modal={embedded ? undefined : true}
          aria-label="Estúdio de edição"
          onClick={() => {
            if (!embedded) setOpen(false);
          }}
        >
          <div
            className={
              embedded
                ? "flex w-full flex-col rounded-2xl border border-zinc-200 bg-white text-zinc-950"
                : "flex h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-zinc-300 bg-white text-zinc-950 shadow-sm sm:h-full sm:rounded-none sm:rounded-l-2xl"
            }
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-zinc-950">
                  Estúdio de edição
                </h2>
                <p className="text-xs font-semibold text-zinc-950">
                  {saving
                    ? "Salvando…"
                    : savedAt
                      ? "Alterações salvas no ar"
                      : dirty
                        ? "Alterações ainda não salvas"
                        : "Mudanças aparecem ao vivo"}
                </p>
              </div>
              {embedded ? null : (
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-slate-100 p-2"
                  aria-label="Fechar"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 py-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition ${
                    tab === t.id
                      ? "border-zinc-950 bg-zinc-950 font-bold text-white"
                      : "border-zinc-300 bg-white font-semibold text-zinc-950 hover:bg-zinc-100"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className={embedded ? "space-y-5 px-5 py-4" : "flex-1 space-y-5 overflow-y-auto px-5 py-4"}>
              {tab === "visual" && (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-950">
                      Alternar entre site e loja
                    </p>
                    {(["site", "loja"] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          markDirty({
                            modoPrincipal: mode,
                            tipoSite: tipoSiteFromModo(mode),
                            recursosVendas:
                              mode === "loja"
                                ? Array.from(
                                    new Set([
                                      ...content.recursosVendas.filter(
                                        (r) => r !== "loja",
                                      ),
                                      "loja" as const,
                                      "galeria_faq" as const,
                                    ]),
                                  )
                                : content.recursosVendas.filter(
                                    (r) => r !== "loja",
                                  ),
                          })
                        }
                        className={`w-full rounded-2xl border px-4 py-3 text-left ${
                          content.modoPrincipal === mode
                            ? "border-slate-900 shadow-sm"
                            : "border-slate-200/80 bg-slate-50"
                        }`}
                      >
                        <span className="font-semibold">
                          {mode === "site"
                            ? "Modo site (institucional)"
                            : "Modo loja (cardápio + Pix)"}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-950">
                      Estilo visual
                    </p>
                    <div className="space-y-2">
                      {ESTILOS_VISUAIS.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => applyEstilo(t.id)}
                          className={`w-full rounded-2xl border px-3 py-3 text-left text-sm ${
                            content.estiloVisual === t.id
                              ? "border-slate-900 shadow-sm"
                              : "border-slate-200/80 bg-slate-50"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{t.title}</span>
                            <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                              {t.badge}
                            </span>
                          </span>
                          <span className="mt-1 block text-xs text-zinc-950">
                            {t.blurb}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4">
                    <div>
                      <p className="text-[14px] font-semibold text-zinc-950">
                        Trocar o Banner da Loja
                      </p>
                      <p className="mt-1 text-[13px] leading-relaxed text-zinc-700">
                        Escolha um banner 4K do nicho ou envie o da sua
                        preferência (compressão automática).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => bannerRef.current?.click()}
                      className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white transition hover:border-zinc-900"
                    >
                      {content.hero_photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={content.hero_photo_url}
                          alt="Banner da loja"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-800">
                          <ImagePlus className="size-5" aria-hidden />
                          Enviar banner de capa
                        </span>
                      )}
                    </button>
                    <input
                      ref={bannerRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        void uploadBanner(e.target.files?.[0] || null);
                        e.target.value = "";
                      }}
                    />
                    {bannerSuggestions.length > 0 ? (
                      <div>
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-700">
                          Banners 4K do nicho
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {bannerSuggestions.map((url) => {
                            const active = content.hero_photo_url === url;
                            return (
                              <button
                                key={url}
                                type="button"
                                onClick={() => applyBannerUrl(url)}
                                className={`relative aspect-[4/3] overflow-hidden rounded-lg border ${
                                  active
                                    ? "border-slate-900 ring-2 ring-slate-900/20"
                                    : "border-slate-200"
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
                  </div>

                  <BackgroundThemeGallery
                    nicho={content.nicho}
                    dense
                    activeThemeId={
                      content.background_theme || "classic_light"
                    }
                    activeBackgroundUrl={content.background_url}
                    onSelectTheme={(theme) => applyBackgroundTheme(theme)}
                    onUploadBackground={applyCustomBackground}
                    onUploadGif={applyCustomGif}
                  />
                  {fundoNotice ? (
                    <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] font-semibold text-emerald-900">
                      {fundoNotice}
                    </p>
                  ) : null}

                  <ConversionPalettes
                    selected={content.paletaPreset}
                    primary={content.corPrimaria}
                    secondary={content.corSecundaria}
                    onSelect={(id) => {
                      const colors = paletteFromPreset(id);
                      setCustom(colors.primary);
                      markDirty({
                        paletaPreset: id,
                        corPrimaria: colors.primary,
                        corSecundaria: colors.secondary,
                        useLogoPalette: false,
                      });
                    }}
                  />

                  <details className="rounded-2xl border border-slate-200/80">
                    <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-slate-800 [&::-webkit-details-marker]:hidden">
                      Opções avançadas (logo e cores manuais)
                    </summary>
                    <div className="space-y-3 border-t border-slate-100 px-4 py-3">
                      <label className="flex items-start gap-3 text-sm">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={content.useLogoPalette}
                          onChange={(e) => {
                            if (e.target.checked) {
                              markDirty({
                                useLogoPalette: true,
                                paletaPreset: "custom",
                              });
                            } else {
                              const colors =
                                paletteFromPreset("vermelho_apetite");
                              setCustom(colors.primary);
                              markDirty({
                                useLogoPalette: false,
                                paletaPreset: "vermelho_apetite",
                                corPrimaria: colors.primary,
                                corSecundaria: colors.secondary,
                              });
                            }
                          }}
                        />
                        <span>
                          <span className="font-semibold text-zinc-950">
                            Preferir cores da logotipo
                          </span>
                          <span className="mt-0.5 block text-xs text-zinc-950">
                            Mantém a paleta extraída na criação do site.
                          </span>
                        </span>
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-2 text-xs text-zinc-950">
                          Primária
                          <input
                            type="color"
                            value={custom}
                            onChange={(e) => {
                              setCustom(e.target.value);
                              markDirty({
                                paletaPreset: "custom" as PaletaPreset,
                                corPrimaria: e.target.value,
                                useLogoPalette: false,
                              });
                            }}
                            className="size-9 cursor-pointer rounded-full border border-slate-200"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-zinc-950">
                          Secundária
                          <input
                            type="color"
                            value={content.corSecundaria}
                            onChange={(e) =>
                              markDirty({
                                paletaPreset: "custom" as PaletaPreset,
                                corSecundaria: e.target.value,
                                useLogoPalette: false,
                              })
                            }
                            className="size-9 cursor-pointer rounded-full border border-slate-200"
                          />
                        </label>
                      </div>
                    </div>
                  </details>
                </>
              )}

              {tab === "textos" && (
                <div className="space-y-3">
                  <Field label="Nome da empresa">
                    <input
                      value={site.nome_empresa}
                      onChange={(e) => {
                        onSiteMetaChange?.({ nome_empresa: e.target.value });
                        setDirty(true);
                      }}
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="WhatsApp">
                    <input
                      value={site.whatsapp}
                      onChange={(e) => {
                        onSiteMetaChange?.({ whatsapp: e.target.value });
                        setDirty(true);
                      }}
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Cidade">
                    <input
                      value={site.cidade}
                      onChange={(e) => {
                        onSiteMetaChange?.({ cidade: e.target.value });
                        setDirty(true);
                      }}
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Título principal">
                    <input
                      value={content.headline}
                      onChange={(e) => markDirty({ headline: e.target.value })}
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Subtítulo">
                    <textarea
                      value={content.subheadline}
                      onChange={(e) =>
                        markDirty({ subheadline: e.target.value })
                      }
                      className="wiz-input min-h-[72px]"
                    />
                  </Field>
                  <Field label="Sobre nós">
                    <textarea
                      value={content.sobreNos}
                      onChange={(e) => markDirty({ sobreNos: e.target.value })}
                      className="wiz-input min-h-[96px]"
                    />
                  </Field>
                  <Field label="Texto do botão (CTA)">
                    <input
                      value={content.ctaTexto}
                      onChange={(e) => markDirty({ ctaTexto: e.target.value })}
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Horário de funcionamento">
                    <input
                      value={content.horarioFuncionamento}
                      onChange={(e) =>
                        markDirty({ horarioFuncionamento: e.target.value })
                      }
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Pedido mínimo (R$)">
                    <input
                      value={
                        content.pedido_minimo > 0
                          ? String(content.pedido_minimo)
                          : ""
                      }
                      onChange={(e) =>
                        markDirty({
                          pedido_minimo: parsePriceInput(e.target.value),
                        })
                      }
                      inputMode="decimal"
                      placeholder="0 = sem mínimo"
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Endereço ou área de entrega">
                    <input
                      value={content.enderecoSugestao}
                      onChange={(e) =>
                        markDirty({ enderecoSugestao: e.target.value })
                      }
                      className="wiz-input"
                    />
                  </Field>
                  {content.modoPrincipal === "loja" && (
                    <Field
                      label={
                        <AjudaLabel texto={AJUDA.chavePixCarteira} light>
                          Chave Pix
                        </AjudaLabel>
                      }
                    >
                      <input
                        value={content.chavePix}
                        onChange={(e) =>
                          markDirty({ chavePix: e.target.value })
                        }
                        className="wiz-input"
                        placeholder="CPF, CNPJ, e-mail ou telefone"
                      />
                      <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-500">
                        Informe sua Chave Pix para receber o pagamento dos
                        pedidos direto na sua conta (0% de comissão).
                      </p>
                    </Field>
                  )}
                </div>
              )}

              {tab === "catalogo" && (
                <div className="space-y-3">
                  {content.modoPrincipal === "loja" ? (
                    <ImportarCardapioStudio
                      nicho={content.nicho || site.estilo || ""}
                      onApply={(menu, mode) => applyImportedMenu(menu, mode)}
                    />
                  ) : null}
                  {content.modoPrincipal !== "loja" ? (
                    <p className="rounded-2xl bg-slate-50 px-3 py-2 text-sm text-zinc-950">
                      O cardápio fica disponível no modo Loja.
                    </p>
                  ) : (
                    <>
                      <details className="rounded-2xl border border-slate-200/80 bg-[#F8F8FA]">
                        <summary className="cursor-pointer list-none px-3.5 py-3 text-[13px] font-semibold text-zinc-950 [&::-webkit-details-marker]:hidden">
                          Escada de desconto · −17% / −10% / −5%
                        </summary>
                        <div className="px-3.5 pb-3.5">
                        <p className="text-[12px] leading-relaxed text-zinc-950">
                          Recalcula a partir dos preços atuais e salva no painel.
                          Confirme antes de aplicar.
                        </p>
                        <div className="mt-3 flex flex-col gap-2">
                          <button
                            type="button"
                            disabled={saving || !content.catalogo.length}
                            onClick={() =>
                              void applyCatalogDiscount(
                                17,
                                "Aplicar -17% (Fase Conquista — 6 meses)",
                              )
                            }
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium text-zinc-950 transition hover:border-slate-300 disabled:opacity-50"
                          >
                            Aplicar -17% (Fase Conquista — 6 meses)
                          </button>
                          <button
                            type="button"
                            disabled={saving || !content.catalogo.length}
                            onClick={() =>
                              void applyCatalogDiscount(
                                10,
                                "Aplicar -10% (Margem Equilibrada)",
                              )
                            }
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium text-zinc-950 transition hover:border-slate-300 disabled:opacity-50"
                          >
                            Aplicar -10% (Margem Equilibrada)
                          </button>
                          <button
                            type="button"
                            disabled={saving || !content.catalogo.length}
                            onClick={() =>
                              void applyCatalogDiscount(
                                5,
                                "Aplicar -5% (Desconto Eterno)",
                              )
                            }
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium text-zinc-950 transition hover:border-slate-300 disabled:opacity-50"
                          >
                            Aplicar -5% (Desconto Eterno)
                          </button>
                        </div>
                        </div>
                      </details>
                      <CategoryOrganizer
                        categories={localCats}
                        onCategoriesChange={(cats) => {
                          setLocalCats(cats);
                          markDirty({ categoriasOrdem: cats });
                        }}
                        drafts={localDrafts}
                        onDraftsChange={applyCatalogDrafts}
                        disabled={saving}
                        nicho={content.nicho}
                      />
                    </>
                  )}
                </div>
              )}

              {tab === "fotos" && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-950">
                      Banner / capa da loja
                    </p>
                    <button
                      type="button"
                      onClick={() => bannerRef.current?.click()}
                      className="mt-2 relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white"
                    >
                      {content.hero_photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={content.hero_photo_url}
                          alt="Banner"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-[12px] font-medium text-zinc-950">
                          Trocar banner
                        </span>
                      )}
                    </button>
                    {bannerSuggestions.length > 0 ? (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {bannerSuggestions.map((url) => (
                          <button
                            key={`foto-banner-${url}`}
                            type="button"
                            onClick={() => applyBannerUrl(url)}
                            className={`aspect-[4/3] overflow-hidden rounded-lg border ${
                              content.hero_photo_url === url
                                ? "border-slate-900"
                                : "border-slate-200"
                            }`}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={url}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <p className="text-sm text-zinc-950">
                    A primeira imagem é a logo. Sem fotos, usamos um visual
                    elegante automático.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-sm font-semibold text-zinc-950"
                  >
                    Enviar fotos ou logo
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      void uploadGallery(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <ul className="grid grid-cols-3 gap-2">
                    {(site.imagens_urls || []).map((url, i) => (
                      <li
                        key={`${url.slice(0, 24)}-${i}`}
                        className="relative aspect-square overflow-hidden rounded-xl border border-slate-200"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={i === 0 ? "Logo" : `Foto ${i}`}
                          className="size-full object-cover"
                        />
                        <button
                          type="button"
                          className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"
                          onClick={() => {
                            const next = (site.imagens_urls || []).filter(
                              (_, idx) => idx !== i,
                            );
                            onSiteMetaChange?.({ imagens_urls: next });
                            setDirty(true);
                          }}
                          aria-label="Remover"
                        >
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 p-4">
              {error && (
                <p className="mb-2 text-xs text-red-600" role="alert">
                  {error}
                </p>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void persist()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" /> Salvando…
                  </>
                ) : (
                  <>
                    <Check className="size-4" /> Salvar alterações
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Field({
  label,
  children,
}: {
  label: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </span>
      {children}
    </label>
  );
}

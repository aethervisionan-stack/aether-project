"use client";

import {
  Check,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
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
  PALETAS_ALTA_CONVERSAO,
  paletteFromPreset,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

type Props = {
  site: SiteRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (site: SiteRecord) => void;
  /** Prefer previa_slug; falls back to site.id for /preview/[id]. */
  slug?: string;
  /** Full-viewport editor when opened via ?editar=1 / isEditing. */
  fullPanel?: boolean;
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

export function TestDriveEditor({
  site,
  open,
  onOpenChange,
  onSaved,
  slug,
  fullPanel = false,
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

  const [nome, setNome] = useState(site.nome_empresa);
  const [slogan, setSlogan] = useState(content.subheadline || "");
  const [whatsapp, setWhatsapp] = useState(site.whatsapp || "");
  const [cidade, setCidade] = useState(site.cidade || "");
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
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [items, setItems] = useState<DraftItem[]>(() =>
    catalogToDrafts(normalizeCatalogo(content.catalogo, {
      nomeEmpresa: site.nome_empresa,
    })),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [iaAnalyzingIndex, setIaAnalyzingIndex] = useState<number | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const iaAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setNome(site.nome_empresa);
    setSlogan(content.subheadline || "");
    setWhatsapp(site.whatsapp || "");
    setCidade(site.cidade || "");
    setPaleta(content.paletaPreset || "vermelho_apetite");
    setLogoPreview((site.imagens_urls || [])[0] || "");
    setBannerPreview(
      content.hero_photo_url || (site.imagens_urls || [])[1] || "",
    );
    setHeroVideoUrl(content.hero_video_url || "");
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
  }, [open, site, content]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  async function onPickLogo(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 800 });
      setLogoFile(compressed);
      setLogoPreview(URL.createObjectURL(compressed));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no logo.");
    }
  }

  async function onPickBanner(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1600 });
      setBannerFile(compressed);
      setBannerPreview(URL.createObjectURL(compressed));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no banner.");
    }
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
      // Never block upload — IA runs after the photo is already visible.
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
          : { primary: content.corPrimaria, secondary: content.corSecundaria };

      const catalogo = draftsToCatalog(items);
      const conteudo_json: ConteudoSite = {
        ...content,
        headline: nome.trim() || site.nome_empresa,
        subheadline: slogan.trim(),
        paletaPreset: paleta,
        corPrimaria: colors.primary,
        corSecundaria: colors.secondary,
        catalogo,
        hero_photo_url: bannerPreview.startsWith("blob:")
          ? content.hero_photo_url
          : bannerPreview,
        hero_video_url: heroVideoUrl.trim(),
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
          aria-label="Editor de cardápio e loja"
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
                  {fullPanel ? "Editor completo · prévia" : "Test Drive Grátis"}
                </p>
                <h2 className="text-[16px] font-semibold text-[#18181B]">
                  {fullPanel
                    ? "Editar loja, cardápio e fotos"
                    : "Personalizar Loja"}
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

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-zinc-900">
                  Identidade
                </h3>
                <label className="block text-[12px] font-medium text-zinc-500">
                  Nome da loja
                  <input
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                  />
                </label>
                <label className="block text-[12px] font-medium text-zinc-500">
                  Slogan / descrição
                  <textarea
                    value={slogan}
                    onChange={(e) => setSlogan(e.target.value)}
                    rows={2}
                    className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2.5 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                  />
                </label>
                <label className="block text-[12px] font-medium text-zinc-500">
                  WhatsApp
                  <input
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    inputMode="tel"
                    placeholder="11999999999"
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                  />
                </label>
                <label className="block text-[12px] font-medium text-zinc-500">
                  Cidade
                  <input
                    value={cidade}
                    onChange={(e) => setCidade(e.target.value)}
                    placeholder="Ex.: Campinas, SP"
                    autoComplete="address-level2"
                    className="mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-900 outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5"
                  />
                </label>
              </section>

              <section className="space-y-3">
                <h3 className="text-[13px] font-semibold text-zinc-900">
                  Cor principal
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {PALETAS_ALTA_CONVERSAO.map((p) => {
                    const active = paleta === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPaleta(p.id)}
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
                    onChange={(e) => setHeroVideoUrl(e.target.value)}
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
                      Banner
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
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-zinc-900">
                    Cardápio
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
                            Toque na miniatura para enviar foto do item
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

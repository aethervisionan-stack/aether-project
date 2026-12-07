"use client";

import { CategoryOrganizer } from "@/components/saas/CategoryOrganizer";
import { compressImageFile } from "@/lib/saas/compress-image";
import {
  parsePriceInput,
  slugId,
  tipoSiteFromModo,
  type CatalogoProduto,
  type ManualCatalogDraft,
} from "@/lib/saas/commerce";
import {
  ESTILOS_VISUAIS,
  estiloToArquitetura,
  estiloToTemplateLoja,
  type EstiloVisual,
} from "@/lib/saas/estilo-visual";
import {
  BACKGROUND_THEMES,
  getBackgroundTheme,
  themesForNiche,
  type BackgroundThemeId,
} from "@/lib/saas/background-themes";
import {
  paletteFromPreset,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import { AjudaLabel } from "@/components/saas/AjudaTooltip";
import { ConversionPalettes } from "@/components/saas/ConversionPalettes";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { Check, Loader2, Palette, X } from "lucide-react";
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

  useEffect(() => {
    setCustom(content.corPrimaria);
  }, [content.corPrimaria]);

  function markDirty(partial: Partial<ConteudoSite>) {
    onChange(partial);
    setDirty(true);
    setSavedAt(null);
  }

  async function persist(
    opts?: { silent?: boolean; conteudo?: ConteudoSite },
  ) {
    const payload = opts?.conteudo ?? content;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/update-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: site.id,
          conteudo_json: payload,
          imagens_urls: site.imagens_urls,
          nome_empresa: site.nome_empresa,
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
      setDirty(false);
      setSavedAt(new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
      if (!opts?.silent) {
        /* toast via savedAt badge */
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar");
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

  // Autosave when dirty
  useEffect(() => {
    if (!dirty || !open) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => {
      void persist({ silent: true });
    }, 1600);
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirty, content, site.imagens_urls, site.nome_empresa, site.whatsapp, site.cidade, open]);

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
        await compressImageFile(file),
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

  const [localDrafts, setLocalDrafts] = useState<ManualCatalogDraft[]>([]);
  const [localCats, setLocalCats] = useState<string[]>([]);

  const themeGallery = useMemo(() => {
    const suggested = themesForNiche(content.nicho);
    const ids = new Set(suggested.map((t) => t.id));
    const rest = BACKGROUND_THEMES.filter((t) => !ids.has(t.id));
    return [...suggested, ...rest];
  }, [content.nicho]);

  function applyBackgroundTheme(id: BackgroundThemeId) {
    const theme = getBackgroundTheme(id);
    markDirty({
      background_theme: id,
      background_url:
        theme.kind === "photo" ? theme.imageUrl || "" : "",
      corFundo: theme.wash,
    });
  }

  function catalogToDrafts(catalog: CatalogoProduto[]): ManualCatalogDraft[] {
    return catalog.map((c) => ({
      nome: c.nome,
      preco: String(c.preco),
      categoria: c.categoria,
      descricao: c.descricao,
      imagemPreviewUrl: c.imagemUrl,
      imagemFile: null,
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
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm"
      >
        <Palette className="size-4" aria-hidden />
        Personalizar e editar site
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-900/40 sm:items-stretch sm:justify-end"
          role="dialog"
          aria-modal="true"
          onClick={() => setOpen(false)}
        >
          <div
            className="flex h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-slate-200/80 bg-white text-slate-900 shadow-sm sm:h-full sm:rounded-none sm:rounded-l-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold tracking-tight">
                  Estúdio de edição
                </h2>
                <p className="text-xs text-slate-400">
                  {saving
                    ? "Salvando…"
                    : savedAt
                      ? "Alterações salvas no ar"
                      : dirty
                        ? "Alterações ainda não salvas"
                        : "Mudanças aparecem na prévia"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full bg-slate-100 p-2"
                aria-label="Fechar"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 py-2">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    tab === t.id
                      ? "bg-slate-900 text-white"
                      : "bg-slate-50 text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {tab === "visual" && (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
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
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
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
                          <span className="mt-1 block text-xs text-slate-500">
                            {t.blurb}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                      🎨 Tema & Fundo da Página
                    </p>
                    <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1">
                      {themeGallery.map((theme) => {
                        const active =
                          (content.background_theme || "classic_light") ===
                          theme.id;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => applyBackgroundTheme(theme.id)}
                            className={`overflow-hidden rounded-xl border text-left ${
                              active
                                ? "border-slate-900 shadow-sm"
                                : "border-slate-200/80"
                            }`}
                          >
                            <div
                              className="aspect-[5/3] w-full"
                              style={{ background: theme.preview }}
                            />
                            <div className="px-2 py-1.5">
                              <span className="text-[11px] font-semibold text-slate-900">
                                {theme.label}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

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
                          <span className="font-semibold text-slate-900">
                            Preferir cores da logotipo
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            Mantém a paleta extraída na criação do site.
                          </span>
                        </span>
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="flex items-center gap-2 text-xs text-slate-600">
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
                        <label className="flex items-center gap-2 text-xs text-slate-600">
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
                    <>
                      <Field
                        label={
                          <AjudaLabel texto={AJUDA.chavePixCarteira} light>
                            Chave Pix / Carteira de Recebimento
                          </AjudaLabel>
                        }
                      >
                        <input
                          value={content.chavePix}
                          onChange={(e) =>
                            markDirty({ chavePix: e.target.value })
                          }
                          className="wiz-input"
                        />
                      </Field>
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <AjudaLabel texto={AJUDA.chavePixCarteira} light>
                            Carteira split Asaas
                          </AjudaLabel>
                        </p>
                        <p className="mt-1 text-[11px] font-medium text-slate-600">
                          <AjudaLabel texto={AJUDA.entrega99} light>
                            Entrega Automática 99Entrega
                          </AjudaLabel>
                        </p>
                        <div className="mt-2 grid gap-2">
                          <Field label="CPF / CNPJ">
                            <input
                              value={content.lojista_cpf_cnpj}
                              onChange={(e) =>
                                markDirty({
                                  lojista_cpf_cnpj: e.target.value.replace(
                                    /\D+/g,
                                    "",
                                  ),
                                })
                              }
                              className="wiz-input"
                              inputMode="numeric"
                            />
                          </Field>
                          <Field label="Nome / Razão Social">
                            <input
                              value={content.lojista_razao_social}
                              onChange={(e) =>
                                markDirty({
                                  lojista_razao_social: e.target.value,
                                })
                              }
                              className="wiz-input"
                            />
                          </Field>
                          <Field label="E-mail lojista">
                            <input
                              type="email"
                              value={content.lojista_email}
                              onChange={(e) =>
                                markDirty({
                                  lojista_email: e.target.value
                                    .trim()
                                    .toLowerCase(),
                                })
                              }
                              className="wiz-input"
                            />
                          </Field>
                          <Field label="asaas_wallet_id">
                            <input
                              value={content.asaas_wallet_id}
                              readOnly
                              placeholder="Gerado ao criar carteira"
                              className="wiz-input bg-slate-100 text-slate-600"
                            />
                          </Field>
                          <WalletSplitButton
                            siteId={site.id}
                            content={content}
                            disabled={saving}
                            onWallet={(walletId, meta) => {
                              markDirty({
                                asaas_wallet_id: walletId,
                                lojista_cpf_cnpj: meta.cpf_cnpj,
                                lojista_razao_social: meta.razao_social,
                                lojista_email: meta.email,
                              });
                            }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {tab === "catalogo" && (
                <div className="space-y-3">
                  {content.modoPrincipal !== "loja" ? (
                    <p className="rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-500">
                      O cardápio fica disponível no modo Loja.
                    </p>
                  ) : (
                    <>
                      <div className="rounded-2xl border border-slate-200/80 bg-[#F8F8FA] p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
                          Escada de preços · 1 clique
                        </p>
                        <p className="mt-1 text-[12px] leading-relaxed text-slate-500">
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
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium text-slate-900 transition hover:border-slate-300 disabled:opacity-50"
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
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium text-slate-900 transition hover:border-slate-300 disabled:opacity-50"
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
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-[13px] font-medium text-slate-900 transition hover:border-slate-300 disabled:opacity-50"
                          >
                            Aplicar -5% (Desconto Eterno)
                          </button>
                        </div>
                      </div>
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
                  <p className="text-sm text-slate-500">
                    A primeira imagem é a logo. Sem fotos, usamos um visual
                    elegante automático.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-sm font-semibold text-slate-600"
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

function WalletSplitButton({
  siteId,
  content,
  disabled,
  onWallet,
}: {
  siteId: string;
  content: ConteudoSite;
  disabled?: boolean;
  onWallet: (
    walletId: string,
    meta: { cpf_cnpj: string; razao_social: string; email: string },
  ) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function createWallet() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/asaas/create-subaccount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          cpfCnpj: content.lojista_cpf_cnpj,
          nomeRazaoSocial:
            content.lojista_razao_social || content.chavePix || "Lojista",
          email: content.lojista_email,
        }),
      });
      const data = (await res.json()) as {
        walletId?: string;
        simulated?: boolean;
        error?: string;
        lojista?: {
          cpf_cnpj: string;
          razao_social: string;
          email: string;
        };
      };
      if (!res.ok || !data.walletId) {
        throw new Error(data.error || "Falha ao criar carteira");
      }
      onWallet(data.walletId, {
        cpf_cnpj: data.lojista?.cpf_cnpj || content.lojista_cpf_cnpj,
        razao_social:
          data.lojista?.razao_social || content.lojista_razao_social,
        email: data.lojista?.email || content.lojista_email,
      });
      setMsg(
        data.simulated
          ? `Carteira simulada: ${data.walletId}`
          : `Carteira Asaas: ${data.walletId}`,
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Erro na carteira");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => void createWallet()}
        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 disabled:opacity-50"
      >
        {busy
          ? "Criando carteira…"
          : content.asaas_wallet_id
            ? "Recriar / atualizar carteira split"
            : "Criar carteira split Asaas"}
      </button>
      {msg && <p className="text-[11px] text-slate-500">{msg}</p>}
    </div>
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

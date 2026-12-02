"use client";

import { compressImageFile } from "@/lib/saas/compress-image";
import {
  TEMPLATES_LOJA,
  formatBRL,
  slugId,
  tipoSiteFromModo,
  type CatalogoProduto,
  type TemplateLoja,
} from "@/lib/saas/commerce";
import {
  ARQUITETURAS,
  PALETAS,
  paletteFromPreset,
  type ArquiteturaSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import type { ConteudoSite, SiteRecord } from "@/lib/saas/types";
import { Check, Loader2, Palette, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Tab = "visual" | "textos" | "catalogo" | "fotos";

type Props = {
  site: SiteRecord;
  content: ConteudoSite;
  onChange: (next: Partial<ConteudoSite>) => void;
  onSiteMetaChange?: (patch: Partial<SiteRecord>) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSaved?: (site: SiteRecord) => void;
};

const TABS: { id: Tab; label: string }[] = [
  { id: "visual", label: "Visual & Templates" },
  { id: "textos", label: "Textos & Info" },
  { id: "catalogo", label: "Catálogo" },
  { id: "fotos", label: "Fotos & Logo" },
];

export function PersonalizarVisual({
  site,
  content,
  onChange,
  onSiteMetaChange,
  open: openProp,
  onOpenChange,
  onSaved,
}: Props) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  const setOpen = (v: boolean) => {
    onOpenChange?.(v);
    if (openProp === undefined) setInternalOpen(v);
  };
  const [tab, setTab] = useState<Tab>("visual");
  const [custom, setCustom] = useState(content.corPrimaria);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const autosaveTimer = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const catalogFileRef = useRef<HTMLInputElement>(null);
  const [pendingCatalogIndex, setPendingCatalogIndex] = useState<number | null>(
    null,
  );

  useEffect(() => {
    setCustom(content.corPrimaria);
  }, [content.corPrimaria]);

  function markDirty(partial: Partial<ConteudoSite>) {
    onChange(partial);
    setDirty(true);
    setSavedAt(null);
  }

  async function persist(opts?: { silent?: boolean }) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/update-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: site.id,
          conteudo_json: content,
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
        throw new Error(data.error || "Falha ao salvar");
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
      if (!res.ok || !data.site) throw new Error(data.error || "Upload falhou");
      onSaved?.(data.site);
      setDirty(false);
      setSavedAt(
        new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro no upload");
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
      if (!res.ok || !data.site) throw new Error(data.error || "Upload falhou");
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
      setError(err instanceof Error ? err.message : "Erro no upload");
    } finally {
      setSaving(false);
    }
  }

  function updateProduct(id: string, patch: Partial<CatalogoProduto>) {
    markDirty({
      catalogo: content.catalogo.map((c) =>
        c.id === id ? { ...c, ...patch } : c,
      ),
    });
  }

  function addProduct() {
    const id = slugId("edit", "item", content.catalogo.length);
    markDirty({
      catalogo: [
        ...content.catalogo,
        {
          id,
          nome: "Novo item",
          descricao: "",
          preco: 29.9,
          categoria: "Mais Pedidos",
          destaque: false,
        },
      ],
    });
  }

  function removeProduct(id: string) {
    markDirty({
      catalogo: content.catalogo.filter((c) => c.id !== id),
    });
  }

  function applyTemplate(templateLoja: TemplateLoja) {
    const hints: Record<TemplateLoja, { primary: string; secondary: string }> =
      {
        delivery_rapido: { primary: "#ea580c", secondary: "#9a3412" },
        vitrine_moderna: { primary: "#0f172a", secondary: "#64748b" },
        cardapio_gourmet: { primary: "#d4a017", secondary: "#1c1917" },
      };
    const h = hints[templateLoja];
    markDirty({
      templateLoja,
      corPrimaria: h.primary,
      corSecundaria: h.secondary,
      paletaPreset: "custom",
    });
    setCustom(h.primary);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm"
      >
        <Palette className="size-4" aria-hidden />
        Personalizar & Editar Site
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
                  Edit Studio
                </h2>
                <p className="text-xs text-slate-400">
                  {saving
                    ? "Salvando…"
                    : savedAt
                      ? `Salvo às ${savedAt}`
                      : dirty
                        ? "Alterações não salvas"
                        : "Ao vivo na prévia"}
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
                      Alternar Modo Site | Modo Loja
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
                          {mode === "site" ? "Modo Site" : "Modo Loja"}
                        </span>
                      </button>
                    ))}
                  </div>

                  {content.modoPrincipal === "loja" && (
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                        Template da Loja
                      </p>
                      <div className="space-y-2">
                        {TEMPLATES_LOJA.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => applyTemplate(t.id)}
                            className={`w-full rounded-2xl border px-3 py-3 text-left text-sm ${
                              content.templateLoja === t.id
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
                  )}

                  {content.modoPrincipal === "site" && (
                    <div>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                        Arquitetura
                      </p>
                      <div className="space-y-2">
                        {ARQUITETURAS.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() =>
                              markDirty({ arquitetura: a.id as ArquiteturaSite })
                            }
                            className={`w-full rounded-2xl border px-3 py-3 text-left text-sm ${
                              content.arquitetura === a.id
                                ? "border-slate-900 shadow-sm"
                                : "border-slate-200/80 bg-slate-50"
                            }`}
                          >
                            <span className="font-semibold">{a.title}</span>
                            <span className="mt-1 block text-xs text-slate-500">
                              {a.blurb}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                      Cores
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {PALETAS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          title={p.title}
                          onClick={() => {
                            const colors = paletteFromPreset(p.id);
                            markDirty({
                              paletaPreset: p.id,
                              corPrimaria: colors.primary,
                              corSecundaria: colors.secondary,
                            });
                          }}
                          className={`size-9 rounded-full border-2 ${
                            content.paletaPreset === p.id
                              ? "border-slate-900"
                              : "border-white shadow-sm"
                          }`}
                          style={{ background: p.primary }}
                        />
                      ))}
                      <label className="relative size-9 overflow-hidden rounded-full border-2 border-dashed border-slate-300">
                        <input
                          type="color"
                          value={custom}
                          onChange={(e) => {
                            setCustom(e.target.value);
                            const colors = paletteFromPreset(
                              "custom",
                              e.target.value,
                            );
                            markDirty({
                              paletaPreset: "custom" as PaletaPreset,
                              corPrimaria: colors.primary,
                              corSecundaria: colors.secondary,
                            });
                          }}
                          className="absolute inset-0 opacity-0"
                        />
                        <span
                          className="block size-full"
                          style={{ background: custom }}
                        />
                      </label>
                    </div>
                  </div>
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
                  <Field label="Headline">
                    <input
                      value={content.headline}
                      onChange={(e) => markDirty({ headline: e.target.value })}
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Subheadline">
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
                  <Field label="CTA">
                    <input
                      value={content.ctaTexto}
                      onChange={(e) => markDirty({ ctaTexto: e.target.value })}
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Horário">
                    <input
                      value={content.horarioFuncionamento}
                      onChange={(e) =>
                        markDirty({ horarioFuncionamento: e.target.value })
                      }
                      className="wiz-input"
                    />
                  </Field>
                  <Field label="Endereço / entrega">
                    <input
                      value={content.enderecoSugestao}
                      onChange={(e) =>
                        markDirty({ enderecoSugestao: e.target.value })
                      }
                      className="wiz-input"
                    />
                  </Field>
                  {content.modoPrincipal === "loja" && (
                    <Field label="Chave Pix">
                      <input
                        value={content.chavePix}
                        onChange={(e) =>
                          markDirty({ chavePix: e.target.value })
                        }
                        className="wiz-input"
                      />
                    </Field>
                  )}
                </div>
              )}

              {tab === "catalogo" && (
                <div className="space-y-3">
                  {content.modoPrincipal !== "loja" ? (
                    <p className="rounded-2xl bg-slate-50 px-3 py-2 text-sm text-slate-500">
                      Catálogo disponível no Modo Loja.
                    </p>
                  ) : (
                    <>
                      {content.catalogo.map((item, index) => (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-slate-200/80 p-3"
                        >
                          <div className="mb-2 flex gap-2">
                            {item.imagemUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.imagemUrl}
                                alt=""
                                className="size-14 rounded-xl object-cover"
                              />
                            ) : (
                              <div className="flex size-14 items-center justify-center rounded-xl bg-slate-100 text-[10px] text-slate-400">
                                foto
                              </div>
                            )}
                            <div className="flex flex-1 flex-col gap-1">
                              <button
                                type="button"
                                className="text-left text-xs font-semibold text-slate-600 underline"
                                onClick={() => {
                                  setPendingCatalogIndex(index);
                                  catalogFileRef.current?.click();
                                }}
                              >
                                {item.imagemUrl ? "Trocar foto" : "Enviar foto"}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeProduct(item.id)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
                              >
                                <Trash2 className="size-3" /> Remover
                              </button>
                            </div>
                          </div>
                          <input
                            value={item.nome}
                            onChange={(e) =>
                              updateProduct(item.id, { nome: e.target.value })
                            }
                            className="wiz-input mb-2"
                            placeholder="Nome"
                          />
                          <textarea
                            value={item.descricao}
                            onChange={(e) =>
                              updateProduct(item.id, {
                                descricao: e.target.value,
                              })
                            }
                            className="wiz-input mb-2 min-h-[56px]"
                            placeholder="Descrição"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              step="0.01"
                              value={item.preco}
                              onChange={(e) =>
                                updateProduct(item.id, {
                                  preco:
                                    Number.parseFloat(e.target.value) || 0,
                                })
                              }
                              className="wiz-input"
                            />
                            <input
                              value={item.categoria}
                              onChange={(e) =>
                                updateProduct(item.id, {
                                  categoria: e.target.value,
                                })
                              }
                              className="wiz-input"
                              placeholder="Categoria"
                            />
                          </div>
                          <p className="mt-1 text-xs text-slate-400">
                            {formatBRL(item.preco)}
                          </p>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={addProduct}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-slate-800 underline"
                      >
                        <Plus className="size-4" /> Adicionar item
                      </button>
                      <input
                        ref={catalogFileRef}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (
                            file &&
                            pendingCatalogIndex != null
                          ) {
                            void uploadCatalogPhoto(
                              pendingCatalogIndex,
                              file,
                            );
                          }
                          setPendingCatalogIndex(null);
                        }}
                      />
                    </>
                  )}
                </div>
              )}

              {tab === "fotos" && (
                <div className="space-y-3">
                  <p className="text-sm text-slate-500">
                    Logo = primeira imagem. Sem fotos, o site usa placeholders
                    elegantes.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="w-full rounded-2xl border border-dashed border-slate-300 px-4 py-6 text-sm font-semibold text-slate-600"
                  >
                    Enviar fotos / logo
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
                    <Check className="size-4" /> Salvar Alterações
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
  label: string;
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

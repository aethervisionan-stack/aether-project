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
import { TermsAcceptCheckbox } from "@/components/saas/TermsAcceptCheckbox";
import { ImportarCardapioStudio } from "@/components/saas/ImportarCardapioButton";
import { compressImageFile } from "@/lib/saas/compress-image";
import {
  OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS,
  OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS,
  PRECO_MENSAL_CENTAVOS,
} from "@/lib/saas/afiliados";
import {
  authCallbackRedirectTo,
  createSupabaseBrowserClient,
} from "@/lib/saas/supabase-browser";
import { sanitizeDomainSlug } from "@/lib/saas/domain";
import { ensureGoogleThenEdit } from "@/lib/saas/google-edit-auth";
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
  type CatalogAddon,
  type CatalogoProduto,
  type ComplementGroup,
} from "@/lib/saas/commerce";
import { ComplementosGruposEditor } from "@/components/saas/ComplementosGruposEditor";
import {
  catalogoFromImport,
  fotosRecortadasFromImport,
  type CardapioImportado,
} from "@/lib/saas/cardapio-importado";
import {
  getBackgroundTheme,
  normalizeTextoNitidez,
  type BackgroundTheme,
  type BackgroundThemeId,
  type TextoNitidez,
} from "@/lib/saas/background-themes";
import { BackgroundThemeGallery } from "@/components/saas/storefront/BackgroundThemeGallery";
import { getNichePhotoPack } from "@/lib/saas/niche-photos";
import {
  PALETAS_ALTA_CONVERSAO,
  paletteFromPreset,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import {
  FONTE_TITULO_OPCOES,
  normalizeFonteTitulo,
  type FonteTituloId,
} from "@/lib/saas/studio-fonts";
import {
  looksLikeGifUrl,
  looksLikeVideoUrl,
  readSavedMotion,
  stampStoreMedia,
} from "@/lib/saas/store-media";
import { uploadFundo4k } from "@/lib/saas/upload-fundo";
import {
  withContentDefaults,
  type ConteudoSite,
  type SiteRecord,
} from "@/lib/saas/types";

export type StudioTab =
  | "identidade"
  | "tema"
  | "cardapio"
  | "operacao"
  | "pagamentos";

type Props = {
  site: SiteRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (site: SiteRecord) => void;
  slug?: string;
  fullPanel?: boolean;
  onLiveChange?: (patch: {
    site?: Partial<SiteRecord>;
    content?: Partial<ConteudoSite>;
  }) => void;
  initialTab?: StudioTab;
  /** Estúdio Mãos na Massa (?studio=1): same tools plus Publicar Minha Loja. */
  handsOn?: boolean;
  onPublish?: () => void;
  publishBusy?: boolean;
  publishLabel?: string;
};

type DraftItem = {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  preco: string;
  precoDe: string;
  duracaoMin: string;
  destaque: boolean;
  pausado: boolean;
  photoUrl: string;
  photoFile?: File | null;
  adicionais?: CatalogAddon[];
  complementos_grupos?: ComplementGroup[];
};

function maskWhatsapp(raw: string): string {
  const d = raw.replace(/\D+/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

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
    precoDe:
      item.precoDe != null && Number.isFinite(item.precoDe) && item.precoDe > 0
        ? String(item.precoDe)
        : "",
    duracaoMin:
      item.duracaoMin != null && item.duracaoMin > 0
        ? String(item.duracaoMin)
        : "",
    destaque: Boolean(item.destaque) || item.badge === "Mais Pedido",
    pausado: Boolean(item.pausado),
    photoUrl: String(item.photoUrl || item.imagemUrl || "").trim(),
    photoFile: null,
    adicionais: item.adicionais,
    complementos_grupos: item.complementos_grupos,
  }));
}

function draftsToCatalog(drafts: DraftItem[]): CatalogoProduto[] {
  return drafts
    .filter((d) => d.nome.trim())
    .map((d, i) => {
      const photo = d.photoUrl.trim();
      const precoDe = parsePriceInput(d.precoDe);
      const duracaoMin = Number.parseInt(d.duracaoMin, 10);
      return {
        id: d.id || slugId("item", d.nome, i),
        nome: d.nome.trim(),
        categoria: d.categoria.trim() || "Geral",
        descricao: d.descricao.trim(),
        preco: parsePriceInput(d.preco),
        destaque: d.destaque,
        ...(d.destaque ? { badge: "Mais Pedido" } : {}),
        ...(photo ? { photoUrl: photo, imagemUrl: photo } : {}),
        ...(d.adicionais?.length ? { adicionais: d.adicionais } : {}),
        ...(d.complementos_grupos?.length
          ? { complementos_grupos: d.complementos_grupos }
          : {}),
        ...(precoDe > 0 ? { precoDe } : {}),
        ...(Number.isFinite(duracaoMin) && duracaoMin > 0
          ? { duracaoMin }
          : {}),
        ...(d.pausado ? { pausado: true } : {}),
      };
    });
}

const TABS: { id: StudioTab; label: string }[] = [
  { id: "identidade", label: "1 · Identidade" },
  { id: "tema", label: "2 · Fundo 4K" },
  { id: "cardapio", label: "3 · Cardápio" },
  { id: "operacao", label: "4 · Operação" },
  { id: "pagamentos", label: "5 · Pagamentos" },
];

const DEMO_STORAGE_KEY = "myn-demo-studio-v1";

export function TestDriveEditor({
  site,
  open,
  onOpenChange,
  onSaved,
  slug,
  fullPanel = false,
  onLiveChange,
  initialTab = "identidade",
  handsOn = false,
  onPublish,
  publishBusy = false,
  publishLabel,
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
  const [instagram, setInstagram] = useState(content.instagram || "");
  const [endereco, setEndereco] = useState(content.enderecoSugestao || "");
  const [cidade, setCidade] = useState(site.cidade || "");
  const [horario, setHorario] = useState(content.horarioFuncionamento || "");
  const [lojaAberta, setLojaAberta] = useState(content.loja_aberta !== false);
  const [etaTexto, setEtaTexto] = useState(content.eta_texto || "");
  const [pedidoMinimo, setPedidoMinimo] = useState(
    content.pedido_minimo > 0 ? String(content.pedido_minimo) : "",
  );
  const [taxaEntrega, setTaxaEntrega] = useState(
    content.taxa_entrega > 0 ? String(content.taxa_entrega) : "",
  );
  const [freteGratisMin, setFreteGratisMin] = useState(
    content.frete_gratis_min > 0 ? String(content.frete_gratis_min) : "",
  );
  const [pedidoWhatsapp, setPedidoWhatsapp] = useState(
    content.pedido_whatsapp !== false,
  );
  const [pagamentoOnline, setPagamentoOnline] = useState(
    Boolean(content.pagamento_online),
  );
  const [chavePix, setChavePix] = useState(content.chavePix || "");
  const [fonteTitulo, setFonteTitulo] = useState<FonteTituloId>(
    normalizeFonteTitulo(content.fonte_titulo),
  );
  const [publishTerms, setPublishTerms] = useState(false);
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
  const [backgroundUrl, setBackgroundUrl] = useState(() => {
    const saved = readSavedMotion(content, site);
    return saved.video || content.background_url || "";
  });
  const [textoNitidez, setTextoNitidez] = useState<TextoNitidez>(() =>
    normalizeTextoNitidez(content.texto_nitidez),
  );
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [backgroundFile, setBackgroundFile] = useState<File | null>(null);
  const [items, setItems] = useState<DraftItem[]>(() =>
    catalogToDrafts(
      normalizeCatalogo(content.catalogo, {
        nomeEmpresa: site.nome_empresa,
      }),
    ),
  );
  const [categoriasOrdem, setCategoriasOrdem] = useState<string[]>(() =>
    content.categoriasOrdem?.length
      ? content.categoriasOrdem
      : Array.from(
          new Set(
            normalizeCatalogo(content.catalogo).map(
              (c) => c.categoria || "Geral",
            ),
          ),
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
  const hydrateKey = useRef("");
  const motionSaveSeq = useRef(0);

  const bannerSuggestions = useMemo(() => {
    const pack = getNichePhotoPack(nicho);
    const urls = [
      pack.heroUrl,
      ...pack.items.slice(0, 5).map((i) => i.photoUrl),
    ].filter(Boolean);
    return Array.from(new Set(urls)).slice(0, 6);
  }, [nicho]);

  const isBeauty =
    /beleza|salao|salão|nails|estetica|estética|spa|barbearia|manicure/.test(
      String(nicho).toLowerCase(),
    );

  useEffect(() => {
    if (!open) {
      hydrateKey.current = "";
      return;
    }
    const key = String(site.id || routeSlug || "");
    if (hydrateKey.current === key) return;
    hydrateKey.current = key;
    setTab(initialTab);
    setNome(site.nome_empresa);
    setSlogan(content.subheadline || "");
    setWhatsapp(site.whatsapp || "");
    setInstagram(content.instagram || "");
    setEndereco(content.enderecoSugestao || "");
    setCidade(site.cidade || "");
    setHorario(content.horarioFuncionamento || "");
    setLojaAberta(content.loja_aberta !== false);
    setEtaTexto(content.eta_texto || "");
    setPedidoMinimo(
      content.pedido_minimo > 0 ? String(content.pedido_minimo) : "",
    );
    setTaxaEntrega(
      content.taxa_entrega > 0 ? String(content.taxa_entrega) : "",
    );
    setFreteGratisMin(
      content.frete_gratis_min > 0 ? String(content.frete_gratis_min) : "",
    );
    setPedidoWhatsapp(content.pedido_whatsapp !== false);
    setPagamentoOnline(Boolean(content.pagamento_online));
    setChavePix(content.chavePix || "");
    setFonteTitulo(normalizeFonteTitulo(content.fonte_titulo));
    setBrandColor(content.corPrimaria);
    setPaleta(content.paletaPreset || "vermelho_apetite");
    setLogoPreview((site.imagens_urls || [])[0] || "");
    setBannerPreview(
      content.hero_photo_url || (site.imagens_urls || [])[1] || "",
    );
    setHeroVideoUrl(content.hero_video_url || "");
    setBackgroundTheme(content.background_theme || "classic_light");
    setBackgroundUrl(() => {
      const saved = readSavedMotion(content, site);
      return saved.video || content.background_url || "";
    });
    setTextoNitidez(normalizeTextoNitidez(content.texto_nitidez));
    setLogoFile(null);
    setBannerFile(null);
    setBackgroundFile(null);
    const catalog = normalizeCatalogo(content.catalogo, {
      nomeEmpresa: site.nome_empresa,
    });
    setItems(catalogToDrafts(catalog));
    setCategoriasOrdem(
      content.categoriasOrdem?.length
        ? content.categoriasOrdem
        : Array.from(new Set(catalog.map((c) => c.categoria || "Geral"))),
    );
    setError(null);
  }, [open, site, content, initialTab]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  function motionPatch(themeId: string, url: string, wash?: string): Partial<ConteudoSite> {
    const raw = String(url || "").trim();
    const theme = getBackgroundTheme(themeId);
    const motion =
      looksLikeVideoUrl(raw) ||
      looksLikeGifUrl(raw) ||
      raw.startsWith("blob:") ||
      raw.startsWith("data:") ||
      themeId === "custom_gif" ||
      themeId === "custom_gif_video" ||
      theme.kind === "video";
    const poster = String(theme.imageUrl || "").trim();
    return {
      background_theme: themeId,
      background_url: raw,
      background_video_url: motion ? raw : "",
      background_type: motion ? "video" : raw ? "photo" : "",
      background_poster_url: motion ? poster : "",
      poster_url: motion ? poster : "",
      corFundo: wash || theme.wash,
    };
  }

  async function persistBackground(
    themeId: string,
    url: string,
    file: File | null,
  ) {
    const raw = String(url || "").trim();
    const media = motionPatch(themeId, raw);
    setBackgroundTheme(themeId);
    setBackgroundUrl(raw);
    setBackgroundFile(file);
    if (liveTimer.current) window.clearTimeout(liveTimer.current);
    onLiveChange?.({
      site: { nome_empresa: nome, whatsapp, cidade },
      content: {
        ...buildContentPatch(media),
        ...media,
      },
    });

    const seq = ++motionSaveSeq.current;
    const form = new FormData();
    form.set(
      "conteudo_json",
      JSON.stringify(
        file
          ? {
              background_theme: themeId,
              background_type: media.background_type,
              background_poster_url: media.background_poster_url,
              poster_url: media.poster_url,
            }
          : media,
      ),
    );
    if (file) form.append("background", file);
    try {
      const res = await fetch(`/api/previa/${encodeURIComponent(routeSlug)}`, {
        method: "PATCH",
        body: form,
      });
      const data = (await res.json()) as {
        site?: SiteRecord;
        error?: string;
      };
      if (seq !== motionSaveSeq.current) return;
      if (!res.ok || !data.site) {
        setError(data.error || "Não foi possível fixar o fundo 4K.");
        return;
      }
      const saved = data.site.conteudo_json;
      const nextBg = String(
        saved?.background_video_url || saved?.background_url || "",
      ).trim();
      if (saved?.background_theme) setBackgroundTheme(saved.background_theme);
      if (nextBg) setBackgroundUrl(nextBg);
      setBackgroundFile(null);
      onLiveChange?.({
        site: {
          nome_empresa: data.site.nome_empresa,
          whatsapp: data.site.whatsapp,
          cidade: data.site.cidade,
        },
        content: saved,
      });
      onSaved(data.site);
      setToast("✅ Fundo 4K salvo e fixado na vitrine!");
    } catch (err) {
      if (seq !== motionSaveSeq.current) return;
      setError(
        err instanceof Error ? err.message : "Não foi possível fixar o fundo 4K.",
      );
    }
  }

  function buildContentPatch(
    partial?: Partial<ConteudoSite>,
  ): Partial<ConteudoSite> {
    const theme = getBackgroundTheme(backgroundTheme);
    const resolvedBg =
      backgroundUrl ||
      (theme.kind === "video" ? theme.videoUrl || "" : "") ||
      (theme.kind === "photo" ? theme.imageUrl || "" : "");
    const banner = bannerPreview || content.hero_photo_url;
    const base: Partial<ConteudoSite> = {
      headline: nome,
      subheadline: slogan,
      horarioFuncionamento: horario,
      enderecoSugestao: endereco,
      instagram,
      loja_aberta: lojaAberta,
      eta_texto: etaTexto,
      pedido_minimo: parsePriceInput(pedidoMinimo),
      taxa_entrega: parsePriceInput(taxaEntrega),
      frete_gratis_min: parsePriceInput(freteGratisMin),
      pedido_whatsapp: pedidoWhatsapp,
      pagamento_online: pagamentoOnline,
      chavePix: chavePix.trim(),
      fonte_titulo: fonteTitulo,
      corPrimaria: brandColor,
      paletaPreset: paleta,
      // Allow blob: URLs for instant live preview in prévias/demos; save uploads to storage on persist.
      hero_photo_url: banner,
      banner_url: banner,
      cover_url: banner,
      hero_video_url: heroVideoUrl.trim(),
      ...motionPatch(backgroundTheme, resolvedBg, theme.wash),
      texto_nitidez: textoNitidez,
      catalogo: draftsToCatalog(items),
      categoriasOrdem,
      ...partial,
    };
    return base;
  }

  function emitLive(partial?: {
    site?: Partial<SiteRecord>;
    content?: Partial<ConteudoSite>;
  }) {
    if (!onLiveChange) return;
    if (liveTimer.current) window.clearTimeout(liveTimer.current);
    liveTimer.current = window.setTimeout(() => {
      onLiveChange({
        site: {
          nome_empresa: nome,
          whatsapp,
          cidade,
          ...partial?.site,
        },
        content: buildContentPatch(partial?.content),
      });
    }, 120);
  }

  /** Apply a new cover immediately — do not wait on stale bannerPreview state. */
  function pushBanner(url: string, file: File | null) {
    const next = String(url || "").trim();
    if (!next) return;
    setBannerFile(file);
    setBannerPreview(next);
    setHeroVideoUrl("");
    if (liveTimer.current) window.clearTimeout(liveTimer.current);
    onLiveChange?.({
      site: { nome_empresa: nome, whatsapp, cidade },
      content: {
        ...buildContentPatch({
          hero_photo_url: next,
          banner_url: next,
          cover_url: next,
          hero_video_url: "",
        }),
        hero_photo_url: next,
        banner_url: next,
        cover_url: next,
        hero_video_url: "",
      },
    });
  }

  async function onPickLogo(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 800 });
      const url = URL.createObjectURL(compressed);
      setLogoFile(compressed);
      setLogoPreview(url);
      if (liveTimer.current) window.clearTimeout(liveTimer.current);
      onLiveChange?.({
        content: buildContentPatch(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no logo.");
    }
  }

  async function onPickBanner(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxWidth: 1600 });
      pushBanner(URL.createObjectURL(compressed), compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no banner.");
    }
  }

  function applyTheme(themeOrId: BackgroundTheme | BackgroundThemeId) {
    const theme =
      typeof themeOrId === "string"
        ? getBackgroundTheme(themeOrId)
        : themeOrId;
    const nextUrl =
      theme.kind === "video" && theme.videoUrl
        ? theme.videoUrl
        : theme.kind === "photo" && theme.imageUrl
          ? theme.imageUrl
          : "";
    // Set state then emit with explicit patch so live preview does not keep
    // the previous motion URL via stale closures / demo fallbacks.
    void persistBackground(theme.id, nextUrl, null);
  }

  function applyCustomBackground(file: File, objectUrl: string) {
    void persistBackground("custom_upload", objectUrl, file);
  }

  function applyCustomGif(file: File, objectUrl: string) {
    const isVideo =
      file.type.startsWith("video/") || /\.mp4$/i.test(file.name);
    const themeId = isVideo ? "custom_gif_video" : "custom_gif";
    void persistBackground(themeId, objectUrl, file);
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
    if (!result.ok) {
      if (result.error && result.error !== "cancelado") {
        setToast(
          result.error ||
            "Não conseguimos sugerir nome agora — você pode digitar à mão.",
        );
      }
      return;
    }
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
    const cat = categoriasOrdem[0] || "Geral";
    setItems((prev) => [
      ...prev,
      {
        id: slugId("item", "novo", prev.length),
        nome: "",
        categoria: cat,
        descricao: "",
        preco: "",
        precoDe: "",
        duracaoMin: isBeauty ? "60" : "",
        destaque: false,
        pausado: false,
        photoUrl: "",
        photoFile: null,
      },
    ]);
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  function applyMigrationDiscount(pct: 17 | 10 | 5) {
    setItems((prev) =>
      prev.map((row) => {
        const price = parsePriceInput(row.preco);
        if (!(price > 0)) return row;
        const de = row.precoDe ? parsePriceInput(row.precoDe) : price;
        const next = Math.round(price * (1 - pct / 100) * 100) / 100;
        return {
          ...row,
          precoDe: String(de),
          preco: String(next),
        };
      }),
    );
    setToast(`Escada −${pct}% aplicada nos preços`);
    emitLive();
  }

  function renameCategory(from: string, to: string) {
    const next = to.trim() || from;
    if (!next || next === from) return;
    setCategoriasOrdem((prev) =>
      prev.map((c) => (c === from ? next : c)),
    );
    setItems((prev) =>
      prev.map((row) =>
        row.categoria === from ? { ...row, categoria: next } : row,
      ),
    );
    emitLive();
  }

  function removeCategory(name: string) {
    setCategoriasOrdem((prev) => prev.filter((c) => c !== name));
    setItems((prev) =>
      prev.map((row) =>
        row.categoria === name ? { ...row, categoria: "Geral" } : row,
      ),
    );
    setCategoriasOrdem((prev) =>
      prev.includes("Geral") ? prev : [...prev, "Geral"],
    );
    emitLive();
  }

  function moveCategory(index: number, dir: -1 | 1) {
    setCategoriasOrdem((prev) => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
    emitLive();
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
    const nextCats =
      mode === "replace"
        ? Array.from(new Set(importedCats))
        : Array.from(new Set([...categoriasOrdem, ...importedCats]));
    const nextNome = menu.nomeLoja && !nome.trim() ? menu.nomeLoja : nome;
    const existing = draftsToCatalog(items);
    const catalogo = mode === "replace" ? added : [...existing, ...added];
    const previewCatalog =
      mode === "replace" ? previewAdded : [...existing, ...previewAdded];
    const photoFiles = fotosRecortadasFromImport(menu);
    const photoOffset = mode === "replace" ? 0 : existing.length;
    emitLive({
      content: { catalogo: previewCatalog, categoriasOrdem: nextCats },
      site: nextNome !== nome ? { nome_empresa: nextNome } : undefined,
    });
    const form = new FormData();
    form.set("nome_empresa", nextNome.trim() || site.nome_empresa);
    form.set("catalogo", JSON.stringify(catalogo));
    form.set(
      "conteudo_json",
      JSON.stringify({
        catalogo,
        categoriasOrdem: nextCats,
        nicho: content.nicho,
        is_previa: true,
        previa_slug: content.previa_slug || routeSlug,
      }),
    );
    photoFiles.forEach((file, index) => {
      if (file) form.append(`catalogoImagem_${photoOffset + index}`, file);
    });
    let res: Response;
    try {
      res = await fetch(`/api/previa/${encodeURIComponent(routeSlug)}`, {
        method: "PATCH",
        body: form,
      });
    } catch (err) {
      emitLive({
        content: { catalogo: existing, categoriasOrdem },
      });
      throw err;
    }
    const data = (await res.json().catch(() => ({}))) as {
      site?: SiteRecord;
      error?: string;
    };
    if (!res.ok || !data.site) {
      emitLive({
        content: { catalogo: existing, categoriasOrdem },
      });
      throw new Error(data.error || "Não foi possível salvar o cardápio na prévia.");
    }
    const savedCatalog = normalizeCatalogo(data.site.conteudo_json?.catalogo, {
      nomeEmpresa: data.site.nome_empresa,
      max: 80,
    });
    setItems(catalogToDrafts(savedCatalog));
    setCategoriasOrdem(nextCats);
    if (nextNome !== nome) setNome(nextNome);
    emitLive({
      content: { catalogo: savedCatalog, categoriasOrdem: nextCats },
      site: nextNome !== nome ? { nome_empresa: nextNome } : undefined,
    });
    onSaved(data.site);
    setToast(
      mode === "replace"
        ? "Cardápio substituído e salvo."
        : `${added.length} itens adicionados e salvos.`,
    );
  }

  async function save(opts?: { keepOpen?: boolean }): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      const colors =
        paleta !== "custom"
          ? paletteFromPreset(paleta)
          : { primary: brandColor, secondary: content.corSecundaria };
      const theme = getBackgroundTheme(backgroundTheme);
      const resolvedBgUrlRaw =
        backgroundUrl ||
        (theme.kind === "video" ? theme.videoUrl || "" : "") ||
        (theme.kind === "photo" ? theme.imageUrl || "" : "");
      const resolvedBgUrl = resolvedBgUrlRaw.startsWith("blob:")
        ? ""
        : resolvedBgUrlRaw;

      const catalogo = draftsToCatalog(items);
      const draftContent: ConteudoSite = {
        ...content,
        ...buildContentPatch(),
        headline: nome.trim() || site.nome_empresa,
        subheadline: slogan.trim(),
        horarioFuncionamento: horario.trim() || content.horarioFuncionamento,
        enderecoSugestao: endereco.trim() || content.enderecoSugestao,
        paletaPreset: paleta === "custom" ? "custom" : paleta,
        corPrimaria: colors.primary,
        corSecundaria: colors.secondary,
        corFundo: theme.wash,
        catalogo,
        hero_photo_url: bannerPreview.startsWith("blob:")
          ? content.hero_photo_url
          : bannerPreview,
        banner_url: bannerPreview.startsWith("blob:")
          ? content.banner_url
          : bannerPreview,
        cover_url: bannerPreview.startsWith("blob:")
          ? content.cover_url
          : bannerPreview,
        hero_video_url: heroVideoUrl.trim(),
        ...motionPatch(
          backgroundTheme,
          backgroundFile ? "" : resolvedBgUrl,
        ),
        texto_nitidez: textoNitidez,
        previa_slug: content.previa_slug || routeSlug,
        is_previa: true,
        nicho: content.nicho,
        categoriasOrdem,
      };
      const conteudo_json: ConteudoSite = {
        ...draftContent,
        ...stampStoreMedia(draftContent, {
          nicho: content.nicho,
          fillDefaults: false,
        }),
      };

      const form = new FormData();
      form.set("nome_empresa", nome.trim() || site.nome_empresa);
      form.set("whatsapp", whatsapp.replace(/\D+/g, "").trim());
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
      if (backgroundFile) form.append("background", backgroundFile);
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
      const saved = data.site.conteudo_json;
      if (saved) {
        const nextBanner = String(saved.banner_url || saved.hero_photo_url || "").trim();
        const nextBg = String(saved.background_url || saved.background_video_url || "").trim();
        if (nextBanner) setBannerPreview(nextBanner);
        if (saved.background_theme) setBackgroundTheme(saved.background_theme);
        if (nextBg) setBackgroundUrl(nextBg);
        onLiveChange?.({
          site: {
            nome_empresa: data.site.nome_empresa,
            whatsapp: data.site.whatsapp,
            cidade: data.site.cidade,
          },
          content: saved,
        });
      }
      setBackgroundFile(null);
      setBannerFile(null);
      onSaved(data.site);
      setToast(data.toast || "✓ Todas as alterações foram salvas");
      if (!opts?.keepOpen) onOpenChange(false);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao salvar a prévia.",
      );
      return false;
    } finally {
      setSaving(false);
    }
  }

  function patchItem(index: number, patch: Partial<DraftItem>) {
    setItems((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  // Pin dark ink: global body uses light --color-ink; never inherit into the studio.
  const field =
    "mt-1 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5";
  const fieldSm =
    "h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-400";
  const label = "block text-[12px] font-semibold text-zinc-800";
  const panelInk = "text-[#0a0a0a] [color-scheme:light]";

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
          aria-label="Estúdio de personalização total da loja"
        >
          <button
            type="button"
            aria-label="Fechar editor"
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
            onClick={() => onOpenChange(false)}
          />
          <aside
            className={`relative flex h-full w-full flex-col bg-white shadow-2xl ${panelInk} ${
              fullPanel
                ? "max-w-3xl sm:max-h-[min(96dvh,920px)] sm:rounded-2xl sm:border sm:border-zinc-200"
                : "max-w-lg"
            }`}
          >
            <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                  {handsOn
                    ? "Estúdio Mãos na Massa · ao vivo"
                    : "Estúdio completo · 5 abas"}
                </p>
                <h2 className="text-[16px] font-semibold text-[#0a0a0a]">
                  {handsOn
                    ? "Modele com as próprias mãos"
                    : "Personalizar Minha Loja Agora"}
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
                  {t.id === "cardapio" && isBeauty
                    ? "3 · Serviços"
                    : t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {tab === "identidade" ? (
                <>
                  <section className="space-y-3">
                    <h3 className="text-[13px] font-semibold text-zinc-900">
                      Identidade & visual da marca
                    </h3>
                    <label className={label}>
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
                        className={field}
                      />
                    </label>
                    <label className={label}>
                      Slogan / Bio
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
                    <label className={label}>
                      Telefone / WhatsApp
                      <input
                        value={maskWhatsapp(whatsapp)}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D+/g, "");
                          setWhatsapp(digits);
                          emitLive({ site: { whatsapp: digits } });
                        }}
                        inputMode="tel"
                        placeholder="(14) 99999-9999"
                        className={field}
                      />
                    </label>
                    <label className={label}>
                      Instagram
                      <input
                        value={instagram}
                        onChange={(e) => {
                          setInstagram(e.target.value);
                          emitLive({ content: { instagram: e.target.value } });
                        }}
                        placeholder="@sua_loja"
                        className={field}
                      />
                    </label>
                    <label className={label}>
                      Endereço completo
                      <input
                        value={endereco}
                        onChange={(e) => {
                          setEndereco(e.target.value);
                          emitLive({
                            content: { enderecoSugestao: e.target.value },
                          });
                        }}
                        placeholder="Rua, número, bairro — cidade"
                        className={field}
                      />
                    </label>
                    <label className={label}>
                      Cidade
                      <input
                        value={cidade}
                        onChange={(e) => {
                          setCidade(e.target.value);
                          emitLive({ site: { cidade: e.target.value } });
                        }}
                        className={field}
                      />
                    </label>
                    <label className="flex items-center gap-3 text-[12px] font-medium text-zinc-500">
                      Cor principal da marca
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
                      Paleta rápida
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
                      Tipografia
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {FONTE_TITULO_OPCOES.map((option) => {
                        const active = fonteTitulo === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => {
                              setFonteTitulo(option.id);
                              emitLive({
                                content: { fonte_titulo: option.id },
                              });
                            }}
                            className={`rounded-xl border px-2 py-2.5 text-left transition ${
                              active
                                ? "border-zinc-900 bg-white shadow-sm"
                                : "border-zinc-200 bg-zinc-50 hover:border-zinc-300"
                            }`}
                          >
                            <span
                              className="block text-[14px] text-zinc-950"
                              style={{ fontFamily: option.stack }}
                            >
                              Aa
                            </span>
                            <span className="mt-1 block text-[11px] font-semibold text-zinc-700">
                              {option.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-[13px] font-semibold text-zinc-900">
                      Logo da loja
                    </h3>
                    <button
                      type="button"
                      onClick={() => logoRef.current?.click()}
                      className="relative flex aspect-[3/1] w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 sm:aspect-[4/1]"
                    >
                      {logoPreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={logoPreview}
                          alt="Logo"
                          className="h-full w-full object-contain p-3"
                        />
                      ) : (
                        <span className="inline-flex flex-col items-center gap-1 px-2 text-center">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-900">
                            M Y N
                          </span>
                          <span className="text-[12px] font-medium text-zinc-700">
                            Toque para enviar o logo
                          </span>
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
                  </section>

                  <section className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3.5 sm:p-4">
                    <div>
                      <h3 className="text-[14px] font-semibold text-zinc-950">
                        Trocar o Banner da Loja
                      </h3>
                      <p className="mt-1 text-[12px] leading-relaxed text-zinc-700">
                        Upload com compressão automática, galeria 4K do nicho e
                        preview imediato — igual a Personalizar Minha Loja Agora.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => bannerRef.current?.click()}
                      className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-300 bg-white transition hover:border-zinc-900"
                    >
                      {bannerPreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={bannerPreview}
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
                      className="hidden"
                      onChange={(e) =>
                        void onPickBanner(e.target.files?.[0] || null)
                      }
                    />
                    {bannerSuggestions.length > 0 ? (
                      <div>
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-700">
                          Banners 4K do nicho
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {bannerSuggestions.map((url) => {
                            const active = bannerPreview === url;
                            return (
                              <button
                                key={url}
                                type="button"
                                onClick={() => pushBanner(url, null)}
                                className={`relative aspect-[4/3] overflow-hidden rounded-lg border-2 ${
                                  active
                                    ? "border-zinc-900 ring-2 ring-zinc-900/20"
                                    : "border-zinc-200 hover:border-zinc-400"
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
                  <h3 className="text-[13px] font-semibold text-zinc-900">
                    Fundo imersivo 4K & motion
                  </h3>
                  <BackgroundThemeGallery
                    nicho={nicho}
                    activeThemeId={backgroundTheme}
                    activeBackgroundUrl={backgroundUrl}
                    onSelectTheme={(theme) => applyTheme(theme)}
                    onUploadBackground={applyCustomBackground}
                    onUploadGif={applyCustomGif}
                  />
                </section>
              ) : null}

              {tab === "cardapio" ? (
                <section className="space-y-4">
                  <ImportarCardapioStudio
                    nicho={nicho}
                    onApply={applyImportedMenu}
                  />
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="text-[13px] font-semibold text-zinc-900">
                        Categorias
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          const name = `Nova categoria ${categoriasOrdem.length + 1}`;
                          setCategoriasOrdem((prev) => [...prev, name]);
                          emitLive();
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 px-2 text-[11px] font-semibold"
                      >
                        <Plus className="size-3" aria-hidden />
                        Categoria
                      </button>
                    </div>
                    <ul className="space-y-2">
                      {categoriasOrdem.map((cat, index) => (
                        <li
                          key={`${cat}-${index}`}
                          className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-1.5"
                        >
                          <input
                            value={cat}
                            onChange={(e) =>
                              renameCategory(cat, e.target.value)
                            }
                            className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-[13px]"
                          />
                          <button
                            type="button"
                            onClick={() => moveCategory(index, -1)}
                            className="rounded-lg px-2 text-[12px] font-semibold text-zinc-500"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => moveCategory(index, 1)}
                            className="rounded-lg px-2 text-[12px] font-semibold text-zinc-500"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCategory(cat)}
                            className="rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                            aria-label="Excluir categoria"
                          >
                            <Trash2 className="size-3.5" aria-hidden />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-[13px] font-semibold text-zinc-900">
                        {isBeauty ? "Serviços" : "Itens"} · CRUD + IA Vision
                      </h3>
                      <button
                        type="button"
                        onClick={addItem}
                        className="inline-flex h-9 items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 text-[12px] font-semibold text-zinc-800 hover:bg-zinc-50"
                      >
                        <Plus className="size-3.5" aria-hidden />
                        Add item
                      </button>
                    </div>
                    <div className="mb-3 flex flex-wrap gap-2">
                      <span className="w-full text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">
                        Escada inteligente de migração
                      </span>
                      {([17, 10, 5] as const).map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyMigrationDiscount(pct)}
                          className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-800"
                        >
                          −{pct}% nos preços
                        </button>
                      ))}
                    </div>
                    <ul className="space-y-3">
                      {items.map((item, index) => (
                        <li
                          key={item.id}
                          className={`rounded-2xl border border-zinc-200/80 bg-[#FAFAFA] p-3 ${
                            item.pausado ? "opacity-60" : ""
                          }`}
                        >
                          <div className="flex gap-3">
                            <label className="relative flex size-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-white">
                              {item.photoUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.photoUrl}
                                  alt=""
                                  className="h-full w-full object-cover"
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
                              <input
                                value={item.nome}
                                onChange={(e) =>
                                  patchItem(index, { nome: e.target.value })
                                }
                                placeholder="Nome do item"
                                className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px] outline-none focus:border-zinc-400"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <select
                                  value={item.categoria}
                                  onChange={(e) =>
                                    patchItem(index, {
                                      categoria: e.target.value,
                                    })
                                  }
                                  className="h-9 rounded-lg border border-zinc-200 bg-white px-2 text-[12px]"
                                >
                                  {categoriasOrdem.map((c) => (
                                    <option key={c} value={c}>
                                      {c}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  value={item.preco}
                                  onChange={(e) =>
                                    patchItem(index, { preco: e.target.value })
                                  }
                                  placeholder="Preço R$"
                                  inputMode="decimal"
                                  className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px]"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  value={item.precoDe}
                                  onChange={(e) =>
                                    patchItem(index, {
                                      precoDe: e.target.value,
                                    })
                                  }
                                  placeholder="De R$ (riscado)"
                                  inputMode="decimal"
                                  className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px]"
                                />
                                {isBeauty ? (
                                  <input
                                    value={item.duracaoMin}
                                    onChange={(e) =>
                                      patchItem(index, {
                                        duracaoMin: e.target.value,
                                      })
                                    }
                                    placeholder="Duração min"
                                    inputMode="numeric"
                                    className="h-9 rounded-lg border border-zinc-200 bg-white px-2.5 text-[13px]"
                                  />
                                ) : (
                                  <span />
                                )}
                              </div>
                              <textarea
                                value={item.descricao}
                                onChange={(e) =>
                                  patchItem(index, {
                                    descricao: e.target.value,
                                  })
                                }
                                rows={2}
                                placeholder="Descrição detalhada"
                                className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-[13px]"
                              />
                              <ComplementosGruposEditor
                                groups={item.complementos_grupos || []}
                                onChange={(next) =>
                                  patchItem(index, { complementos_grupos: next })
                                }
                              />
                              <div className="flex flex-wrap gap-2">
                                <label className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-semibold">
                                  <input
                                    type="checkbox"
                                    checked={item.destaque}
                                    onChange={(e) =>
                                      patchItem(index, {
                                        destaque: e.target.checked,
                                      })
                                    }
                                  />
                                  Mais Pedido
                                </label>
                                <label className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-semibold">
                                  <input
                                    type="checkbox"
                                    checked={item.pausado}
                                    onChange={(e) =>
                                      patchItem(index, {
                                        pausado: e.target.checked,
                                      })
                                    }
                                  />
                                  Pausar
                                </label>
                              </div>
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
                                className="inline-flex w-full items-center justify-center rounded-lg bg-zinc-950 px-2.5 py-2 text-[11px] font-semibold text-white opacity-100 transition hover:bg-zinc-800 disabled:opacity-40"
                              >
                                {IA_GERAR_BOTAO_LABEL}
                              </button>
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
                  </div>
                </section>
              ) : null}

              {tab === "operacao" ? (
                <section className="space-y-3">
                  <h3 className="text-[13px] font-semibold text-zinc-900">
                    Funcionamento &{" "}
                    {isBeauty ? "agenda" : "entrega"}
                  </h3>
                  <label className={label}>
                    Horário de funcionamento
                    <input
                      value={horario}
                      onChange={(e) => {
                        setHorario(e.target.value);
                        emitLive({
                          content: { horarioFuncionamento: e.target.value },
                        });
                      }}
                      placeholder="Seg a Dom · 18h às 23h30"
                      className={field}
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-3 py-3 text-[14px] font-semibold text-[#0a0a0a]">
                    Aberto agora
                    <input
                      type="checkbox"
                      checked={lojaAberta}
                      onChange={(e) => {
                        setLojaAberta(e.target.checked);
                        emitLive({
                          content: { loja_aberta: e.target.checked },
                        });
                      }}
                      className="size-4 accent-zinc-950"
                    />
                  </label>
                  <label className={label}>
                    Tempo estimado de{" "}
                    {isBeauty ? "atendimento" : "entrega"}
                    <input
                      value={etaTexto}
                      onChange={(e) => {
                        setEtaTexto(e.target.value);
                        emitLive({ content: { eta_texto: e.target.value } });
                      }}
                      placeholder={
                        isBeauty ? "40–60 min" : "25–40 min"
                      }
                      className={field}
                    />
                  </label>
                  {!isBeauty ? (
                    <>
                      <label className={label}>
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
                          className={field}
                        />
                      </label>
                      <label className={label}>
                        Taxa fixa de entrega (R$)
                        <input
                          value={taxaEntrega}
                          onChange={(e) => {
                            setTaxaEntrega(e.target.value);
                            emitLive({
                              content: {
                                taxa_entrega: parsePriceInput(e.target.value),
                              },
                            });
                          }}
                          inputMode="decimal"
                          className={field}
                        />
                      </label>
                      <label className={label}>
                        Frete grátis a partir de (R$)
                        <input
                          value={freteGratisMin}
                          onChange={(e) => {
                            setFreteGratisMin(e.target.value);
                            emitLive({
                              content: {
                                frete_gratis_min: parsePriceInput(
                                  e.target.value,
                                ),
                              },
                            });
                          }}
                          inputMode="decimal"
                          className={field}
                        />
                      </label>
                    </>
                  ) : (
                    <p className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[12px] text-zinc-600">
                      Nos nichos de serviços, use a duração por item na aba
                      Cardápio/Serviços e o horário acima para a agenda.
                    </p>
                  )}
                </section>
              ) : null}

              {tab === "pagamentos" ? (
                <section className="space-y-3">
                  <h3 className="text-[13px] font-semibold text-zinc-900">
                    Pagamentos & salvar
                  </h3>
                  <label className="flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-3 py-3 text-[14px] font-semibold text-[#0a0a0a]">
                    Pedido pelo WhatsApp
                    <input
                      type="checkbox"
                      checked={pedidoWhatsapp}
                      onChange={(e) => {
                        setPedidoWhatsapp(e.target.checked);
                        emitLive({
                          content: { pedido_whatsapp: e.target.checked },
                        });
                      }}
                      className="size-4 accent-zinc-950"
                    />
                  </label>
                  <label className="flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-3 py-3 text-[14px] font-semibold text-[#0a0a0a]">
                    Pagamento online (Pix / Cartão)
                    <input
                      type="checkbox"
                      checked={pagamentoOnline}
                      onChange={(e) => {
                        setPagamentoOnline(e.target.checked);
                        emitLive({
                          content: { pagamento_online: e.target.checked },
                        });
                      }}
                      className="size-4 accent-zinc-950"
                    />
                  </label>
                  <label className={label}>
                    Chave Pix direta
                    <input
                      value={chavePix}
                      onChange={(e) => {
                        setChavePix(e.target.value);
                        emitLive({ content: { chavePix: e.target.value } });
                      }}
                      placeholder="CPF, e-mail, telefone ou aleatória"
                      className={field}
                      autoComplete="off"
                    />
                  </label>
                  <p className="text-[12px] font-medium leading-relaxed text-zinc-800">
                    Use o botão abaixo para persistir tudo no Supabase (prévias)
                    ou no estado ao vivo + localStorage (demos).
                  </p>
                </section>
              ) : null}

              {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                  {error}
                </p>
              ) : null}
            </div>

            <div className="border-t border-zinc-200/80 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {handsOn && onPublish ? (
                <div className="mb-3 space-y-3">
                  <TermsAcceptCheckbox
                    checked={publishTerms}
                    onChange={setPublishTerms}
                  />
                  <button
                    type="button"
                    disabled={publishBusy || saving || !publishTerms}
                    onClick={() => {
                      void (async () => {
                        const ok = await save({ keepOpen: true });
                        if (ok) onPublish();
                      })();
                    }}
                    className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-emerald-600 text-[14px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {publishBusy
                      ? "Abrindo checkout…"
                      : publishLabel || "Publicar Minha Loja"}
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                disabled={saving}
                onClick={() => void save()}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[14px] font-semibold text-white transition hover:bg-black disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Salvando…
                  </>
                ) : (
                  "💾 Salvar Todas as Alterações Agora"
                )}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}

/** Demo-only studio: live try + localStorage persistence + CTA to create. */
export type DemoStudioState = {
  storeName: string;
  slogan: string;
  horario: string;
  pedidoMinimo: string;
  whatsapp: string;
  instagram?: string;
  endereco?: string;
  lojaAberta?: boolean;
  etaTexto?: string;
  taxaEntrega?: string;
  freteGratisMin?: string;
  pedidoWhatsapp?: boolean;
  pagamentoOnline?: boolean;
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
    precoDe?: number;
    categoria: string;
    photoUrl: string;
    destaque: boolean;
    badge?: string;
    pausado?: boolean;
    duracaoMin?: number;
    adicionais?: CatalogAddon[];
    complementos_grupos?: ComplementGroup[];
  }>;
  categoriasOrdem?: string[];
  catalogoImportado?: boolean;
};

export const DEMO_PUBLISH_RESUME_KEY = "myn-demo-publish-v1";

export type DemoPublishResume = {
  nicho: string;
  plan: 1 | 2;
  state?: DemoStudioState;
};

type DemoStudioProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  nicho: string;
  nicheLabel: string;
  state: DemoStudioState;
  onChange: (next: DemoStudioState) => void;
  /** @deprecated kept for callers — publish is now inline (plans + Stripe). */
  createAccountHref?: string;
  cidade?: string;
  /** Resume after Google OAuth (`?publish=1&plan=`). */
  resumePublish?: { plan: 1 | 2 } | null;
  onResumePublishConsumed?: () => void;
};

type DemoPublishPhase = "edit" | "plans" | "auth" | "checkout";

export function DemoLiveStudio({
  open,
  onOpenChange,
  nicho,
  nicheLabel,
  state,
  onChange,
  createAccountHref: _createAccountHref = "/#criar",
  cidade = "Brasil",
  resumePublish = null,
  onResumePublishConsumed,
}: DemoStudioProps) {
  void _createAccountHref;
  const [tab, setTab] = useState<StudioTab>("identidade");
  const [publishPhase, setPublishPhase] = useState<DemoPublishPhase>("edit");
  const [selectedPlan, setSelectedPlan] = useState<1 | 2 | null>(null);
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [emailLocked, setEmailLocked] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const backgroundFileRef = useRef<File | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const monthlyReais = Math.round(PRECO_MENSAL_CENTAVOS / 100);
  const bannerSuggestions = useMemo(() => {
    const pack = getNichePhotoPack(nicho);
    const urls = [
      pack.heroUrl,
      ...pack.items.slice(0, 5).map((i) => i.photoUrl),
    ].filter(Boolean);
    return Array.from(new Set(urls)).slice(0, 6);
  }, [nicho]);

  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(`${DEMO_STORAGE_KEY}:${nicho}`);
      if (!raw) return;
      const parsed = JSON.parse(raw) as DemoStudioState;
      if (parsed?.storeName) onChange({ ...state, ...parsed });
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, nicho]);

  useEffect(() => {
    if (!open) {
      setPublishPhase("edit");
      setSelectedPlan(null);
      setPublishError(null);
      setPublishBusy(false);
      setAuthBusy(false);
      setTermsAccepted(false);
      setEmailLocked(false);
      return;
    }
    if (resumePublish?.plan === 1 || resumePublish?.plan === 2) {
      setSelectedPlan(resumePublish.plan);
      setPublishPhase("checkout");
      setPublishError(null);
      onResumePublishConsumed?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resumePublish?.plan]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      try {
        const supabase = createSupabaseBrowserClient();
        const { data } = await supabase.auth.getUser();
        const email = data.user?.email?.trim().toLowerCase() || "";
        if (cancelled || !email) return;
        setCheckoutEmail(email);
        setEmailLocked(true);
        if (publishPhase === "auth" && selectedPlan) {
          setPublishPhase("checkout");
        }
      } catch {
        /* ignore — auth optional until Google step */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, publishPhase, selectedPlan]);

  if (!open) return null;

  function patch(partial: Partial<DemoStudioState>) {
    const current = stateRef.current;
    const next = { ...current, ...partial };
    onChange(next);
    stateRef.current = next;
    try {
      const stored = { ...next };
      if (String(stored.backgroundUrl || "").startsWith("blob:")) {
        stored.backgroundUrl = String(current.backgroundUrl || "").startsWith(
          "blob:",
        )
          ? ""
          : current.backgroundUrl;
      }
      localStorage.setItem(
        `${DEMO_STORAGE_KEY}:${nicho}`,
        JSON.stringify(stored),
      );
    } catch {
      /* ignore quota */
    }
  }

  function rememberUploadedBackground(file: File, previewUrl: string, themeId: string) {
    backgroundFileRef.current = file;
    patch({ backgroundTheme: themeId, backgroundUrl: previewUrl });
    void uploadFundo4k(file)
      .then((saved) => {
        backgroundFileRef.current = null;
        patch({
          backgroundTheme: saved.background_theme || themeId,
          backgroundUrl: saved.url,
        });
        setPublishError(null);
      })
      .catch((err: unknown) => {
        setPublishError(
          err instanceof Error
            ? err.message
            : "Não foi possível guardar o fundo 4K.",
        );
      });
  }

  function applyImportedMenu(
    menu: CardapioImportado,
    mode: "replace" | "append",
  ) {
    const added = catalogoFromImport(menu).map((item) => ({
      id: item.id,
      label: item.nome,
      descricao: item.descricao,
      preco: item.preco,
      categoria: item.categoria || "Geral",
      photoUrl: item.photoUrl || item.imagemUrl || "",
      destaque: Boolean(item.destaque),
      ...(item.adicionais?.length ? { adicionais: item.adicionais } : {}),
    }));
    if (!added.length) {
      throw new Error("Nenhum item veio nessa leitura.");
    }
    const importedCats = added.map((item) => item.categoria || "Geral");
    const nextCats =
      mode === "replace"
        ? Array.from(new Set(importedCats))
        : Array.from(
            new Set([...(state.categoriasOrdem || []), ...importedCats]),
          );
    patch({
      items: mode === "replace" ? added : [...state.items, ...added],
      categoriasOrdem: nextCats,
      catalogoImportado: true,
      storeName:
        menu.nomeLoja && !state.storeName.trim()
          ? menu.nomeLoja
          : state.storeName,
    });
  }

  function applyDiscount(pct: 17 | 10 | 5) {
    patch({
      items: state.items.map((row) => {
        if (!(row.preco > 0)) return row;
        const de = row.precoDe && row.precoDe > 0 ? row.precoDe : row.preco;
        return {
          ...row,
          precoDe: de,
          preco: Math.round(row.preco * (1 - pct / 100) * 100) / 100,
        };
      }),
    });
  }

  function closeStudio() {
    setPublishPhase("edit");
    setSelectedPlan(null);
    setPublishError(null);
    onOpenChange(false);
  }

  function selectPlanAndContinue(plan: 1 | 2) {
    setSelectedPlan(plan);
    setPublishError(null);
    if (emailLocked && checkoutEmail) {
      setPublishPhase("checkout");
      return;
    }
    setPublishPhase("auth");
  }

  function savePublishResume(plan: 1 | 2) {
    try {
      const payload: DemoPublishResume = { nicho, plan, state };
      sessionStorage.setItem(DEMO_PUBLISH_RESUME_KEY, JSON.stringify(payload));
      localStorage.setItem(
        `${DEMO_STORAGE_KEY}:${nicho}`,
        JSON.stringify(state),
      );
    } catch {
      /* ignore quota */
    }
  }

  async function continueWithGoogle() {
    if (!selectedPlan) {
      setPublishError("Escolha o Plano 1 ou o Plano 2 para continuar.");
      return;
    }
    setAuthBusy(true);
    setPublishError(null);
    try {
      savePublishResume(selectedPlan);
      const next = `/demo/${encodeURIComponent(nicho)}?publish=1&plan=${selectedPlan}`;
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: authCallbackRedirectTo(next),
          queryParams: { access_type: "offline", prompt: "consent" },
        },
      });
      if (error) throw error;
    } catch (err) {
      setPublishError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir o login Google. Tente de novo.",
      );
      setAuthBusy(false);
    }
  }

  async function runInlineCheckout() {
    if (!selectedPlan) {
      setPublishError("Escolha o Plano 1 ou o Plano 2 para continuar.");
      return;
    }
    if (!termsAccepted) {
      setPublishError(
        "Aceite os Termos de Uso e a Política de Privacidade para continuar.",
      );
      return;
    }
    const email = checkoutEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setPublishError("Informe um e-mail válido para o checkout seguro.");
      return;
    }
    const nome = String(state.storeName || "").trim();
    if (!nome) {
      setPublishError("Informe o nome da loja na aba Identidade.");
      return;
    }

    setPublishBusy(true);
    setPublishError(null);
    try {
      const gate = await ensureGoogleThenEdit({
        returnPath:
          typeof window !== "undefined"
            ? `${window.location.pathname}${window.location.search}`
            : "/",
      });
      if (!gate.ready) {
        setPublishBusy(false);
        return;
      }
      try {
        localStorage.setItem(
          `${DEMO_STORAGE_KEY}:${nicho}`,
          JSON.stringify(state),
        );
      } catch {
        /* ignore */
      }

      const domainType = selectedPlan === 2 ? "paid" : "free";
      const tipoDominio =
        selectedPlan === 2 ? "dominio_proprio" : "subdominio_gratis";
      const slug =
        sanitizeDomainSlug(nome) ||
        sanitizeDomainSlug(nicho) ||
        `loja${Date.now().toString(36).slice(-4)}`;

      const form = new FormData();
      form.set("nomeEmpresa", nome);
      form.set("whatsapp", String(state.whatsapp || "").replace(/\D+/g, ""));
      form.set("cidade", String(cidade || "Brasil").trim() || "Brasil");
      form.set("dominio", slug);
      form.set("tipo_dominio", tipoDominio);
      form.set("modoPrincipal", "loja");
      form.set("descricao", String(state.slogan || "").trim());
      form.set("corPrimaria", String(state.brandColor || "#18181B"));
      form.set("lojista_email", email);
      form.set(
        "catalogoManual",
        JSON.stringify(
          (state.items || []).map((item) => ({
            nome: item.label,
            descricao: item.descricao,
            preco: String(item.preco ?? ""),
            categoria: item.categoria || "Geral",
            ...(item.photoUrl ? { photoUrl: item.photoUrl, imagemUrl: item.photoUrl } : {}),
            ...(item.adicionais?.length ? { adicionais: item.adicionais } : {}),
            ...(item.complementos_grupos?.length
              ? { complementos_grupos: item.complementos_grupos }
              : {}),
          })),
        ),
      );
      if (state.catalogoImportado) form.set("catalogoImportado", "1");
      const banner = String(state.bannerPreview || "").trim();
      if (banner && !banner.startsWith("blob:")) {
        form.set("hero_photo_url", banner);
      }
      const bg = String(state.backgroundUrl || "").trim();
      const bgTheme = String(state.backgroundTheme || "").trim();
      const bgMotion =
        looksLikeVideoUrl(bg) ||
        looksLikeGifUrl(bg) ||
        bg.startsWith("data:video/");
      if (bgTheme) form.set("background_theme", bgTheme);
      if (bg && !bg.startsWith("blob:")) {
        form.set("background_url", bg);
        form.set("background_video_url", bgMotion ? bg : "");
        form.set("background_type", bgMotion ? "video" : "photo");
      } else if (backgroundFileRef.current) {
        form.set("background", backgroundFileRef.current);
      }

      const genRes = await fetch("/api/generate-site", {
        method: "POST",
        body: form,
      });
      const genData = (await genRes.json()) as {
        id?: string;
        error?: string;
      };
      if (!genRes.ok || !genData.id) {
        throw new Error(
          genData.error ||
            "Não foi possível criar a loja agora. Tente de novo.",
        );
      }

      const payRes = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: genData.id,
          dominio: slug,
          nomeEmpresa: nome,
          emailCliente: email,
          domainType,
          tipo_dominio: tipoDominio,
          acceptedTerms: true,
        }),
      });
      const payData = (await payRes.json()) as {
        url?: string;
        error?: string;
        message?: string;
      };
      if (!payRes.ok || !payData.url) {
        throw new Error(
          payData.message ||
            payData.error ||
            "Não foi possível abrir o checkout. Tente de novo.",
        );
      }
      window.location.href = payData.url;
    } catch (err) {
      setPublishError(
        err instanceof Error
          ? err.message
          : "Falha ao iniciar o pagamento. Tente novamente.",
      );
      setPublishBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Estúdio de personalização total (demo)"
    >
      <button
        type="button"
        aria-label="Fechar"
        className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
        onClick={closeStudio}
      />
      <aside className="relative flex h-full w-full max-w-lg flex-col bg-white text-[#0a0a0a] shadow-2xl [color-scheme:light]">
        <div className="flex items-center justify-between border-b border-zinc-200/80 px-5 py-3.5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-700">
              Demo ao vivo · {nicheLabel}
            </p>
            <h2 className="text-[16px] font-semibold text-[#0a0a0a]">
              {publishPhase === "plans"
                ? "Escolha seu plano"
                : publishPhase === "auth"
                  ? "Entrar com Google"
                  : publishPhase === "checkout"
                    ? "Checkout seguro"
                    : "Personalizar Minha Loja Agora"}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeStudio}
            className="inline-flex size-9 items-center justify-center rounded-xl text-zinc-700 hover:bg-zinc-100"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {publishPhase === "edit" ? (
          <div className="flex gap-1 overflow-x-auto border-b border-zinc-100 px-3 py-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-zinc-900 text-white"
                    : "bg-zinc-100 text-zinc-800"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-[#0a0a0a]">
          {publishPhase === "plans" ? (
            <div className="space-y-4">
              <p className="text-[13px] font-medium leading-relaxed text-zinc-800">
                Escolha o plano. Em seguida entre com Google para criar sua
                conta e liberar o checkout seguro.
              </p>
              <button
                type="button"
                onClick={() => selectPlanAndContinue(1)}
                className={`w-full rounded-2xl border-2 p-4 text-left transition ${
                  selectedPlan === 1
                    ? "border-zinc-950 bg-zinc-50"
                    : "border-zinc-300 bg-white hover:border-zinc-500"
                }`}
              >
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-600">
                  Plano 1
                </p>
                <p className="mt-1 text-[16px] font-semibold text-[#0a0a0a]">
                  Subdomínio M Y N
                </p>
                <p className="mt-2 text-[1.5rem] font-semibold tabular-nums text-[#0a0a0a]">
                  R$ {OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS}
                  <span className="ml-1 text-[13px] font-medium text-zinc-600">
                    hoje
                  </span>
                </p>
                <p className="mt-1 text-[13px] font-medium text-zinc-700">
                  Depois R$ {monthlyReais}/mês após 30 dias · 0% de comissão M Y
                  N
                </p>
              </button>
              <button
                type="button"
                onClick={() => selectPlanAndContinue(2)}
                className={`relative w-full rounded-2xl border-2 p-4 text-left transition ${
                  selectedPlan === 2
                    ? "border-zinc-950 bg-zinc-50"
                    : "border-zinc-900 bg-white hover:border-zinc-700"
                }`}
              >
                <span className="absolute -top-2.5 left-4 rounded-full bg-zinc-950 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Recomendado
                </span>
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-600">
                  Plano 2
                </p>
                <p className="mt-1 text-[16px] font-semibold text-[#0a0a0a]">
                  Domínio .com.br + Google
                </p>
                <p className="mt-2 text-[1.5rem] font-semibold tabular-nums text-[#0a0a0a]">
                  R$ {OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS}
                  <span className="ml-1 text-[13px] font-medium text-zinc-600">
                    hoje
                  </span>
                </p>
                <p className="mt-1 text-[13px] font-medium text-zinc-700">
                  Ativação com domínio próprio · depois R$ {monthlyReais}/mês
                  após 30 dias
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPublishPhase("edit");
                  setPublishError(null);
                }}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-300 text-[13px] font-semibold text-zinc-800"
              >
                Voltar a personalizar
              </button>
            </div>
          ) : null}

          {publishPhase === "auth" && selectedPlan ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-300 bg-zinc-50 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-600">
                  Plano escolhido
                </p>
                <p className="mt-1 text-[15px] font-semibold text-[#0a0a0a]">
                  {selectedPlan === 1
                    ? `Plano 1 · Subdomínio · R$ ${OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS} hoje`
                    : `Plano 2 · Domínio .com.br · R$ ${OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS} hoje`}
                </p>
              </div>
              <p className="text-[13px] font-medium leading-relaxed text-zinc-800">
                Entre com Google para cadastrar sua conta automaticamente.
                Depois do pagamento você acessa a loja no painel com o mesmo
                login.
              </p>
              {publishError ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-800">
                  {publishError}
                </p>
              ) : null}
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void continueWithGoogle()}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[14px] font-semibold text-white hover:bg-black disabled:opacity-60"
              >
                {authBusy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : null}
                {authBusy ? "Abrindo Google…" : "Continuar com Google"}
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  setPublishPhase("plans");
                  setPublishError(null);
                }}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-300 text-[13px] font-semibold text-zinc-800"
              >
                Trocar plano
              </button>
            </div>
          ) : null}

          {publishPhase === "checkout" && selectedPlan ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-300 bg-zinc-50 p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-600">
                  Plano escolhido
                </p>
                <p className="mt-1 text-[15px] font-semibold text-[#0a0a0a]">
                  {selectedPlan === 1
                    ? `Plano 1 · Subdomínio · R$ ${OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS} hoje`
                    : `Plano 2 · Domínio .com.br · R$ ${OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS} hoje`}
                </p>
                <p className="mt-1 text-[13px] font-medium text-zinc-700">
                  Loja: {state.storeName || "Sua loja"} · depois R${" "}
                  {monthlyReais}/mês após 30 dias
                </p>
              </div>
              <label className="block text-[12px] font-semibold text-zinc-900">
                E-mail da conta
                <input
                  type="email"
                  value={checkoutEmail}
                  onChange={(e) => setCheckoutEmail(e.target.value)}
                  readOnly={emailLocked}
                  placeholder="seu@email.com"
                  className={`mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500 ${
                    emailLocked ? "bg-zinc-50 text-zinc-700" : ""
                  }`}
                />
              </label>
              {emailLocked ? (
                <p className="text-[12px] font-medium text-zinc-600">
                  Conta Google vinculada. Após o pagamento, use este login no
                  painel para acessar sua loja.
                </p>
              ) : null}
              <TermsAcceptCheckbox
                checked={termsAccepted}
                onChange={setTermsAccepted}
                id="demo-studio-aceitou-termos"
              />
              {publishError ? (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-medium text-red-800">
                  {publishError}
                </p>
              ) : null}
              <button
                type="button"
                disabled={publishBusy}
                onClick={() => void runInlineCheckout()}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[14px] font-semibold text-white hover:bg-black disabled:opacity-60"
              >
                {publishBusy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Check className="size-4" aria-hidden />
                )}
                {publishBusy
                  ? "Abrindo checkout seguro…"
                  : `Pagar R$ ${
                      selectedPlan === 1
                        ? OFFICIAL_DIRECT_SETUP_SUBDOMAIN_REAIS
                        : OFFICIAL_DIRECT_SETUP_DOMAIN_REAIS
                    } e publicar`}
              </button>
              <button
                type="button"
                disabled={publishBusy}
                onClick={() => {
                  setPublishPhase("plans");
                  setPublishError(null);
                }}
                className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-300 text-[13px] font-semibold text-zinc-800"
              >
                Trocar plano
              </button>
            </div>
          ) : null}

          {publishPhase === "edit" ? (
            <>
          <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] font-medium leading-relaxed text-amber-950">
            Experimente 100% da loja ao vivo. Alterações ficam nesta demo
            (localStorage). Para publicar de verdade, escolha o plano abaixo.
          </p>

          {tab === "identidade" ? (
            <div className="space-y-3">
              <label className="block text-[12px] font-semibold text-zinc-900">
                Nome
                <input
                  value={state.storeName}
                  onChange={(e) => patch({ storeName: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                Slogan
                <input
                  value={state.slogan}
                  onChange={(e) => patch({ slogan: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                WhatsApp
                <input
                  value={maskWhatsapp(state.whatsapp)}
                  onChange={(e) =>
                    patch({ whatsapp: e.target.value.replace(/\D+/g, "") })
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                Instagram
                <input
                  value={state.instagram || ""}
                  onChange={(e) => patch({ instagram: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                Endereço
                <input
                  value={state.endereco || ""}
                  onChange={(e) => patch({ endereco: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="flex items-center gap-3 text-[12px] font-semibold text-zinc-900">
                Cor da marca
                <input
                  type="color"
                  value={state.brandColor}
                  onChange={(e) => patch({ brandColor: e.target.value })}
                  className="size-10 cursor-pointer rounded-full border border-zinc-300"
                />
              </label>
              <button
                type="button"
                onClick={() => logoRef.current?.click()}
                className="flex aspect-[16/7] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-400 bg-zinc-50"
              >
                {state.logoPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={state.logoPreview}
                    alt="Logo"
                    className="h-full w-full object-contain p-3"
                  />
                ) : (
                  <span className="text-[13px] font-semibold text-zinc-900">
                    Toque para enviar o logo
                  </span>
                )}
              </button>
              <section className="space-y-3 rounded-2xl border border-zinc-300 bg-zinc-50 p-3.5">
                <div>
                  <h3 className="text-[14px] font-semibold text-[#0a0a0a]">
                    Trocar o Banner da Loja
                  </h3>
                  <p className="mt-1 text-[12px] font-medium leading-relaxed text-zinc-800">
                    Envie uma foto ou escolha um banner 4K do nicho — aparece na
                    capa da prévia na hora.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => bannerRef.current?.click()}
                  className="relative flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-400 bg-white transition hover:border-zinc-900"
                >
                  {state.bannerPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={state.bannerPreview}
                      alt="Banner da loja"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-zinc-900">
                      <ImagePlus className="size-5" aria-hidden />
                      Enviar banner de capa
                    </span>
                  )}
                </button>
                <div className="grid grid-cols-3 gap-2">
                  {bannerSuggestions.map((url) => {
                    const active = state.bannerPreview === url;
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => patch({ bannerPreview: url })}
                        className={`aspect-[4/3] overflow-hidden rounded-lg border-2 ${
                          active
                            ? "border-zinc-900 ring-2 ring-zinc-900/20"
                            : "border-zinc-300 hover:border-zinc-600"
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
              </section>
              <input
                ref={logoRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const c = await compressImageFile(f, { maxWidth: 800 });
                    patch({ logoPreview: URL.createObjectURL(c) });
                  } catch {
                    patch({ logoPreview: URL.createObjectURL(f) });
                  }
                }}
              />
              <input
                ref={bannerRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const c = await compressImageFile(f, { maxWidth: 1600 });
                    patch({ bannerPreview: URL.createObjectURL(c) });
                  } catch {
                    patch({ bannerPreview: URL.createObjectURL(f) });
                  }
                }}
              />
            </div>
          ) : null}

          {tab === "tema" ? (
            <BackgroundThemeGallery
              nicho={nicho}
              dense
              activeThemeId={state.backgroundTheme}
              activeBackgroundUrl={state.backgroundUrl}
              onSelectTheme={(theme) => {
                backgroundFileRef.current = null;
                patch({
                  backgroundTheme: theme.id,
                  backgroundUrl:
                    theme.kind === "video"
                      ? theme.videoUrl || ""
                      : theme.kind === "photo"
                        ? theme.imageUrl || ""
                        : "",
                });
              }}
              onUploadBackground={(file, objectUrl) => {
                rememberUploadedBackground(file, objectUrl, "custom_upload");
              }}
              onUploadGif={(file, objectUrl) => {
                const isVideo =
                  file.type.startsWith("video/") ||
                  /\.mp4$/i.test(file.name);
                rememberUploadedBackground(
                  file,
                  objectUrl,
                  isVideo ? "custom_gif_video" : "custom_gif",
                );
              }}
            />
          ) : null}

          {tab === "cardapio" ? (
            <div className="space-y-3">
              <ImportarCardapioStudio nicho={nicho} onApply={applyImportedMenu} />
              <div className="flex flex-wrap gap-2">
                {([17, 10, 5] as const).map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => applyDiscount(pct)}
                    className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[12px] font-semibold text-emerald-800"
                  >
                    −{pct}%
                  </button>
                ))}
              </div>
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
                        <div className="grid grid-cols-2 gap-2">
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
                                          Number.parseFloat(e.target.value) ||
                                          0,
                                      }
                                    : row,
                                ),
                              })
                            }
                            className="h-9 w-full rounded-lg border border-zinc-200 px-2 text-[13px]"
                          />
                          <input
                            type="number"
                            step="0.01"
                            value={item.precoDe || ""}
                            placeholder="De R$"
                            onChange={(e) =>
                              patch({
                                items: state.items.map((row) =>
                                  row.id === item.id
                                    ? {
                                        ...row,
                                        precoDe:
                                          Number.parseFloat(e.target.value) ||
                                          undefined,
                                      }
                                    : row,
                                ),
                              })
                            }
                            className="h-9 w-full rounded-lg border border-zinc-200 px-2 text-[13px]"
                          />
                        </div>
                      </div>
                    </div>
                    <ComplementosGruposEditor
                      groups={item.complementos_grupos || []}
                      onChange={(next) =>
                        patch({
                          items: state.items.map((row) =>
                            row.id === item.id
                              ? { ...row, complementos_grupos: next }
                              : row,
                          ),
                        })
                      }
                    />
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
            </div>
          ) : null}

          {tab === "operacao" ? (
            <div className="space-y-3">
              <label className="block text-[12px] font-semibold text-zinc-900">
                Horário
                <input
                  value={state.horario}
                  onChange={(e) => patch({ horario: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-3 py-3 text-[14px] font-semibold text-[#0a0a0a]">
                Aberto agora
                <input
                  type="checkbox"
                  checked={state.lojaAberta !== false}
                  onChange={(e) => patch({ lojaAberta: e.target.checked })}
                  className="size-4 accent-zinc-950"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                Tempo estimado
                <input
                  value={state.etaTexto || ""}
                  onChange={(e) => patch({ etaTexto: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                Pedido mín. (R$)
                <input
                  value={state.pedidoMinimo}
                  onChange={(e) => patch({ pedidoMinimo: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                Taxa entrega (R$)
                <input
                  value={state.taxaEntrega || ""}
                  onChange={(e) => patch({ taxaEntrega: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
              <label className="block text-[12px] font-semibold text-zinc-900">
                Frete grátis a partir de (R$)
                <input
                  value={state.freteGratisMin || ""}
                  onChange={(e) => patch({ freteGratisMin: e.target.value })}
                  className="mt-1 h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-[14px] font-medium text-[#0a0a0a] outline-none placeholder:text-zinc-500 focus:border-zinc-500"
                />
              </label>
            </div>
          ) : null}

          {tab === "pagamentos" ? (
            <div className="space-y-3">
              <label className="flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-3 py-3 text-[14px] font-semibold text-[#0a0a0a]">
                Pedido pelo WhatsApp
                <input
                  type="checkbox"
                  checked={state.pedidoWhatsapp !== false}
                  onChange={(e) => patch({ pedidoWhatsapp: e.target.checked })}
                  className="size-4 accent-zinc-950"
                />
              </label>
              <label className="flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-3 py-3 text-[14px] font-semibold text-[#0a0a0a]">
                Pagamento online (Pix / Cartão)
                <input
                  type="checkbox"
                  checked={Boolean(state.pagamentoOnline)}
                  onChange={(e) =>
                    patch({ pagamentoOnline: e.target.checked })
                  }
                  className="size-4 accent-zinc-950"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem(
                      `${DEMO_STORAGE_KEY}:${nicho}`,
                      JSON.stringify(state),
                    );
                  } catch {
                    /* ignore */
                  }
                  onOpenChange(false);
                }}
                className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#18181B] text-[14px] font-semibold text-white"
              >
                💾 Salvar Todas as Alterações Agora
              </button>
            </div>
          ) : null}
            </>
          ) : null}
        </div>

        {publishPhase === "edit" ? (
          <div className="space-y-2 border-t border-zinc-200/80 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => {
                setPublishPhase("plans");
                setPublishError(null);
              }}
              className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#18181B] text-[14px] font-semibold text-white hover:bg-black"
            >
              Criar conta e publicar esta loja
            </button>
            <button
              type="button"
              onClick={closeStudio}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-zinc-300 text-[13px] font-semibold text-zinc-800"
            >
              Continuar testando
            </button>
          </div>
        ) : null}
      </aside>
    </div>
  );
}

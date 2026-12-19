"use client";

import {
  ArrowLeft,
  ArrowRight,
  Beef,
  Fish,
  IceCreamCone,
  Loader2,
  Pizza,
  Scissors,
  Sparkles,
  Store,
  UtensilsCrossed,
  Wand2,
  Wine,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { TermsAcceptCheckbox } from "@/components/saas/TermsAcceptCheckbox";
import { ImportarCardapioButton } from "@/components/saas/ImportarCardapioButton";
import { BackgroundThemeGallery } from "@/components/saas/storefront/BackgroundThemeGallery";
import { vt } from "@/components/saas/VitrineShell";
import { getBackgroundTheme } from "@/lib/saas/background-themes";
import { compressImageFile } from "@/lib/saas/compress-image";
import { sanitizeDomainSlug } from "@/lib/saas/domain";
import {
  beginGoogleLoginForEdit,
  getBrowserAuthUser,
} from "@/lib/saas/google-edit-auth";
import { getNichePhotoPack } from "@/lib/saas/niche-photos";
import {
  catalogoFromImport,
  contarItensImportados,
  type CardapioImportado,
} from "@/lib/saas/cardapio-importado";
import { resolvePreviaDemoMedia } from "@/lib/saas/previa-demo-media";
import { uploadFundo4k } from "@/lib/saas/upload-fundo";
import {
  formatCidadeUf,
  lookupViaCep,
  maskCep,
} from "@/lib/saas/viacep";
import {
  formatBRLFromCentavos,
  isAfiliadoCodigoAtivo,
  PRECO_MENSAL_CENTAVOS,
  resolveAffiliateCustomPricing,
  resolveOfficialDirectPricing,
} from "@/lib/saas/afiliados";

const DRAFT_KEY = "myn-create-wizard-v1";

type CreationMode = "express" | "personalizada";
type NicheId =
  | "hamburgueria"
  | "pizzaria"
  | "sushi"
  | "acai"
  | "bebidas"
  | "marmitaria"
  | "salao"
  | "unhas"
  | "barbearia"
  | "loja";

const NICHES: {
  id: NicheId;
  label: string;
  Icon: typeof Beef;
}[] = [
  { id: "hamburgueria", label: "Hamburgueria", Icon: Beef },
  { id: "pizzaria", label: "Pizzaria", Icon: Pizza },
  { id: "sushi", label: "Sushi", Icon: Fish },
  { id: "acai", label: "Açaí", Icon: IceCreamCone },
  { id: "bebidas", label: "Disk Bebidas", Icon: Wine },
  { id: "marmitaria", label: "Marmitaria", Icon: UtensilsCrossed },
  { id: "salao", label: "Salão & Beleza", Icon: Sparkles },
  { id: "unhas", label: "Manicure & Unhas", Icon: Scissors },
  { id: "barbearia", label: "Barbearia", Icon: Scissors },
  { id: "loja", label: "Outro Negócio", Icon: Store },
];

type Draft = {
  step: 1 | 2 | 3;
  nomeEmpresa: string;
  nicho: NicheId | "";
  mode: CreationMode | null;
  whatsapp: string;
  email: string;
  cep: string;
  rua: string;
  bairro: string;
  cidade: string;
  uf: string;
  onlyCity: boolean;
  termsAccepted: boolean;
  bannerUrl: string;
  backgroundTheme: string;
  backgroundUrl: string;
};

function maskWhatsapp(raw: string): string {
  const d = raw.replace(/\D+/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function emptyDraft(): Draft {
  return {
    step: 1,
    nomeEmpresa: "",
    nicho: "",
    mode: null,
    whatsapp: "",
    email: "",
    cep: "",
    rua: "",
    bairro: "",
    cidade: "",
    uf: "",
    onlyCity: false,
    termsAccepted: false,
    bannerUrl: "",
    backgroundTheme: "",
    backgroundUrl: "",
  };
}

const fieldClass =
  "mt-1.5 h-12 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-[15px] font-medium text-zinc-950 outline-none placeholder:text-zinc-400 focus:border-zinc-950 focus:ring-2 focus:ring-zinc-900/10";
const labelClass = "block text-[13px] font-medium text-zinc-900";

export function CleanCreateWizard() {
  const router = useRouter();
  const search = useSearchParams();
  const plano = String(search.get("plano") || "").trim();
  const ref = String(search.get("ref") || "").trim();
  const setupFromLink = String(
    search.get("imp") ||
      search.get("setup") ||
      search.get("setup_fee") ||
      search.get("preco") ||
      "",
  ).trim();
  const hasPartner = isAfiliadoCodigoAtivo(ref);
  const domainType = plano === "2" ? "paid" : "free";
  const activationPricing = hasPartner
    ? resolveAffiliateCustomPricing({
        domainType,
        setupFee: setupFromLink || undefined,
      })
    : resolveOfficialDirectPricing({ domainType });
  const monthlyLabel = formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS);
  const setupLabel = formatBRLFromCentavos(activationPricing.setupFeeCentavos);
  const initialModo = String(search.get("modo") || "")
    .trim()
    .toLowerCase();
  const [importedMenu, setImportedMenu] = useState<CardapioImportado | null>(null);

  const [draft, setDraft] = useState<Draft>(() => {
    const base = emptyDraft();
    if (initialModo === "express") base.mode = "express";
    if (
      initialModo === "personalizada" ||
      initialModo === "detalhada" ||
      initialModo === "detalhado"
    ) {
      base.mode = "personalizada";
    }
    return base;
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cepBusy, setCepBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [bannerPreview, setBannerPreview] = useState("");
  const logoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const backgroundFileRef = useRef<File | null>(null);
  const hydrated = useRef(false);

  const pack = useMemo(
    () => getNichePhotoPack(draft.nicho || "hamburgueria"),
    [draft.nicho],
  );
  const demoMedia = useMemo(
    () =>
      resolvePreviaDemoMedia(draft.nicho || "hamburgueria", {
        storeName: draft.nomeEmpresa || "Loja",
        accentHex: pack.accentHex,
      }),
    [draft.nicho, draft.nomeEmpresa, pack.accentHex],
  );
  const bannerOptions = useMemo(() => {
    const urls = [
      demoMedia.still4kUrl,
      pack.heroUrl,
      ...pack.items.slice(0, 4).map((i) => i.photoUrl),
    ].filter(Boolean);
    return Array.from(new Set(urls)).slice(0, 6);
  }, [demoMedia.still4kUrl, pack]);

  function patch(partial: Partial<Draft>) {
    setDraft((prev) => {
      const next = { ...prev, ...partial };
      try {
        const stored = { ...next };
        if (String(stored.backgroundUrl || "").startsWith("blob:")) {
          stored.backgroundUrl = String(prev.backgroundUrl || "").startsWith(
            "blob:",
          )
            ? ""
            : prev.backgroundUrl;
        }
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(stored));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Draft;
        if (parsed?.nomeEmpresa || parsed?.nicho || parsed?.mode) {
          setDraft((prev) => ({ ...prev, ...parsed }));
        }
      }
    } catch {
      /* ignore */
    }
    void (async () => {
      const user = await getBrowserAuthUser();
      if (user?.email) {
        setDraft((prev) => {
          const next = {
            ...prev,
            email: prev.email || user.email || "",
          };
          try {
            sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
          } catch {
            /* ignore */
          }
          return next;
        });
      }
      if (search.get("resume") === "1" || search.get("google") === "1") {
        const params = new URLSearchParams(search.toString());
        params.delete("resume");
        params.delete("google");
        params.delete("claim");
        params.delete("error");
        const qs = params.toString();
        router.replace(qs ? `/criar-loja?${qs}` : "/criar-loja", {
          scroll: false,
        });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (draft.bannerUrl || bannerFile) return;
    if (bannerOptions[0]) {
      setBannerPreview(bannerOptions[0]);
      patch({ bannerUrl: bannerOptions[0] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bannerOptions.join("|")]);

  useEffect(() => {
    if (draft.backgroundTheme) return;
    if (!demoMedia.backgroundTheme) return;
    patch({
      backgroundTheme: demoMedia.backgroundTheme,
      backgroundUrl: demoMedia.backgroundMotionUrl || "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoMedia.backgroundTheme, demoMedia.backgroundMotionUrl]);

  async function onCepBlur() {
    const digits = draft.cep.replace(/\D+/g, "");
    if (digits.length !== 8 || draft.onlyCity) return;
    setCepBusy(true);
    setError(null);
    const hit = await lookupViaCep(digits);
    setCepBusy(false);
    if (!hit) {
      setError("Não encontramos este CEP. Confira ou informe só a cidade.");
      return;
    }
    patch({
      rua: hit.logradouro || "",
      bairro: hit.bairro || "",
      cidade: hit.localidade || "",
      uf: hit.uf || "",
    });
  }

  function validateStep(step: 1 | 2 | 3): string | null {
    if (step === 1) {
      if (draft.nomeEmpresa.trim().length < 2) {
        return "Informe o nome da sua loja para continuar.";
      }
      if (!draft.nicho) return "Escolha o segmento do seu negócio.";
      if (!draft.mode) {
        return "Escolha Express com IA ou Personalizado.";
      }
      return null;
    }
    if (step === 2) {
      if (draft.whatsapp.replace(/\D+/g, "").length < 10) {
        return "Informe um WhatsApp válido com DDD.";
      }
      const mail = draft.email.trim().toLowerCase();
      if (!mail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
        return "Informe um e-mail válido ou continue com Google.";
      }
      if (draft.onlyCity) {
        if (draft.cidade.trim().length < 2) {
          return "Informe a cidade da loja.";
        }
      } else {
        const digits = draft.cep.replace(/\D+/g, "");
        if (digits.length !== 8 && draft.cidade.trim().length < 2) {
          return "Informe o CEP ou a cidade da loja.";
        }
        if (digits.length === 8 && draft.cidade.trim().length < 2) {
          return "Aguarde o preenchimento do CEP ou informe a cidade.";
        }
      }
      return null;
    }
    if (!draft.termsAccepted) {
      return "Aceite os Termos de Uso e a Política de Privacidade.";
    }
    return null;
  }

  function goNext() {
    const err = validateStep(draft.step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    if (draft.step < 3) patch({ step: (draft.step + 1) as 1 | 2 | 3 });
  }

  function goBack() {
    setError(null);
    if (draft.step > 1) patch({ step: (draft.step - 1) as 1 | 2 | 3 });
  }

  async function continueWithGoogle() {
    setGoogleBusy(true);
    setError(null);
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      const params = new URLSearchParams();
      if (plano === "1" || plano === "2") params.set("plano", plano);
      if (ref) params.set("ref", ref);
      params.set("resume", "1");
      await beginGoogleLoginForEdit({
        returnPath: `/criar-loja?${params.toString()}`,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível abrir o Google. Tente de novo.",
      );
      setGoogleBusy(false);
    }
  }

  async function generate(opts?: { studio?: boolean }) {
    const studio = Boolean(opts?.studio);
    if (!studio) {
      const err = validateStep(3);
      if (err) {
        setError(err);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const nomeEmpresa = (
        studio
          ? String(search.get("nome") || "").trim() || "Minha Loja"
          : draft.nomeEmpresa
      ).trim();
      const nichoParam = String(search.get("nicho") || "")
        .trim()
        .toLowerCase();
      const nicho = studio
        ? nichoParam || "hamburgueria"
        : draft.nicho || "hamburgueria";
      const nichePack = getNichePhotoPack(nicho);
      const media = resolvePreviaDemoMedia(nicho, {
        storeName: nomeEmpresa,
        accentHex: nichePack.accentHex,
      });
      const cidadeLabel = studio
        ? "Sua cidade"
        : draft.onlyCity
          ? draft.cidade.trim()
          : formatCidadeUf(draft.cidade, draft.uf) ||
            draft.cidade.trim() ||
            "Brasil";
      const slug =
        sanitizeDomainSlug(nomeEmpresa) ||
        sanitizeDomainSlug(nicho) ||
        `loja${Date.now().toString(36).slice(-4)}`;
      const tipoDominio =
        plano === "2" ? "dominio_proprio" : "subdominio_gratis";

      const importedRows = importedMenu ? catalogoFromImport(importedMenu) : [];
      const catalogoManual = importedRows.length
        ? importedRows.map((item) => ({
            nome: item.nome,
            descricao: item.descricao,
            preco: String(item.preco),
            categoria: item.categoria,
            photoUrl: item.photoUrl || item.imagemUrl || "",
            imagemUrl: item.imagemUrl || "",
            adicionais: item.adicionais || [],
          }))
        : nichePack.items.slice(0, 8).map((item) => ({
            nome: item.label,
            descricao: item.descricao,
            preco: String(item.preco),
            categoria: item.categoria || "Geral",
            photoUrl: item.photoUrl,
          }));

      const form = new FormData();
      form.set("nomeEmpresa", nomeEmpresa);
      form.set(
        "whatsapp",
        studio ? "11999999999" : draft.whatsapp.replace(/\D+/g, ""),
      );
      form.set("cidade", cidadeLabel);
      form.set("dominio", slug);
      form.set("tipo_dominio", tipoDominio);
      form.set(
        "descricao",
        studio
          ? `Loja ${nomeEmpresa} modelada no estúdio ao vivo`
          : draft.mode === "express"
            ? `Delivery de ${nomeEmpresa} em ${cidadeLabel}`
            : `Loja ${nomeEmpresa} · ${nicho} em ${cidadeLabel}`,
      );
      form.set("nicho", nicho);
      form.set("objetivo", "catalogo");
      form.set("arquitetura", "impacto_local");
      form.set("estiloVisual", "delivery_comercial");
      form.set("templateLoja", "delivery_rapido");
      form.set("layoutTipo", "");
      form.set("layout_tipo", "");
      form.set("paletaPreset", "custom");
      form.set("corPrimaria", nichePack.accentHex || media.brandColor);
      form.set("corSecundaria", "#F59E0B");
      form.set("useLogoPalette", "0");
      form.set(
        "categoriasOrdem",
        JSON.stringify(
          importedRows.length
            ? Array.from(new Set(importedRows.map((item) => item.categoria || "Geral")))
            : Array.from(
                new Set(nichePack.items.map((i) => i.categoria || "Geral")),
              ),
        ),
      );
      form.set("modulos", JSON.stringify(["localizacao"]));
      form.set("modoPrincipal", "loja");
      form.set("tipoSite", "completo");
      form.set("make_previa", "1");
      form.set("as_previa", "1");
      form.set("lojista_email", draft.email.trim().toLowerCase());
      form.set("delivery_mode", "both");
      form.set("uberDirectOptIn", "0");
      form.set("own_delivery_fee_type", "fixed");
      form.set("own_delivery_fixed_fee", "899");
      form.set("own_delivery_estimated_minutes", "40");
      form.set("catalogoManual", JSON.stringify(catalogoManual));
      if (importedRows.length) form.set("catalogoImportado", "1");
      form.set(
        "hero_photo_url",
        bannerFile
          ? ""
          : draft.bannerUrl ||
              bannerPreview ||
              media.still4kUrl ||
              nichePack.heroUrl,
      );
      const bgThemeId =
        draft.backgroundTheme || media.backgroundTheme || "classic_light";
      const bgTheme = getBackgroundTheme(bgThemeId);
      const bgUrl =
        draft.backgroundUrl ||
        (bgTheme.kind === "video" ? bgTheme.videoUrl || "" : "") ||
        (bgTheme.kind === "photo" ? bgTheme.imageUrl || "" : "") ||
        media.backgroundMotionUrl ||
        "";
      const chosenBg = bgUrl.startsWith("blob:") ? "" : bgUrl;
      const chosenMotion =
        /\.(mp4|webm|mov|gif)(\?|#|$)/i.test(chosenBg) ||
        chosenBg.startsWith("data:video/");
      form.set("background_theme", bgThemeId);
      if (chosenBg) {
        form.set("background_url", chosenBg);
        form.set("background_video_url", chosenMotion ? chosenBg : "");
        form.set("background_type", chosenMotion ? "video" : "photo");
      }
      form.set(
        "background_poster_url",
        media.backgroundPosterUrl || "",
      );
      if (studio) form.set("studio", "1");
      if (backgroundFileRef.current && !chosenBg) {
        form.set("background", backgroundFileRef.current);
      }
      if (ref) form.set("afiliado_ref", ref);
      if (hasPartner) {
        form.set("setup_fee", String(activationPricing.setupFee));
      }
      if (!draft.onlyCity && draft.rua.trim()) {
        form.set(
          "enderecoSugestao",
          [draft.rua, draft.bairro, cidadeLabel].filter(Boolean).join(" · "),
        );
      }
      if (logoFile) form.set("logo", logoFile);
      if (bannerFile) form.set("banner", bannerFile);

      const res = await fetch("/api/generate-site", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        id?: string;
        previaSlug?: string;
        error?: string;
        linked?: boolean;
      };
      if (!res.ok || !data.id) {
        throw new Error(
          data.error ||
            "Não foi possível gerar a vitrine agora. Tente de novo.",
        );
      }
      if (!data.linked) {
        try {
          await fetch("/api/painel/claim-site", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ siteId: data.id }),
          });
        } catch {
          /* ignore */
        }
      }
      try {
        sessionStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
      const slugOut = data.previaSlug || slug;
      router.push(
        `/previa/${encodeURIComponent(slugOut)}?editar=1${
          studio ? "&studio=1" : ""
        }`,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Falha ao gerar a vitrine. Tente novamente.",
      );
      setBusy(false);
    }
  }

  async function onPickLogo(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setLogoFile(compressed);
      setLogoPreview(URL.createObjectURL(compressed));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível ler a logo.",
      );
    }
  }

  async function onPickBanner(file: File | null) {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setBannerFile(compressed);
      const url = URL.createObjectURL(compressed);
      setBannerPreview(url);
      patch({ bannerUrl: "" });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível ler o banner.",
      );
    }
  }

  const studioLaunch = useRef(false);
  useEffect(() => {
    if (initialModo !== "studio" || studioLaunch.current) return;
    studioLaunch.current = true;
    void generate({ studio: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialModo]);

  const progressPct = (draft.step / 3) * 100;

  if (initialModo === "studio") {
    return (
      <main className={`${vt.main} scroll-mt-24`}>
        <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center text-center">
          {error ? (
            <>
              <p className="text-[15px] font-medium text-red-600">{error}</p>
              <button
                type="button"
                onClick={() => {
                  studioLaunch.current = false;
                  void generate({ studio: true });
                }}
                className="mt-4 inline-flex h-11 items-center rounded-full bg-zinc-950 px-5 text-[14px] font-semibold text-white"
              >
                Tentar abrir o estúdio de novo
              </button>
            </>
          ) : (
            <>
              <Loader2 className="size-6 animate-spin text-zinc-900" aria-hidden />
              <p className="mt-4 text-[15px] font-semibold text-zinc-950">
                Abrindo o Estúdio Mãos na Massa…
              </p>
              <p className="mt-1 text-[13px] text-zinc-500">
                A prévia abre com capa, cardápio e complementos prontos para você modelar.
              </p>
            </>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className={`${vt.main} scroll-mt-24`}>
      <div className="mx-auto max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
          {plano === "2"
            ? "Plano 2 · Domínio .com.br"
            : plano === "1"
              ? "Plano 1 · Subdomínio M Y N"
              : "Criar minha loja"}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-950 md:text-4xl">
          Monte sua vitrine em 3 passos
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-zinc-600">
          Rápido, limpo e sem formulário eterno — no estilo das melhores
          experiências de cadastro.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ["1", "free", "Plano 1 · Subdomínio M Y N"],
              ["2", "paid", "Plano 2 · Domínio .com.br"],
            ] as const
          ).map(([id, domain, label]) => {
            const quote = hasPartner
              ? resolveAffiliateCustomPricing({
                  domainType: domain,
                  setupFee: setupFromLink || undefined,
                })
              : resolveOfficialDirectPricing({ domainType: domain });
            const active = (plano === "2" ? "2" : "1") === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(search.toString());
                  next.set("plano", id);
                  router.replace(`/criar-loja?${next.toString()}`);
                }}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  active
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400"
                }`}
              >
                <span className="block text-[12px] font-semibold">{label}</span>
                <span className="mt-1 block text-[18px] font-semibold tracking-tight">
                  {formatBRLFromCentavos(quote.setupFeeCentavos)}
                  <span className="text-[12px] font-medium opacity-80">
                    {" "}
                    na ativação
                  </span>
                </span>
                <span
                  className={`mt-0.5 block text-[12px] ${active ? "text-zinc-300" : "text-zinc-500"}`}
                >
                  {monthlyLabel}/mês após 30 dias
                </span>
              </button>
            );
          })}
        </div>
        {hasPartner ? (
          <p className="mt-3 inline-flex rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-[11px] font-medium text-zinc-600">
            Condição promocional do parceiro
            {setupFromLink
              ? ` · ativação ${setupLabel}`
              : plano === "2"
                ? " · piso do domínio próprio"
                : " · condição do subdomínio"}
          </p>
        ) : null}

        <div className="mt-6">
          <div className="flex items-center justify-between text-[12px] font-semibold text-zinc-700">
            <span>
              Passo {draft.step} de 3
            </span>
            <span className="text-zinc-500">
              {draft.step === 1
                ? "Seu negócio"
                : draft.step === 2
                  ? "Contato & localização"
                  : "Identidade & gerar"}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full rounded-full bg-zinc-950 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="mt-6 rounded-3xl border border-zinc-200 bg-white p-5 shadow-[0_2px_24px_rgba(24,24,27,0.04)] sm:p-8">
          {draft.step === 1 ? (
            <div className="space-y-6">
              <label className={labelClass}>
                Nome da Loja ou Profissional
                <input
                  value={draft.nomeEmpresa}
                  onChange={(e) => patch({ nomeEmpresa: e.target.value })}
                  placeholder="Ex: Brava Smash Burger ou Studio Ana Nails"
                  className={fieldClass}
                  autoFocus
                />
              </label>

              <div>
                <p className={labelClass}>Segmento / Nicho Visual</p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {NICHES.map(({ id, label, Icon }) => {
                    const selected = draft.nicho === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setImportedMenu(null);
                          patch({ nicho: id, bannerUrl: "" });
                        }}
                        className={`flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition ${
                          selected
                            ? "border-zinc-950 bg-zinc-950 text-white"
                            : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400"
                        }`}
                      >
                        <Icon
                          className={`size-5 ${selected ? "text-white" : "text-zinc-700"}`}
                          strokeWidth={1.75}
                          aria-hidden
                        />
                        <span className="text-[13px] font-semibold leading-snug">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className={labelClass}>Modo de criação</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => patch({ mode: "express" })}
                    className={`rounded-2xl border p-4 text-left transition ${
                      draft.mode === "express"
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white hover:border-zinc-400"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide opacity-80">
                      <Zap className="size-3.5" aria-hidden />
                      2 min
                    </span>
                    <span className="mt-1 block text-[15px] font-semibold">
                      Express com IA
                    </span>
                    <span
                      className={`mt-1 block text-[13px] ${
                        draft.mode === "express"
                          ? "text-white/75"
                          : "text-zinc-600"
                      }`}
                    >
                      A IA monta produtos, preços e capa 4K automaticamente.
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => patch({ mode: "personalizada" })}
                    className={`rounded-2xl border p-4 text-left transition ${
                      draft.mode === "personalizada"
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white hover:border-zinc-400"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide opacity-80">
                      <Wand2 className="size-3.5" aria-hidden />
                      Passo a passo
                    </span>
                    <span className="mt-1 block text-[15px] font-semibold">
                      Personalizado
                    </span>
                    <span
                      className={`mt-1 block text-[13px] ${
                        draft.mode === "personalizada"
                          ? "text-white/75"
                          : "text-zinc-600"
                      }`}
                    >
                      Escolher logo, banner, cores e fundo 4K agora.
                    </span>
                  </button>
                </div>
              </div>
              <ImportarCardapioButton
                nicho={draft.nicho}
                onImported={(menu) => {
                  setImportedMenu(menu);
                  if (menu.nomeLoja && !draft.nomeEmpresa.trim()) {
                    patch({ nomeEmpresa: menu.nomeLoja });
                  }
                }}
              />
              {importedMenu ? (
                <p className="text-[13px] font-medium text-emerald-700">
                  {contarItensImportados(importedMenu)} itens prontos para a prévia.
                </p>
              ) : null}
            </div>
          ) : null}

          {draft.step === 2 ? (
            <div className="space-y-5">
              <label className={labelClass}>
                WhatsApp da Loja
                <input
                  value={maskWhatsapp(draft.whatsapp)}
                  onChange={(e) =>
                    patch({
                      whatsapp: e.target.value.replace(/\D+/g, "").slice(0, 11),
                    })
                  }
                  inputMode="tel"
                  placeholder="(14) 99999-9999"
                  className={fieldClass}
                />
              </label>

              <div>
                <label className={labelClass}>
                  E-mail do Responsável
                  <input
                    type="email"
                    value={draft.email}
                    onChange={(e) => patch({ email: e.target.value })}
                    placeholder="seu@email.com"
                    className={fieldClass}
                  />
                </label>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => void continueWithGoogle()}
                  className={`${vt.btnBlackGlass} mt-3 h-11 w-full text-[14px]`}
                >
                  {googleBusy ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : null}
                  Continuar com Google
                </button>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-4">
                <label className="flex items-center gap-2 text-[13px] font-semibold text-zinc-900">
                  <input
                    type="checkbox"
                    checked={draft.onlyCity}
                    onChange={(e) => patch({ onlyCity: e.target.checked })}
                    className="size-4 rounded border-zinc-300"
                  />
                  Não tenho ponto físico — informar só cidade
                </label>

                {!draft.onlyCity ? (
                  <div className="mt-3 space-y-3">
                    <label className={labelClass}>
                      CEP
                      <input
                        value={maskCep(draft.cep)}
                        onChange={(e) =>
                          patch({
                            cep: e.target.value.replace(/\D+/g, "").slice(0, 8),
                          })
                        }
                        onBlur={() => void onCepBlur()}
                        inputMode="numeric"
                        placeholder="00000-000"
                        className={fieldClass}
                      />
                      {cepBusy ? (
                        <span className="mt-1 inline-flex items-center gap-1 text-[12px] text-zinc-500">
                          <Loader2 className="size-3 animate-spin" />
                          Buscando endereço…
                        </span>
                      ) : null}
                    </label>
                    {draft.rua || draft.bairro ? (
                      <p className="text-[13px] font-medium text-zinc-700">
                        {[draft.rua, draft.bairro]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    <div className="grid grid-cols-3 gap-2">
                      <label className={`${labelClass} col-span-2`}>
                        Cidade
                        <input
                          value={draft.cidade}
                          onChange={(e) => patch({ cidade: e.target.value })}
                          className={fieldClass}
                        />
                      </label>
                      <label className={labelClass}>
                        UF
                        <input
                          value={draft.uf}
                          onChange={(e) =>
                            patch({
                              uf: e.target.value
                                .replace(/[^a-zA-Z]/g, "")
                                .slice(0, 2)
                                .toUpperCase(),
                            })
                          }
                          className={fieldClass}
                          maxLength={2}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <label className={`${labelClass} mt-3`}>
                    Cidade / UF
                    <input
                      value={draft.cidade}
                      onChange={(e) => patch({ cidade: e.target.value })}
                      placeholder="Bauru, SP"
                      className={fieldClass}
                    />
                  </label>
                )}
              </div>
            </div>
          ) : null}

          {draft.step === 3 ? (
            <div className="space-y-5">
              {importedMenu ? (
                <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-[13px] font-medium text-emerald-800">
                  A prévia sai com {contarItensImportados(importedMenu)} itens lidos do cardápio.
                </p>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className={labelClass}>Logo (opcional)</p>
                  <button
                    type="button"
                    onClick={() => logoRef.current?.click()}
                    className="mt-1.5 flex h-28 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-zinc-300 bg-zinc-50"
                  >
                    {logoPreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoPreview}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="text-[13px] font-medium text-zinc-500">
                        Enviar logo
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
                  <p className={labelClass}>Banner / capa 4K</p>
                  <button
                    type="button"
                    onClick={() => bannerRef.current?.click()}
                    className="mt-1.5 flex h-28 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-zinc-300 bg-zinc-50"
                  >
                    {bannerPreview || draft.bannerUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={bannerPreview || draft.bannerUrl}
                        alt=""
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="text-[13px] font-medium text-zinc-500">
                        Enviar banner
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

              <div>
                <p className={labelClass}>Ou escolha uma capa pronta do nicho</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {bannerOptions.map((url) => {
                    const selected =
                      !bannerFile &&
                      (draft.bannerUrl === url || bannerPreview === url);
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => {
                          setBannerFile(null);
                          setBannerPreview(url);
                          patch({ bannerUrl: url });
                        }}
                        className={`overflow-hidden rounded-xl border-2 ${
                          selected
                            ? "border-zinc-950"
                            : "border-transparent ring-1 ring-zinc-200"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt=""
                          className="aspect-[4/3] w-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-zinc-50/60 p-3 sm:p-4">
                <BackgroundThemeGallery
                  nicho={draft.nicho || "hamburgueria"}
                  activeThemeId={
                    draft.backgroundTheme || demoMedia.backgroundTheme
                  }
                  activeBackgroundUrl={
                    draft.backgroundUrl || demoMedia.backgroundMotionUrl
                  }
                  dense
                  onSelectTheme={(theme) => {
                    backgroundFileRef.current = null;
                    const nextUrl =
                      theme.kind === "video" && theme.videoUrl
                        ? theme.videoUrl
                        : theme.kind === "photo" && theme.imageUrl
                          ? theme.imageUrl
                          : "";
                    patch({
                      backgroundTheme: theme.id,
                      backgroundUrl: nextUrl,
                    });
                  }}
                  onUploadBackground={(file, objectUrl) => {
                    backgroundFileRef.current = file;
                    patch({
                      backgroundTheme: "custom_upload",
                      backgroundUrl: objectUrl,
                    });
                    void uploadFundo4k(file)
                      .then((saved) => {
                        backgroundFileRef.current = null;
                        patch({
                          backgroundTheme: saved.background_theme,
                          backgroundUrl: saved.url,
                        });
                      })
                      .catch((err: unknown) => {
                        setError(
                          err instanceof Error
                            ? err.message
                            : "Não foi possível guardar o fundo 4K.",
                        );
                      });
                  }}
                  onUploadGif={(file, objectUrl) => {
                    backgroundFileRef.current = file;
                    const isVideo =
                      file.type.startsWith("video/") ||
                      /\.mp4$/i.test(file.name);
                    patch({
                      backgroundTheme: isVideo
                        ? "custom_gif_video"
                        : "custom_gif",
                      backgroundUrl: objectUrl,
                    });
                    void uploadFundo4k(file)
                      .then((saved) => {
                        backgroundFileRef.current = null;
                        patch({
                          backgroundTheme: saved.background_theme,
                          backgroundUrl: saved.url,
                        });
                      })
                      .catch((err: unknown) => {
                        setError(
                          err instanceof Error
                            ? err.message
                            : "Não foi possível guardar o fundo 4K.",
                        );
                      });
                  }}
                />
              </div>

              <TermsAcceptCheckbox
                checked={draft.termsAccepted}
                onChange={(next) => patch({ termsAccepted: next })}
                id="clean-create-termos"
              />
            </div>
          ) : null}

          {error ? (
            <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-medium text-amber-950">
              {error}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap items-center gap-2">
            {draft.step > 1 ? (
              <button
                type="button"
                onClick={goBack}
                disabled={busy}
                className={vt.btnGhost}
              >
                <ArrowLeft className="size-4" aria-hidden />
                Voltar
              </button>
            ) : (
              <Link href="/#criar" className={vt.btnGhost}>
                <ArrowLeft className="size-4" aria-hidden />
                Voltar
              </Link>
            )}
            <div className="flex-1" />
            {draft.step < 3 ? (
              <button
                type="button"
                onClick={goNext}
                className={`${vt.btnBlackGlass} min-w-[9rem]`}
              >
                Continuar
                <ArrowRight className="size-4" aria-hidden />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void generate()}
                className={`${vt.btnBlackGlass} min-w-[12rem] text-[14px]`}
              >
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Sparkles className="size-4" aria-hidden />
                )}
                {busy ? "Gerando vitrine…" : "Gerar Minha Vitrine 4K Agora"}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

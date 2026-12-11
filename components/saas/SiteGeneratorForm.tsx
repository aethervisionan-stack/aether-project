"use client";

import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Utensils,
  Wand2,
  X,
  Zap,
} from "lucide-react";
import { ClientAuthPanel } from "@/components/saas/ClientAuthPanel";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";
import {
  sanitizeDomainSlug,
  type TipoDominio,
} from "@/lib/saas/domain";
import { DomainTipoSelector } from "@/components/saas/DomainTipoSelector";
import { compressImageFile } from "@/lib/saas/compress-image";
import {
  analyzeProductPhotoSafe,
  IA_ANALISANDO_LABEL,
  IA_GERAR_BOTAO_LABEL,
  isGenericProductName,
  shouldFillDescricaoFromIa,
} from "@/lib/saas/descrever-foto-client";
import { extractLogoPalette, type LogoPalette } from "@/lib/saas/logo-palette";
import { buildHeroBanner } from "@/lib/saas/hero-banner";
import { getNichePhotoPack } from "@/lib/saas/niche-photos";
import {
  IFOOD_EXPRESS_COLORS,
  MODOS_PRINCIPAIS,
  tipoSiteFromModo,
  type ManualCatalogDraft,
  type ModoPrincipal,
  type RecursoVenda,
} from "@/lib/saas/commerce";
import {
  ESTILOS_VISUAIS,
  estiloToArquitetura,
  estiloToTemplateLoja,
  type EstiloVisual,
} from "@/lib/saas/estilo-visual";
import {
  paletteFromPreset,
  type ObjetivoSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";
import { AjudaLabel } from "@/components/saas/AjudaTooltip";
import { CategoryOrganizer } from "@/components/saas/CategoryOrganizer";
import { ConversionPalettes } from "@/components/saas/ConversionPalettes";
import { DomainAvailabilityField } from "@/components/saas/DomainAvailabilityField";
import { UberPickupAddressFields } from "@/components/saas/UberPickupAddressFields";
import { VitrineLogo } from "@/components/VitrineLogo";
import { vt } from "@/components/saas/VitrineShell";
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { readAfiliadoRefClient } from "@/lib/saas/afiliados";

/** Official spaced mark as Express fallback asset (SVG wordmark). */
const VITRINE_DEFAULT_LOGO_PATH = "/vitrine-logo.svg";

type CreationMode = "express" | "personalizada";

type PreviewImage = {
  id: string;
  file: File;
  url: string;
};

const STEPS = [
  { id: 1, label: "Modelo" },
  { id: 2, label: "Identidade" },
  { id: 3, label: "Estilo" },
  { id: 4, label: "Vendas" },
] as const;

const NICHE_CHIPS = [
  "Padaria",
  "Barbearia",
  "Restaurante",
  "Café",
  "Clínica",
  "Pet shop",
  "Salão",
  "Loja",
  "Oficina",
  "Delivery",
];

const LOADING_STEPS = [
  "Analisando seu negócio…",
  "Escrevendo os textos…",
  "Montando o visual…",
  "Organizando o cardápio…",
  "Quase pronto…",
];

export function SiteGeneratorForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const logoInputId = useId();
  const logoRef = useRef<HTMLInputElement>(null);
  const expressItemPhotoRef = useRef<HTMLInputElement>(null);
  const [expressPhotoTarget, setExpressPhotoTarget] = useState<number | null>(
    null,
  );
  const [iaAnalyzingIndex, setIaAnalyzingIndex] = useState<number | null>(null);

  const initialModo = String(searchParams.get("modo") || "")
    .trim()
    .toLowerCase();
  const initialCreationMode: CreationMode | null =
    initialModo === "express"
      ? "express"
      : initialModo === "personalizada" ||
          initialModo === "detalhada" ||
          initialModo === "detalhado"
        ? "personalizada"
        : null;
  const initialPlano = String(searchParams.get("plano") || "").trim();
  const initialTipoDominio: TipoDominio =
    initialPlano === "2" ? "dominio_proprio" : "subdominio_gratis";

  const [creationMode, setCreationMode] = useState<CreationMode | null>(
    initialCreationMode,
  );
  const [step, setStep] = useState(1);
  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cidade, setCidade] = useState("");
  const [dominio, setDominio] = useState("");
  /** When false, slug stays synced from the company name (Brava Smash Burger → bravasmashburger). */
  const [slugTouched, setSlugTouched] = useState(false);
  const [tipoDominio, setTipoDominio] =
    useState<TipoDominio>(initialTipoDominio);
  const [descricao, setDescricao] = useState("");
  const [objetivo, setObjetivo] = useState<ObjetivoSite>("catalogo");
  const [modoPrincipal, setModoPrincipal] = useState<ModoPrincipal>("loja");
  const [estiloVisual, setEstiloVisual] = useState<EstiloVisual | null>(null);
  const [paletaPreset, setPaletaPreset] =
    useState<PaletaPreset>("vermelho_apetite");
  const [corCustom, setCorCustom] = useState("#EA1D2C");
  const [corSecundaria, setCorSecundaria] = useState("#F59E0B");
  const [useLogoPalette, setUseLogoPalette] = useState(false);
  const [logoPalette, setLogoPalette] = useState<LogoPalette | null>(null);
  const [modoDetalhada, setModoDetalhada] = useState(false);
  const [secondaryColorsOpen, setSecondaryColorsOpen] = useState(false);
  const [chavePix, setChavePix] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<
    "uber_auto" | "own_delivery" | "both" | ""
  >("uber_auto");
  const [ownFeeType, setOwnFeeType] = useState<
    "fixed" | "by_neighborhood" | "free"
  >("fixed");
  const [ownFeeBrl, setOwnFeeBrl] = useState("8.99");
  const [ownEta, setOwnEta] = useState("40");
  const [uberPickupAddress, setUberPickupAddress] = useState("");
  const [uberPickupPhone, setUberPickupPhone] = useState("");
  const [uberPickupComplete, setUberPickupComplete] = useState(false);
  const [categories, setCategories] = useState<string[]>([
    "Lanches",
    "Bebidas",
    "Combos",
  ]);
  const [catalogDrafts, setCatalogDrafts] = useState<ManualCatalogDraft[]>([]);
  const [logo, setLogo] = useState<PreviewImage | null>(null);
  const [extraImages, setExtraImages] = useState<PreviewImage[]>([]);
  const [bannerUrl, setBannerUrl] = useState("");
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState("");
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const [domainOk, setDomainOk] = useState(false);
  const [checkingDomain, setCheckingDomain] = useState(false);

  function applyNomeEmpresa(next: string) {
    setNomeEmpresa(next);
    if (!slugTouched) {
      setDominio(sanitizeDomainSlug(next));
      setDomainOk(false);
    }
  }

  function applyDominioSlug(slug: string) {
    setSlugTouched(true);
    setDominio(slug);
    setDomainOk(false);
  }
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [progress, setProgress] = useState(8);
  const [error, setError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    const modo = String(searchParams.get("modo") || "")
      .trim()
      .toLowerCase();
    const plano = String(searchParams.get("plano") || "").trim();
    if (plano === "2") {
      setTipoDominio("dominio_proprio");
    } else if (plano === "1") {
      setTipoDominio("subdominio_gratis");
    }
    if (modo === "express") {
      setModoDetalhada(false);
      setCreationMode("express");
      setModoPrincipal("loja");
      setObjetivo("catalogo");
      setEstiloVisual("delivery_comercial");
      setCategories(["Destaques"]);
      setUseLogoPalette(false);
    } else if (
      modo === "personalizada" ||
      modo === "detalhada" ||
      modo === "detalhado"
    ) {
      setModoDetalhada(modo === "detalhada" || modo === "detalhado");
      setCreationMode("personalizada");
      setUseLogoPalette(true);
      setStep(1);
    }
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    try {
      const supabase = createSupabaseBrowserClient();
      void supabase.auth.getSession().then(({ data }) => {
        if (!mounted) return;
        setAuthEmail(data.session?.user?.email || null);
        setAuthChecked(true);
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
        if (!mounted) return;
        setAuthEmail(session?.user?.email || null);
        setAuthChecked(true);
      });
      return () => {
        mounted = false;
        sub.subscription.unsubscribe();
      };
    } catch {
      setAuthChecked(true);
      return () => {
        mounted = false;
      };
    }
  }, []);

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      setProgress(8);
      return;
    }
    const stepTimer = window.setInterval(() => {
      setLoadingStep((s) => Math.min(s + 1, LOADING_STEPS.length - 1));
    }, 1800);
    const progressTimer = window.setInterval(() => {
      setProgress((p) => Math.min(p + Math.random() * 9 + 3, 92));
    }, 400);
    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(progressTimer);
    };
  }, [loading]);

  function pickCreationMode(mode: CreationMode) {
    setError(null);
    setCreationMode(mode);
    if (mode === "express") {
      setModoPrincipal("loja");
      setObjetivo("catalogo");
      setEstiloVisual("delivery_comercial");
      setCategories(["Destaques"]);
      setUseLogoPalette(false);
      setStep(1);
    }
  }

  function applyNiche(chip: string) {
    setDescricao((prev) => {
      if (!prev.trim()) {
        return `${chip} em ${cidade || "sua cidade"} — atendimento local e qualidade.`;
      }
      if (prev.toLowerCase().includes(chip.toLowerCase())) return prev;
      return `${chip}. ${prev}`;
    });
    if (chip === "Delivery" || chip === "Restaurante" || chip === "Padaria") {
      setObjetivo("catalogo");
    } else if (chip === "Clínica" || chip === "Barbearia" || chip === "Salão") {
      setObjetivo("agendamento");
    }
  }

  async function setLogoFile(file: File | null) {
    if (logo) URL.revokeObjectURL(logo.url);
    if (!file) {
      setLogo(null);
      setLogoPalette(null);
      return;
    }
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      const url = URL.createObjectURL(compressed);
      setLogo({
        id: `logo-${Date.now()}`,
        file: compressed,
        url,
      });
      setExtracting(true);
      const palette = await extractLogoPalette(compressed);
      setExtracting(false);
      const resolved: LogoPalette = palette || {
        primary: "#ea580c",
        secondary: "#9a3412",
        fundo: "#F8EDE6",
      };
      setLogoPalette(resolved);
      // Prévia detalhada / upload de logo → aplica paleta automaticamente
      setUseLogoPalette(true);
      setPaletaPreset("custom");
      setCorCustom(resolved.primary);
      setCorSecundaria(resolved.secondary);
    } catch (err) {
      setExtracting(false);
      setError(
        err instanceof Error
          ? err.message
          : "Não foi possível usar esta logo. Tente outro arquivo.",
      );
    }
  }

  function canContinue(): boolean {
    if (step === 1) return Boolean(modoPrincipal && estiloVisual);
    if (step === 2) {
      const slugOk =
        sanitizeDomainSlug(dominio).length >= 2 && domainOk && !checkingDomain;
      return Boolean(
        nomeEmpresa.trim() &&
          whatsapp.trim() &&
          cidade.trim() &&
          slugOk &&
          descricao.trim(),
      );
    }
    if (step === 3) return Boolean(estiloVisual);
    if (step === 4) {
      if (modoPrincipal === "loja") {
        if (!chavePix.trim()) return false;
        if (
          (deliveryMode === "uber_auto" || deliveryMode === "both") &&
          !uberPickupComplete
        ) {
          return false;
        }
      }
      return true;
    }
    return false;
  }

  function goNext() {
    setError(null);
    if (!canContinue()) {
      if (step === 1 && !estiloVisual) {
        setError("Escolha um dos 3 estilos visuais para continuar.");
      } else if (step === 2 && checkingDomain) {
        setError("Aguarde a verificação do domínio no Registro.br.");
      } else if (step === 2 && !domainOk) {
        setError(
          "Escolha um domínio .com.br disponível (ou clique numa sugestão livre).",
        );
      } else if (step === 4 && modoPrincipal === "loja") {
        if (!chavePix.trim()) {
          setError(
            "Informe sua Chave Pix para receber o pagamento dos pedidos direto na sua conta (0% de comissão).",
          );
        } else if (
          (deliveryMode === "uber_auto" || deliveryMode === "both") &&
          !uberPickupComplete
        ) {
          setError(
            "Preencha o endereço de retirada (CEP, rua, número, bairro, cidade, UF) e o telefone/WhatsApp da loja.",
          );
        }
      } else {
        setError("Preencha os campos marcados para continuar.");
      }
      return;
    }
    if (step < 4) setStep((s) => s + 1);
    else void submit();
  }

  async function finishGenerate(form: FormData, asLoja: boolean) {
    const res = await fetch("/api/generate-site", {
      method: "POST",
      body: form,
    });
    const data = (await res.json()) as {
      id?: string;
      error?: string;
      linked?: boolean;
    };
    if (!res.ok || !data.id) {
      throw new Error(
        data.error ||
          "Não foi possível gerar o site agora. Tente de novo em instantes.",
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
        /* unauthenticated — ignore */
      }
    }
    void asLoja;
    setProgress(100);
    router.push(`/preview/${data.id}`);
  }

  function canSubmitExpress(): boolean {
    const slugOk =
      sanitizeDomainSlug(dominio).length >= 2 && domainOk && !checkingDomain;
    const uberOk =
      deliveryMode === "own_delivery" ||
      (Boolean(deliveryMode) && uberPickupComplete);
    return Boolean(
      nomeEmpresa.trim() &&
        whatsapp.trim() &&
        cidade.trim() &&
        slugOk &&
        chavePix.trim() &&
        uberOk,
    );
  }

  async function resolveExpressLogo(): Promise<PreviewImage> {
    if (logo) return logo;
    const res = await fetch(VITRINE_DEFAULT_LOGO_PATH);
    if (!res.ok) {
      throw new Error("Logo padrão MYN indisponível. Envie uma logo.");
    }
    const blob = await res.blob();
    const file = new File([blob], "vitrine-logo.svg", {
      type: blob.type || "image/svg+xml",
    });
    return {
      id: "vitrine-default-logo",
      file,
      url: URL.createObjectURL(file),
    };
  }

  async function submitExpress() {
    if (!canSubmitExpress()) {
      if (checkingDomain)
        setError("Aguarde a verificação do endereço da loja.");
      else if (!domainOk)
        setError(
          tipoDominio === "dominio_proprio"
            ? "Escolha um domínio .com.br disponível (ou clique numa sugestão livre)."
            : "Escolha um subdomínio livre (ex.: bravasmashburger.mynewstore.com.br).",
        );
      else if (!sanitizeDomainSlug(dominio))
        setError("Informe o endereço da loja (slug).");
      else if (!chavePix.trim())
        setError(
          "Informe sua Chave Pix para receber o pagamento dos pedidos direto na sua conta (0% de comissão).",
        );
      else if (
        (deliveryMode === "uber_auto" || deliveryMode === "both") &&
        !uberPickupComplete
      )
        setError(
          "Preencha o endereço de retirada (CEP, rua, número, bairro, cidade, UF) e o telefone/WhatsApp da loja.",
        );
      else setError("Preencha nome, WhatsApp, cidade e domínio.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const resolvedLogo = await resolveExpressLogo();
      const autoDesc =
        descricao.trim() ||
        `Delivery de ${nomeEmpresa.trim()} em ${cidade.trim()} — pedidos rápidos pelo cardápio digital.`;
      const cats = categories.length ? categories : ["Destaques"];
      const form = new FormData();
      form.set("nomeEmpresa", nomeEmpresa.trim());
      form.set("whatsapp", whatsapp.trim());
      form.set("cidade", cidade.trim());
      form.set("dominio", sanitizeDomainSlug(dominio));
      form.set("tipo_dominio", tipoDominio);
      form.set("descricao", autoDesc);
      form.set("nicho", autoDesc || nomeEmpresa.trim());
      form.set("objetivo", "catalogo");
      form.set("arquitetura", "impacto_local");
      form.set("estiloVisual", "delivery_comercial");
      form.set("templateLoja", "delivery_rapido");
      // Same storefront shell as landing /demo prévias (StorefrontHero).
      form.set("layoutTipo", "");
      form.set("layout_tipo", "");
      form.set("paletaPreset", "custom");
      form.set("corPrimaria", IFOOD_EXPRESS_COLORS.primary);
      form.set("corSecundaria", IFOOD_EXPRESS_COLORS.secondary);
      form.set("useLogoPalette", "0");
      form.set("categoriasOrdem", JSON.stringify(cats));
      form.set("modulos", JSON.stringify(["localizacao"]));
      form.set("modoPrincipal", "loja");
      form.set("tipoSite", "completo");
      form.set("chavePix", chavePix.trim());
      form.set("lojistaCpfCnpj", "");
      form.set("lojistaRazaoSocial", "");
      form.set("lojistaEmail", "");
      form.set("delivery_mode", deliveryMode || "uber_auto");
      form.set(
        "uberDirectOptIn",
        deliveryMode === "uber_auto" || deliveryMode === "both" ? "1" : "0",
      );
      form.set("own_delivery_fee_type", ownFeeType);
      form.set(
        "own_delivery_fixed_fee",
        String(Math.round((Number(ownFeeBrl) || 0) * 100)),
      );
      form.set("own_delivery_estimated_minutes", ownEta || "40");
      form.set(
        "uber_pickup_address",
        deliveryMode === "uber_auto" || deliveryMode === "both"
          ? uberPickupAddress.trim()
          : "",
      );
      form.set(
        "uber_pickup_phone",
        deliveryMode === "uber_auto" || deliveryMode === "both"
          ? uberPickupPhone.trim()
          : "",
      );
      form.set("tokenGateway", "");
      form.set("tokenWhatsappApi", "");
      const afiliadoRef = readAfiliadoRefClient();
      if (afiliadoRef) form.set("afiliado_ref", afiliadoRef);
      form.set("recursosVendas", JSON.stringify(["loja", "galeria_faq"]));
      form.set(
        "catalogoManual",
        JSON.stringify(
          catalogDrafts
            .filter((d) => d.nome.trim())
            .map(({ nome, preco, categoria, descricao: d }) => ({
              nome,
              preco,
              categoria: categoria.trim() || "Destaques",
              descricao: d,
            })),
        ),
      );
      form.append("imagens", resolvedLogo.file);
      if (bannerFile) {
        form.append(
          "banner",
          await compressImageFile(bannerFile, { maxWidth: 1600 }),
        );
      } else if (bannerUrl.trim()) {
        form.set("hero_photo_url", bannerUrl.trim());
      } else {
        const pack = getNichePhotoPack(descricao || nomeEmpresa);
        if (pack.heroUrl) form.set("hero_photo_url", pack.heroUrl);
      }
      const named = catalogDrafts.filter((d) => d.nome.trim());
      for (let index = 0; index < named.length; index++) {
        const draft = named[index];
        if (draft.imagemFile) {
          form.append(
            `catalogoImagem_${index}`,
            await compressImageFile(draft.imagemFile),
          );
        }
      }
      await finishGenerate(form, true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Algo deu errado ao gerar. Tente novamente.",
      );
      setLoading(false);
    }
  }

  async function submit() {
    if (!estiloVisual) return;
    if (
      modoPrincipal === "loja" &&
      (deliveryMode === "uber_auto" || deliveryMode === "both") &&
      !uberPickupComplete
    ) {
      setError(
        "Preencha o endereço de retirada (CEP, rua, número, bairro, cidade, UF) e o telefone/WhatsApp da loja.",
      );
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const resolvedLogo = await resolveExpressLogo();
      const primary =
        useLogoPalette && logoPalette
          ? logoPalette.primary
          : paletaPreset === "custom"
            ? corCustom
            : paletteFromPreset(paletaPreset).primary;
      const secondary =
        useLogoPalette && logoPalette
          ? logoPalette.secondary
          : corSecundaria || paletteFromPreset(paletaPreset).secondary;
      const fundo =
        useLogoPalette && logoPalette
          ? logoPalette.fundo
          : logoPalette?.fundo || "#F5F5F7";

      const form = new FormData();
      form.set("nomeEmpresa", nomeEmpresa.trim());
      form.set("whatsapp", whatsapp.trim());
      form.set("cidade", cidade.trim());
      form.set("dominio", sanitizeDomainSlug(dominio));
      form.set("tipo_dominio", tipoDominio);
      form.set("descricao", descricao.trim());
      form.set(
        "nicho",
        descricao.trim() || nomeEmpresa.trim() || estiloVisual || "",
      );
      const resolvedObjetivo: ObjetivoSite =
        modoPrincipal === "loja" ? "catalogo" : objetivo;
      form.set("objetivo", resolvedObjetivo);
      form.set("arquitetura", estiloToArquitetura(estiloVisual));
      form.set("estiloVisual", estiloVisual);
      form.set("templateLoja", estiloToTemplateLoja(estiloVisual));
      form.set(
        "paletaPreset",
        useLogoPalette ? "custom" : paletaPreset,
      );
      form.set("corPrimaria", primary);
      form.set("corSecundaria", secondary);
      form.set("corFundo", fundo);
      form.set("useLogoPalette", useLogoPalette ? "1" : "0");
      form.set("categoriasOrdem", JSON.stringify(categories));
      form.set(
        "modulos",
        JSON.stringify(
          modoPrincipal === "site"
            ? ["como_funciona", "localizacao"]
            : ["localizacao"],
        ),
      );
      form.set("modoPrincipal", modoPrincipal);
      form.set("tipoSite", tipoSiteFromModo(modoPrincipal));
      form.set("chavePix", modoPrincipal === "loja" ? chavePix.trim() : "");
      form.set("lojistaCpfCnpj", "");
      form.set("lojistaRazaoSocial", "");
      form.set("lojistaEmail", "");
      form.set(
        "delivery_mode",
        modoPrincipal === "loja" ? deliveryMode || "uber_auto" : "",
      );
      form.set(
        "uberDirectOptIn",
        modoPrincipal === "loja" &&
          (deliveryMode === "uber_auto" || deliveryMode === "both")
          ? "1"
          : "0",
      );
      form.set(
        "own_delivery_fee_type",
        modoPrincipal === "loja" ? ownFeeType : "fixed",
      );
      form.set(
        "own_delivery_fixed_fee",
        modoPrincipal === "loja"
          ? String(Math.round((Number(ownFeeBrl) || 0) * 100))
          : "0",
      );
      form.set(
        "own_delivery_estimated_minutes",
        modoPrincipal === "loja" ? ownEta || "40" : "40",
      );
      form.set(
        "uber_pickup_address",
        modoPrincipal === "loja" &&
          (deliveryMode === "uber_auto" || deliveryMode === "both")
          ? uberPickupAddress.trim()
          : "",
      );
      form.set(
        "uber_pickup_phone",
        modoPrincipal === "loja" &&
          (deliveryMode === "uber_auto" || deliveryMode === "both")
          ? uberPickupPhone.trim()
          : "",
      );
      form.set("tokenGateway", "");
      form.set("tokenWhatsappApi", "");
      const afiliadoRef = readAfiliadoRefClient();
      if (afiliadoRef) {
        form.set("afiliado_ref", afiliadoRef);
      }
      const recursos: RecursoVenda[] =
        modoPrincipal === "loja"
          ? ["loja", "galeria_faq"]
          : ["galeria_faq"];
      if (modoPrincipal === "site" && resolvedObjetivo === "agendamento") {
        recursos.push("agendamento_online");
      }
      form.set("recursosVendas", JSON.stringify(recursos));
      form.set(
        "catalogoManual",
        JSON.stringify(
          modoPrincipal === "loja"
            ? catalogDrafts
                .filter((d) => d.nome.trim())
                .map(({ nome, preco, categoria, descricao: d }) => ({
                  nome,
                  preco,
                  categoria,
                  descricao: d,
                }))
            : [],
        ),
      );

      form.append("imagens", resolvedLogo.file);
      for (const img of extraImages) {
        form.append("imagens", await compressImageFile(img.file));
      }
      if (bannerFile) {
        form.append("banner", await compressImageFile(bannerFile, { maxWidth: 1600 }));
      } else if (bannerUrl.trim()) {
        form.set("hero_photo_url", bannerUrl.trim());
      }

      if (modoPrincipal === "loja") {
        const named = catalogDrafts.filter((d) => d.nome.trim());
        for (let index = 0; index < named.length; index++) {
          const draft = named[index];
          if (draft.imagemFile) {
            form.append(
              `catalogoImagem_${index}`,
              await compressImageFile(draft.imagemFile),
            );
          }
        }
      }

      await finishGenerate(form, modoPrincipal === "loja");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Algo deu errado ao gerar. Tente novamente.",
      );
      setLoading(false);
    }
  }

  const progressPct = (step / 4) * 100;

  const loadingBlock = loading ? (
    <div
      className="mb-5 rounded-2xl border border-zinc-200/80 bg-zinc-50 p-4"
      role="status"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-zinc-800">
          {LOADING_STEPS[loadingStep]}
        </p>
        <span className="text-xs tabular-nums text-zinc-500">
          {Math.round(progress)}%
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-zinc-200">
        <div
          className="h-full rounded-full bg-zinc-900 transition-[width] duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  ) : null;

  const logoUploader = (
    <div>
      <p className="mb-2 text-sm font-medium text-zinc-700">
        Logo <span className="font-normal text-zinc-400">(opcional)</span>
      </p>
      <input
        ref={logoRef}
        id={logoInputId}
        type="file"
        accept="image/*"
        className="sr-only"
        disabled={loading}
        onChange={(e) => {
          const file = e.target.files?.[0] || null;
          e.target.value = "";
          void setLogoFile(file);
        }}
      />
      <button
        type="button"
        disabled={loading}
        onClick={() => logoRef.current?.click()}
        className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 bg-white px-4 py-8 text-sm text-zinc-600"
      >
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logo.url}
            alt="Logo"
            className="size-24 rounded-2xl object-cover shadow-sm"
          />
        ) : (
          <div className="flex h-24 w-full max-w-xs items-center justify-center rounded-2xl bg-[#F5F5F7] px-4 shadow-sm">
            <VitrineLogo size="sm" href={false} />
          </div>
        )}
        <span className="font-semibold text-zinc-900">
          {logo ? "Trocar logo" : "Enviar logo da loja"}
        </span>
        {!logo ? (
          <span className="max-w-sm text-center text-xs text-zinc-400">
            Sem logo, usamos a marca oficial M Y N — discreto e
            editável depois no painel.
          </span>
        ) : null}
        {extracting ? (
          <span className="text-xs text-zinc-400">
            Lendo as cores da logo…
          </span>
        ) : null}
      </button>
      {logo && (
        <button
          type="button"
          className="mt-2 text-xs font-semibold text-red-600"
          onClick={() => void setLogoFile(null)}
          disabled={loading}
        >
          Remover logo
        </button>
      )}
    </div>
  );

  const authAccountBlock = authChecked ? (
    authEmail ? (
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3">
        <BadgeCheck
          className="mt-0.5 size-5 shrink-0 text-emerald-700"
          strokeWidth={1.5}
          aria-hidden
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-emerald-950">
            Conectado como {authEmail}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-emerald-800/80">
            Esta prévia será vinculada à sua conta (owner_id / owner_email) e
            aparecerá em /painel.
          </p>
        </div>
      </div>
    ) : (
      <div className="space-y-3 rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4">
        <div>
          <p className="text-sm font-semibold text-zinc-900">
            Salve na Área do Cliente
          </p>
          <p className="mt-0.5 text-xs text-zinc-500">
            Entre agora para vincular o site à sua conta — ou faça o claim
            depois em /preview.
          </p>
        </div>
        <ClientAuthPanel
          compact
          variant="cliente"
          showModeSwitch
          initialMode="entrar"
          nextPath="/"
          onAuthenticated={(info) => {
            setAuthEmail(info.email || "conta conectada");
          }}
        />
      </div>
    )
  ) : null;

  if (!creationMode) {
    const plano = String(searchParams.get("plano") || "").trim();
    const ref = String(searchParams.get("ref") || "").trim();
    const qs = new URLSearchParams();
    if (plano === "1" || plano === "2") qs.set("plano", plano);
    if (ref) qs.set("ref", ref);
    const escolhaHref = qs.toString()
      ? `/criar-loja?${qs.toString()}`
      : "/criar-loja";
    return (
      <div className="flex min-h-[12rem] flex-col items-start justify-center gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900">
            Escolha o modo de criação
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            Express (1 min — estilo iFood) ou Personalizada (completo).
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push(escolhaHref)}
          className={vt.btnDark}
        >
          Ir para escolha do modo
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
    );
  }

  if (creationMode === "express") {
    return (
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void submitExpress();
        }}
        className="flex min-h-[28rem] flex-col"
      >
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
              <Utensils className="size-3.5" aria-hidden />
              Passo a Passo de Criação · MYN
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900">
              Loja delivery em 1 minuto
            </h2>
            <p className={`mt-1 ${vt.subtitle}`}>
              Visual limpo pronto para pedidos — logo MYN se você não enviar a sua.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setError(null);
              const plano = String(searchParams.get("plano") || "").trim();
              const ref = String(searchParams.get("ref") || "").trim();
              const qs = new URLSearchParams();
              if (plano === "1" || plano === "2") qs.set("plano", plano);
              if (ref) qs.set("ref", ref);
              router.push(
                qs.toString() ? `/criar-loja?${qs.toString()}` : "/criar-loja",
              );
            }}
            className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-zinc-500 hover:bg-zinc-50"
          >
            Trocar modo
          </button>
        </div>

        {loadingBlock}

        <div className="flex-1 space-y-5">
          {logoUploader}
          <Field label="Nome da empresa">
            <input
              required
              value={nomeEmpresa}
              onChange={(e) => applyNomeEmpresa(e.target.value)}
              placeholder="Ex.: Burger do Zé"
              className="wiz-input"
              disabled={loading}
            />
          </Field>
          <Field label="WhatsApp">
            <input
              required
              inputMode="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="11 99999-8888"
              className="wiz-input"
              disabled={loading}
            />
          </Field>
          <Field label="Cidade / Endereço">
            <input
              required
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Campinas, SP — Rua das Flores, 120"
              className="wiz-input"
              disabled={loading}
            />
          </Field>
          <DomainTipoSelector
            value={tipoDominio}
            disabled={loading}
            onChange={(tipo) => {
              setTipoDominio(tipo);
              setDomainOk(false);
            }}
          />
          <DomainAvailabilityField
            value={dominio}
            disabled={loading}
            tipoDominio={tipoDominio}
            label={
              <AjudaLabel
                texto={
                  tipoDominio === "subdominio_gratis"
                    ? AJUDA.subdominioGratis
                    : AJUDA.dominioComBr
                }
                light
              >
                {tipoDominio === "subdominio_gratis"
                  ? "Endereço da loja"
                  : "Domínio .com.br"}
              </AjudaLabel>
            }
            onChange={applyDominioSlug}
            onStatusChange={(status) => {
              setCheckingDomain(status.checking);
              setDomainOk(status.disponivel === true);
            }}
          />
          <Field
            label={
              <AjudaLabel texto={AJUDA.chavePixCarteira} light>
                Chave Pix
              </AjudaLabel>
            }
          >
            <input
              required
              value={chavePix}
              onChange={(e) => setChavePix(e.target.value)}
              placeholder="CPF, CNPJ, e-mail ou telefone"
              className="wiz-input"
              disabled={loading}
            />
            <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-500">
              Informe sua Chave Pix para receber o pagamento dos pedidos direto
              na sua conta (0% de comissão).
            </p>
          </Field>

          <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4">
            <p className="text-sm font-semibold text-zinc-900">
              <AjudaLabel texto={AJUDA.uberDirect} light>
                Configurações de Entrega
              </AjudaLabel>
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              Só Entrega Automática via Uber ou Entrega Própria.
            </p>
            <div className="mt-3 grid gap-2">
              {(
                [
                  [
                    "uber_auto",
                    "Entrega Automática via Uber",
                    "Recomendado · corrida ao finalizar o pedido",
                  ],
                  [
                    "own_delivery",
                    "Entrega Própria",
                    "Seus entregadores · taxa + tempo",
                  ],
                  [
                    "both",
                    "Uber + Entrega Própria (O cliente escolhe)",
                    "Cliente escolhe na tela de pagamento",
                  ],
                ] as const
              ).map(([id, title, desc]) => (
                <button
                  key={id}
                  type="button"
                  disabled={loading}
                  onClick={() => setDeliveryMode(id)}
                  className={`rounded-xl border px-3 py-2.5 text-left ${
                    deliveryMode === id
                      ? "border-zinc-900 bg-white ring-1 ring-zinc-900"
                      : "border-zinc-200 bg-white/70"
                  }`}
                >
                  <p className="text-sm font-semibold text-zinc-900">{title}</p>
                  <p className="text-[11px] text-zinc-500">{desc}</p>
                </button>
              ))}
            </div>
            {(deliveryMode === "uber_auto" || deliveryMode === "both") && (
              <UberPickupAddressFields
                className="mt-3"
                inputClassName="wiz-input mt-1"
                disabled={loading}
                initialPhone={uberPickupPhone || whatsapp}
                onChange={({ addressLine, phone, complete }) => {
                  setUberPickupAddress(addressLine);
                  setUberPickupPhone(phone);
                  setUberPickupComplete(complete);
                }}
              />
            )}
            {(deliveryMode === "own_delivery" || deliveryMode === "both") && (
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <select
                  value={ownFeeType}
                  onChange={(e) =>
                    setOwnFeeType(
                      e.target.value as "fixed" | "by_neighborhood" | "free",
                    )
                  }
                  className="wiz-input sm:col-span-1"
                  disabled={loading}
                >
                  <option value="fixed">Taxa fixa</option>
                  <option value="by_neighborhood">Por bairro</option>
                  <option value="free">Grátis</option>
                </select>
                {ownFeeType !== "free" ? (
                  <input
                    value={ownFeeBrl}
                    onChange={(e) => setOwnFeeBrl(e.target.value)}
                    placeholder="Taxa R$"
                    className="wiz-input"
                    disabled={loading}
                    inputMode="decimal"
                  />
                ) : null}
                <div>
                  <AjudaLabel texto={AJUDA.tempoEntregaPropria} light>
                    <span className="mb-1 block text-[11px] font-medium text-zinc-600">
                      Tempo médio de entrega (min)
                    </span>
                  </AjudaLabel>
                  <input
                    value={ownEta}
                    onChange={(e) => setOwnEta(e.target.value)}
                    placeholder="Ex.: 40"
                    className="wiz-input"
                    disabled={loading}
                    inputMode="numeric"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-zinc-900">
                  Cardápio rápido
                </p>
                <p className="text-xs text-zinc-500">
                  Nome, descrição e valor. Foto e categoria opcionais (padrão:
                  Destaques).
                </p>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  setCatalogDrafts((prev) => [
                    ...prev,
                    {
                      nome: "",
                      preco: "",
                      categoria: "Destaques",
                      descricao: "",
                      imagemFile: null,
                      imagemPreviewUrl: undefined,
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 shadow-sm"
              >
                <Plus className="size-3.5" aria-hidden />
                Item
              </button>
            </div>
            <input
              ref={expressItemPhotoRef}
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={loading}
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                e.target.value = "";
                const idx = expressPhotoTarget;
                setExpressPhotoTarget(null);
                if (file == null || idx == null) return;
                void (async () => {
                  try {
                    const compressed = await compressImageFile(file, {
                      maxWidth: 800,
                    });
                    const url = URL.createObjectURL(compressed);
                    let nomeAtual = "";
                    setCatalogDrafts((prev) =>
                      prev.map((d, i) => {
                        if (i !== idx) return d;
                        nomeAtual = d.nome;
                        if (d.imagemPreviewUrl)
                          URL.revokeObjectURL(d.imagemPreviewUrl);
                        return {
                          ...d,
                          imagemFile: compressed,
                          imagemPreviewUrl: url,
                        };
                      }),
                    );
                    // Photo already shown — IA never blocks upload.
                    setIaAnalyzingIndex(idx);
                    const result = await analyzeProductPhotoSafe({
                      file: compressed,
                      nicho: descricao || nomeEmpresa,
                      nomeAtual,
                    });
                    setIaAnalyzingIndex((cur) => (cur === idx ? null : cur));
                    if (!result.ok) {
                      if (result.error && result.error !== "cancelado") {
                        setError(result.error);
                      }
                      return;
                    }
                    setCatalogDrafts((prev) =>
                      prev.map((d, i) => {
                        if (i !== idx) return d;
                        return {
                          ...d,
                          nome:
                            result.nome && isGenericProductName(d.nome)
                              ? result.nome
                              : d.nome,
                          descricao:
                            result.descricao &&
                            shouldFillDescricaoFromIa(d.descricao)
                              ? result.descricao
                              : d.descricao,
                        };
                      }),
                    );
                  } catch {
                    setIaAnalyzingIndex((cur) => (cur === idx ? null : cur));
                    setError("Não foi possível usar esta foto do item.");
                  }
                })();
              }}
            />
            <div className="space-y-3">
              {catalogDrafts.length === 0 && (
                <p className="rounded-2xl border border-dashed border-zinc-200 bg-zinc-50/60 px-4 py-6 text-center text-sm text-zinc-500">
                  Nenhum item ainda — adicione pelo menos um se quiser cardápio
                  na prévia (opcional).
                </p>
              )}
              {catalogDrafts.map((draft, index) => (
                <div
                  key={`express-item-${index}`}
                  className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setExpressPhotoTarget(index);
                        expressItemPhotoRef.current?.click();
                      }}
                      className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-zinc-50"
                    >
                      {draft.imagemPreviewUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={draft.imagemPreviewUrl}
                          alt=""
                          className="size-full object-cover"
                        />
                      ) : (
                        <ImagePlus className="size-5 text-zinc-400" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1 space-y-2">
                      <input
                        value={draft.nome}
                        onChange={(e) =>
                          setCatalogDrafts((prev) =>
                            prev.map((d, i) =>
                              i === index
                                ? { ...d, nome: e.target.value }
                                : d,
                            ),
                          )
                        }
                        placeholder="Nome do item"
                        className="wiz-input"
                        disabled={loading}
                      />
                      <textarea
                        rows={2}
                        value={draft.descricao}
                        onChange={(e) =>
                          setCatalogDrafts((prev) =>
                            prev.map((d, i) =>
                              i === index
                                ? { ...d, descricao: e.target.value }
                                : d,
                            ),
                          )
                        }
                        placeholder="Descrição (opcional)"
                        className="wiz-input resize-none"
                        disabled={loading}
                      />
                      {iaAnalyzingIndex === index ? (
                        <p className="text-[11px] font-medium text-amber-700">
                          {IA_ANALISANDO_LABEL}
                        </p>
                      ) : null}
                      <button
                        type="button"
                        disabled={
                          loading ||
                          iaAnalyzingIndex === index ||
                          (!draft.imagemPreviewUrl && !draft.imagemFile)
                        }
                        onClick={() => {
                          void (async () => {
                            const source =
                              draft.imagemFile instanceof File
                                ? draft.imagemFile
                                : null;
                            if (!source && !draft.imagemPreviewUrl) return;
                            setIaAnalyzingIndex(index);
                            try {
                              let file: File | Blob;
                              if (source) {
                                file = source;
                              } else {
                                file = await fetch(
                                  String(draft.imagemPreviewUrl),
                                ).then((r) => r.blob());
                              }
                              const result = await analyzeProductPhotoSafe({
                                file,
                                nicho: descricao || nomeEmpresa,
                                nomeAtual: draft.nome,
                              });
                              if (result.ok) {
                                setCatalogDrafts((prev) =>
                                  prev.map((d, i) =>
                                    i === index
                                      ? {
                                          ...d,
                                          nome: result.nome || d.nome,
                                          descricao:
                                            result.descricao || d.descricao,
                                        }
                                      : d,
                                  ),
                                );
                              } else if (
                                result.error &&
                                result.error !== "cancelado"
                              ) {
                                setError(result.error);
                              }
                            } finally {
                              setIaAnalyzingIndex((cur) =>
                                cur === index ? null : cur,
                              );
                            }
                          })();
                        }}
                        className="inline-flex w-full items-center justify-center rounded-xl bg-zinc-950 px-3 py-2 text-[11px] font-semibold text-white opacity-100 transition hover:bg-zinc-800 disabled:opacity-40"
                      >
                        {IA_GERAR_BOTAO_LABEL}
                      </button>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          value={draft.preco}
                          onChange={(e) =>
                            setCatalogDrafts((prev) =>
                              prev.map((d, i) =>
                                i === index
                                  ? { ...d, preco: e.target.value }
                                  : d,
                              ),
                            )
                          }
                          placeholder="Valor (ex.: 29,90)"
                          className="wiz-input"
                          disabled={loading}
                          inputMode="decimal"
                        />
                        <input
                          value={draft.categoria}
                          onChange={(e) =>
                            setCatalogDrafts((prev) =>
                              prev.map((d, i) =>
                                i === index
                                  ? { ...d, categoria: e.target.value }
                                  : d,
                              ),
                            )
                          }
                          placeholder="Categoria (Destaques)"
                          className="wiz-input"
                          disabled={loading}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setCatalogDrafts((prev) => {
                          const next = [...prev];
                          const [removed] = next.splice(index, 1);
                          if (removed?.imagemPreviewUrl)
                            URL.revokeObjectURL(removed.imagemPreviewUrl);
                          return next;
                        });
                      }}
                      className="rounded-lg p-2 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remover item"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {authAccountBlock}
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </p>
        )}

        <div className="sticky bottom-0 -mx-1 mt-8 border-t border-zinc-100 bg-white/95 pt-4 backdrop-blur">
          <button
            type="submit"
            disabled={loading || !canSubmitExpress()}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-zinc-900 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-40"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Gerando loja express…
              </>
            ) : (
              <>
                <Zap className="size-4" aria-hidden />
                Gerar Loja Express Agora
              </>
            )}
          </button>
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        goNext();
      }}
      className="flex min-h-[28rem] flex-col"
    >
      <div className="mb-6">
        {modoDetalhada ? (
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
            <Wand2 className="size-3.5" aria-hidden />
            Prévia Detalhada · logo → paleta automática
          </p>
        ) : null}
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-zinc-500">
            Passo {step} de 4 · {STEPS[step - 1].label}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setError(null);
                setModoDetalhada(false);
                setStep(1);
                const plano = String(searchParams.get("plano") || "").trim();
                const ref = String(searchParams.get("ref") || "").trim();
                const qs = new URLSearchParams();
                if (plano === "1" || plano === "2") qs.set("plano", plano);
                if (ref) qs.set("ref", ref);
                router.push(
                  qs.toString()
                    ? `/criar-loja?${qs.toString()}`
                    : "/criar-loja",
                );
              }}
              className="text-xs font-semibold text-zinc-500 hover:text-zinc-800"
            >
              Trocar modo
            </button>
            <p className="text-xs tabular-nums text-zinc-400">
              {Math.round(progressPct)}%
            </p>
          </div>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full rounded-full bg-zinc-900 transition-[width] duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {loadingBlock}

      <div className="wizard-step flex-1 space-y-5" data-step={step}>
        {step === 1 && (
          <>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900">
                <AjudaLabel texto={AJUDA.siteVitrineVsLoja} light>
                  Site Catálogo vs. Loja Completa
                </AjudaLabel>
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Escolha o tipo de presença e o estilo visual.
              </p>
            </div>
            <div className="grid gap-3">
              {MODOS_PRINCIPAIS.map((t) => {
                const selected = modoPrincipal === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setModoPrincipal(t.id);
                      if (t.id === "loja") setObjetivo("catalogo");
                      else setObjetivo("orcamentos");
                    }}
                    aria-pressed={selected}
                    className={`relative rounded-2xl border px-5 py-5 text-left transition ${
                      selected
                        ? "border-zinc-900 bg-white shadow-sm"
                        : "border-zinc-200/80 bg-zinc-50/80 hover:border-zinc-300"
                    }`}
                  >
                    {t.id === "loja" && (
                      <span className="absolute right-4 top-4 rounded-full bg-zinc-900 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Ideal para delivery
                      </span>
                    )}
                    <span className="block text-lg font-semibold text-zinc-900">
                      {t.title}
                    </span>
                    <span className="mt-1 block text-sm leading-snug text-zinc-500">
                      {t.blurb}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-sm font-medium text-zinc-700">
                Estilo visual <span className="text-red-500">*</span>{" "}
                <span className="font-normal text-zinc-400">
                  (obrigatório)
                </span>
              </p>
              {ESTILOS_VISUAIS.map((t) => {
                const selected = estiloVisual === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    disabled={loading}
                    onClick={() => setEstiloVisual(t.id)}
                    className={`w-full rounded-2xl border px-4 py-3 text-left transition ${
                      selected
                        ? "border-zinc-900 bg-white shadow-sm"
                        : "border-zinc-200/80 bg-zinc-50/80"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-zinc-900">
                        {t.title}
                      </span>
                      <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {t.badge}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-zinc-500">
                      {t.blurb}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900">
                Identidade da empresa
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                Sem logo, usamos M Y N. Se enviar a sua, lemos as
                cores para a paleta.
              </p>
            </div>

            {logoUploader}

            <Field label="Nome da empresa">
              <input
                required
                value={nomeEmpresa}
                onChange={(e) => applyNomeEmpresa(e.target.value)}
                placeholder="Ex.: Padaria São Jorge"
                className="wiz-input"
                disabled={loading}
              />
            </Field>
            <Field label="WhatsApp">
              <input
                required
                inputMode="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="11 99999-8888"
                className="wiz-input"
                disabled={loading}
              />
            </Field>
            <Field label="Cidade">
              <input
                required
                value={cidade}
                onChange={(e) => setCidade(e.target.value)}
                placeholder="Campinas, SP"
                className="wiz-input"
                disabled={loading}
              />
            </Field>
            <DomainTipoSelector
              value={tipoDominio}
              disabled={loading}
              onChange={(tipo) => {
                setTipoDominio(tipo);
                setDomainOk(false);
              }}
            />
            <DomainAvailabilityField
              value={dominio}
              disabled={loading}
              tipoDominio={tipoDominio}
              label={
                <AjudaLabel
                  texto={
                    tipoDominio === "subdominio_gratis"
                      ? AJUDA.subdominioGratis
                      : AJUDA.dominioComBr
                  }
                  light
                >
                  {tipoDominio === "subdominio_gratis"
                    ? "Endereço da loja"
                    : "Domínio .com.br"}
                </AjudaLabel>
              }
              onChange={applyDominioSlug}
              onStatusChange={(status) => {
                setCheckingDomain(status.checking);
                setDomainOk(status.disponivel === true);
              }}
            />
            <p className="flex items-center gap-1.5 text-xs text-zinc-500">
              <AjudaLabel texto={AJUDA.sslSeguranca} light>
                SSL / Cadeado de Segurança
              </AjudaLabel>
              <span>· incluso na ativação</span>
            </p>
            <Field label="O que você vende ou oferece?">
              <textarea
                required
                rows={3}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Descreva em poucas frases o que sua empresa faz…"
                className="wiz-input resize-none"
                disabled={loading}
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              {NICHE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={loading}
                  onClick={() => applyNiche(chip)}
                  className="rounded-full border border-zinc-200/80 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 shadow-sm"
                >
                  {chip}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900">
                Cores e fotos
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                {modoDetalhada || useLogoPalette
                  ? "Paleta extraída da logo (primária, secundária e fundo). Hero harmonizado com o nicho."
                  : "Comece por uma paleta de alta conversão. Logo e cores manuais ficam em opções secundárias."}
              </p>
            </div>

            {(logoPalette || useLogoPalette) && (
              <div className="overflow-hidden rounded-2xl border border-zinc-200/80">
                {(() => {
                  const primary =
                    useLogoPalette && logoPalette
                      ? logoPalette.primary
                      : corCustom;
                  const secondary =
                    useLogoPalette && logoPalette
                      ? logoPalette.secondary
                      : corSecundaria;
                  const fundo =
                    logoPalette?.fundo ||
                    buildHeroBanner(primary, secondary, descricao).gradient;
                  const banner = buildHeroBanner(
                    primary,
                    secondary,
                    descricao || nomeEmpresa,
                    typeof fundo === "string" && fundo.startsWith("#")
                      ? fundo
                      : logoPalette?.fundo,
                  );
                  const photo =
                    bannerPreview ||
                    bannerUrl ||
                    extraImages[0]?.url ||
                    null;
                  return (
                    <div className="relative aspect-[16/7] w-full overflow-hidden">
                      {photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={photo}
                          alt=""
                          className="absolute inset-0 size-full object-cover"
                        />
                      ) : (
                        <div
                          className="absolute inset-0"
                          style={{ background: banner.gradient }}
                        />
                      )}
                      <div
                        className="absolute inset-0"
                        style={{
                          background: photo
                            ? `linear-gradient(135deg, ${primary}99 0%, ${secondary}66 45%, transparent 75%), ${banner.overlay}`
                            : banner.overlay,
                        }}
                      />
                      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-4">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-white/80">
                            Hero · {banner.label}
                          </p>
                          <p className="text-sm font-semibold text-white">
                            {nomeEmpresa.trim() || "Sua marca"}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className="size-6 rounded-full border border-white/40 shadow"
                            style={{ background: primary }}
                            title="Primária"
                          />
                          <span
                            className="size-6 rounded-full border border-white/40 shadow"
                            style={{ background: secondary }}
                            title="Secundária"
                          />
                          <span
                            className="size-6 rounded-full border border-white/40 shadow"
                            style={{
                              background:
                                logoPalette?.fundo || "#F5F5F7",
                            }}
                            title="Fundo"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            <ConversionPalettes
              selected={useLogoPalette ? "custom" : paletaPreset}
              primary={corCustom}
              secondary={corSecundaria}
              disabled={loading}
              onSelect={(id) => {
                const colors = paletteFromPreset(id);
                setUseLogoPalette(false);
                setPaletaPreset(id);
                setCorCustom(colors.primary);
                setCorSecundaria(colors.secondary);
              }}
            />

            <div className="overflow-hidden rounded-2xl border border-zinc-200/80">
              <button
                type="button"
                onClick={() => setSecondaryColorsOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-zinc-800"
                disabled={loading}
              >
                Opções avançadas (logo e cores manuais)
                <span className="text-xs font-medium text-zinc-400">
                  {secondaryColorsOpen ? "Recolher" : "Abrir"}
                </span>
              </button>
              {secondaryColorsOpen && (
                <div className="space-y-4 border-t border-zinc-100 px-4 py-4">
                  {logoPalette ? (
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-3 ${
                        useLogoPalette
                          ? "border-emerald-500 bg-emerald-50/70"
                          : "border-zinc-200 bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={useLogoPalette}
                        disabled={loading}
                        onChange={(e) => {
                          setUseLogoPalette(e.target.checked);
                          if (e.target.checked && logoPalette) {
                            setCorCustom(logoPalette.primary);
                            setCorSecundaria(logoPalette.secondary);
                            setPaletaPreset("custom");
                          } else {
                            const colors = paletteFromPreset("vermelho_apetite");
                            setPaletaPreset("vermelho_apetite");
                            setCorCustom(colors.primary);
                            setCorSecundaria(colors.secondary);
                          }
                        }}
                      />
                      <span className="flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-900">
                            Usar paleta extraída da logotipo
                          </span>
                        </span>
                        <span className="mt-2 flex items-center gap-2">
                          <span
                            className="size-7 rounded-full border border-white shadow-sm"
                            style={{ background: logoPalette.primary }}
                          />
                          <span
                            className="size-7 rounded-full border border-white shadow-sm"
                            style={{ background: logoPalette.secondary }}
                          />
                          <span
                            className="size-7 rounded-full border border-white shadow-sm"
                            style={{ background: logoPalette.fundo }}
                          />
                          <span className="text-xs text-zinc-500">
                            {logoPalette.primary} · {logoPalette.secondary} ·{" "}
                            {logoPalette.fundo}
                          </span>
                        </span>
                      </span>
                    </label>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      Envie a logo no passo Identidade para extrair cores
                      automaticamente.
                    </p>
                  )}

                  <div>
                    <p className="mb-2 text-xs font-semibold text-zinc-600">
                      Escolher outras cores manualmente
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2 text-xs text-zinc-600">
                        Primária
                        <input
                          type="color"
                          value={corCustom}
                          disabled={loading}
                          onChange={(e) => {
                            setUseLogoPalette(false);
                            setCorCustom(e.target.value);
                            setPaletaPreset("custom");
                          }}
                          className="size-9 cursor-pointer overflow-hidden rounded-full border border-zinc-200 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-zinc-600">
                        Secundária
                        <input
                          type="color"
                          value={corSecundaria}
                          disabled={loading}
                          onChange={(e) => {
                            setUseLogoPalette(false);
                            setCorSecundaria(e.target.value);
                            setPaletaPreset("custom");
                          }}
                          className="size-9 cursor-pointer overflow-hidden rounded-full border border-zinc-200 bg-transparent p-0"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-4">
              <p className="text-[14px] font-semibold text-zinc-950">
                Banner de Capa da Loja
              </p>
              <p className="mt-1 text-[12px] font-medium leading-relaxed text-zinc-700">
                Escolha um banner 4K do nicho ou envie o da sua preferência
                (compressão automática).
              </p>
              <button
                type="button"
                disabled={loading}
                onClick={() => bannerInputRef.current?.click()}
                className="relative mt-3 flex aspect-[16/9] w-full items-center justify-center overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-white"
              >
                {bannerPreview || bannerUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={bannerPreview || bannerUrl}
                    alt="Banner escolhido"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="inline-flex items-center gap-2 text-[13px] font-medium text-zinc-500">
                    <ImagePlus className="size-4" aria-hidden />
                    Enviar banner
                  </span>
                )}
              </button>
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={loading}
                onChange={async (e) => {
                  const file = e.target.files?.[0] || null;
                  e.target.value = "";
                  if (!file) return;
                  try {
                    const compressed = await compressImageFile(file, {
                      maxWidth: 1600,
                    });
                    if (bannerPreview.startsWith("blob:")) {
                      URL.revokeObjectURL(bannerPreview);
                    }
                    setBannerFile(compressed);
                    setBannerUrl("");
                    setBannerPreview(URL.createObjectURL(compressed));
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : "Não foi possível ler o banner.",
                    );
                  }
                }}
              />
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {(() => {
                  const pack = getNichePhotoPack(descricao || nomeEmpresa);
                  const urls = Array.from(
                    new Set(
                      [
                        pack.heroUrl,
                        ...pack.items.slice(0, 5).map((i) => i.photoUrl),
                      ].filter(Boolean),
                    ),
                  ).slice(0, 6);
                  return urls.map((url) => {
                    const active = !bannerFile && bannerUrl === url;
                    return (
                      <button
                        key={url}
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          if (bannerPreview.startsWith("blob:")) {
                            URL.revokeObjectURL(bannerPreview);
                          }
                          setBannerFile(null);
                          setBannerPreview("");
                          setBannerUrl(url);
                        }}
                        className={`aspect-[4/3] overflow-hidden rounded-lg border ${
                          active
                            ? "border-zinc-900 ring-2 ring-zinc-900/15"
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
                  });
                })()}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-zinc-700">
                Fotos extras (opcional)
              </p>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                id="extra-photos"
                disabled={loading}
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  const room = Math.max(0, 4 - extraImages.length);
                  try {
                    const next = await Promise.all(
                      files.slice(0, room).map(async (f) => {
                        const file = await compressImageFile(f);
                        return {
                          id: `${file.name}-${Math.random().toString(36).slice(2)}`,
                          file,
                          url: URL.createObjectURL(file),
                        };
                      }),
                    );
                    setExtraImages((prev) => [...prev, ...next]);
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : "Não foi possível adicionar essa foto.",
                    );
                  }
                }}
              />
              <label
                htmlFor="extra-photos"
                className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-zinc-300 px-4 py-5 text-sm text-zinc-600"
              >
                <ImagePlus className="size-5" /> Adicionar fotos
              </label>
              {extraImages.length > 0 && (
                <ul className="mt-3 grid grid-cols-4 gap-2">
                  {extraImages.map((img) => (
                    <li
                      key={img.id}
                      className="relative aspect-square overflow-hidden rounded-xl border border-zinc-200"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt=""
                        className="size-full object-cover"
                      />
                      <button
                        type="button"
                        className="absolute right-1 top-1 rounded-full bg-black/55 p-1 text-white"
                        onClick={() => {
                          URL.revokeObjectURL(img.url);
                          setExtraImages((prev) =>
                            prev.filter((x) => x.id !== img.id),
                          );
                        }}
                      >
                        <X className="size-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900">
                Vendas e cardápio
              </h2>
              <p className="mt-1 text-sm text-zinc-500">
                {modoPrincipal === "loja"
                  ? "Informe o Pix e organize os produtos por categoria."
                  : "Site institucional — sem carrinho de delivery."}
              </p>
            </div>

            {modoPrincipal === "loja" && (
              <>
                <Field
                  label={
                    <AjudaLabel texto={AJUDA.chavePixCarteira} light>
                      Chave Pix
                    </AjudaLabel>
                  }
                >
                  <input
                    required
                    value={chavePix}
                    onChange={(e) => setChavePix(e.target.value)}
                    placeholder="CPF, CNPJ, e-mail ou telefone"
                    className="wiz-input"
                    disabled={loading}
                  />
                  <p className="mt-1.5 text-[12px] leading-relaxed text-zinc-500">
                    Informe sua Chave Pix para receber o pagamento dos pedidos
                    direto na sua conta (0% de comissão).
                  </p>
                </Field>
                <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-4">
                  <p className="text-sm font-semibold text-zinc-900">
                    <AjudaLabel texto={AJUDA.uberDirect} light>
                      Configurações de Entrega
                    </AjudaLabel>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
                    Só Entrega Automática via Uber ou Entrega Própria.
                  </p>
                  <div className="mt-3 grid gap-2">
                    {(
                      [
                        [
                          "uber_auto",
                          "Entrega Automática via Uber",
                          "Recomendado · corrida ao finalizar o pedido",
                        ],
                        [
                          "own_delivery",
                          "Entrega Própria",
                          "Seus entregadores · taxa + tempo",
                        ],
                        [
                          "both",
                          "Uber + Entrega Própria (O cliente escolhe)",
                          "Cliente escolhe na tela de pagamento",
                        ],
                      ] as const
                    ).map(([id, title, desc]) => (
                      <button
                        key={id}
                        type="button"
                        disabled={loading}
                        onClick={() => setDeliveryMode(id)}
                        className={`rounded-xl border px-3 py-2.5 text-left ${
                          deliveryMode === id
                            ? "border-zinc-900 bg-white ring-1 ring-zinc-900"
                            : "border-zinc-200 bg-white/70"
                        }`}
                      >
                        <p className="text-sm font-semibold text-zinc-900">
                          {title}
                        </p>
                        <p className="text-[11px] text-zinc-500">{desc}</p>
                      </button>
                    ))}
                  </div>
                  {(deliveryMode === "uber_auto" ||
                    deliveryMode === "both") && (
                    <UberPickupAddressFields
                      className="mt-3"
                      inputClassName="wiz-input mt-1"
                      disabled={loading}
                      initialPhone={uberPickupPhone || whatsapp}
                      onChange={({ addressLine, phone, complete }) => {
                        setUberPickupAddress(addressLine);
                        setUberPickupPhone(phone);
                        setUberPickupComplete(complete);
                      }}
                    />
                  )}
                  {(deliveryMode === "own_delivery" ||
                    deliveryMode === "both") && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-3">
                      <select
                        value={ownFeeType}
                        onChange={(e) =>
                          setOwnFeeType(
                            e.target.value as
                              | "fixed"
                              | "by_neighborhood"
                              | "free",
                          )
                        }
                        className="wiz-input sm:col-span-1"
                        disabled={loading}
                      >
                        <option value="fixed">Taxa fixa</option>
                        <option value="by_neighborhood">Por bairro</option>
                        <option value="free">Grátis</option>
                      </select>
                      {ownFeeType !== "free" ? (
                        <input
                          value={ownFeeBrl}
                          onChange={(e) => setOwnFeeBrl(e.target.value)}
                          placeholder="Taxa R$"
                          className="wiz-input"
                          disabled={loading}
                          inputMode="decimal"
                        />
                      ) : null}
                      <div>
                        <AjudaLabel texto={AJUDA.tempoEntregaPropria} light>
                          <span className="mb-1 block text-[11px] font-medium text-zinc-600">
                            Tempo médio de entrega (min)
                          </span>
                        </AjudaLabel>
                        <input
                          value={ownEta}
                          onChange={(e) => setOwnEta(e.target.value)}
                          placeholder="Ex.: 40"
                          className="wiz-input"
                          disabled={loading}
                          inputMode="numeric"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <CategoryOrganizer
                  categories={categories}
                  onCategoriesChange={setCategories}
                  drafts={catalogDrafts}
                  onDraftsChange={setCatalogDrafts}
                  disabled={loading}
                  nicho={descricao || nomeEmpresa}
                />
              </>
            )}

            {modoPrincipal === "site" && (
              <p className="rounded-2xl border border-zinc-200/80 bg-zinc-50 px-4 py-3 text-sm text-zinc-600">
                Seu site terá páginas institucionais com WhatsApp. Sem carrinho
                de delivery.
              </p>
            )}

            {authAccountBlock}
          </>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="sticky bottom-0 -mx-1 mt-8 flex items-center justify-between gap-3 border-t border-zinc-100 bg-white/95 pt-4 backdrop-blur">
        <button
          type="button"
          disabled={loading || step === 1}
          onClick={() => {
            setError(null);
            setStep((s) => Math.max(1, s - 1));
          }}
          className="inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-40"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Voltar
        </button>
        <button
          type="submit"
          disabled={loading || !canContinue()}
          className="inline-flex items-center gap-2 rounded-2xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-40"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Gerando…
            </>
          ) : step < 4 ? (
            <>
              Continuar
              <ArrowRight className="size-4" aria-hidden />
            </>
          ) : (
            <>
              <Sparkles className="size-4" aria-hidden />
              Gerar minha prévia
            </>
          )}
        </button>
      </div>
    </form>
  );
}

function Field({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-700">
        {label}
      </span>
      {children}
    </label>
  );
}

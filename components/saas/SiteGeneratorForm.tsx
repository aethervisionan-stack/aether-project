"use client";

import { useRouter } from "next/navigation";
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
  ImagePlus,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { sanitizeDomainSlug } from "@/lib/saas/domain";
import { compressImageFile } from "@/lib/saas/compress-image";
import { extractLogoPalette } from "@/lib/saas/logo-palette";
import {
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
import { AJUDA } from "@/lib/saas/ajuda-copy";
import { readAfiliadoRefClient } from "@/lib/saas/afiliados";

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
  const logoInputId = useId();
  const logoRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cidade, setCidade] = useState("");
  const [dominio, setDominio] = useState("");
  const [descricao, setDescricao] = useState("");
  const [objetivo, setObjetivo] = useState<ObjetivoSite>("catalogo");
  const [modoPrincipal, setModoPrincipal] = useState<ModoPrincipal>("loja");
  const [estiloVisual, setEstiloVisual] = useState<EstiloVisual | null>(null);
  const [paletaPreset, setPaletaPreset] =
    useState<PaletaPreset>("vermelho_apetite");
  const [corCustom, setCorCustom] = useState("#EA1D2C");
  const [corSecundaria, setCorSecundaria] = useState("#F59E0B");
  const [useLogoPalette, setUseLogoPalette] = useState(false);
  const [logoPalette, setLogoPalette] = useState<{
    primary: string;
    secondary: string;
  } | null>(null);
  const [secondaryColorsOpen, setSecondaryColorsOpen] = useState(false);
  const [chavePix, setChavePix] = useState("");
  const [lojistaCpfCnpj, setLojistaCpfCnpj] = useState("");
  const [lojistaRazaoSocial, setLojistaRazaoSocial] = useState("");
  const [lojistaEmail, setLojistaEmail] = useState("");
  const [categories, setCategories] = useState<string[]>([
    "Lanches",
    "Bebidas",
    "Combos",
  ]);
  const [catalogDrafts, setCatalogDrafts] = useState<ManualCatalogDraft[]>([]);
  const [logo, setLogo] = useState<PreviewImage | null>(null);
  const [extraImages, setExtraImages] = useState<PreviewImage[]>([]);
  const [domainOk, setDomainOk] = useState(false);
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [progress, setProgress] = useState(8);
  const [error, setError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);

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
      const resolved = palette || {
        primary: "#ea580c",
        secondary: "#9a3412",
      };
      setLogoPalette(resolved);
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
      return Boolean(
        nomeEmpresa.trim() &&
          whatsapp.trim() &&
          cidade.trim() &&
          dominio.trim() &&
          domainOk &&
          descricao.trim() &&
          logo,
      );
    }
    if (step === 3) return Boolean(estiloVisual);
    if (step === 4) {
      if (modoPrincipal === "loja") {
        if (!chavePix.trim()) return false;
        if (lojistaCpfCnpj.replace(/\D+/g, "").length < 11) return false;
        if (!lojistaRazaoSocial.trim()) return false;
        if (!lojistaEmail.trim() || !lojistaEmail.includes("@")) return false;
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
      } else if (step === 2 && !logo) {
        setError("Envie a logo da empresa para continuar.");
      } else if (step === 2 && checkingDomain) {
        setError("Aguarde a verificação do domínio no Registro.br.");
      } else if (step === 2 && !domainOk) {
        setError(
          "Escolha um domínio .com.br disponível (ou clique numa sugestão livre).",
        );
      } else if (step === 4 && modoPrincipal === "loja") {
        if (!chavePix.trim()) {
          setError("Informe a chave Pix para receber pagamentos na loja.");
        } else if (lojistaCpfCnpj.replace(/\D+/g, "").length < 11) {
          setError("Informe o CPF ou CNPJ do lojista (carteira split).");
        } else if (!lojistaRazaoSocial.trim()) {
          setError("Informe o nome / razão social do lojista.");
        } else if (!lojistaEmail.trim() || !lojistaEmail.includes("@")) {
          setError("Informe o e-mail do lojista para a carteira Asaas.");
        }
      } else {
        setError("Preencha os campos marcados para continuar.");
      }
      return;
    }
    if (step < 4) setStep((s) => s + 1);
    else void submit();
  }

  async function submit() {
    if (!estiloVisual || !logo) return;
    setError(null);
    setLoading(true);
    try {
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

      const form = new FormData();
      form.set("nomeEmpresa", nomeEmpresa.trim());
      form.set("whatsapp", whatsapp.trim());
      form.set("cidade", cidade.trim());
      form.set("dominio", sanitizeDomainSlug(dominio));
      form.set("descricao", descricao.trim());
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
      form.set(
        "lojistaCpfCnpj",
        modoPrincipal === "loja" ? lojistaCpfCnpj.replace(/\D+/g, "") : "",
      );
      form.set(
        "lojistaRazaoSocial",
        modoPrincipal === "loja" ? lojistaRazaoSocial.trim() : "",
      );
      form.set(
        "lojistaEmail",
        modoPrincipal === "loja" ? lojistaEmail.trim().toLowerCase() : "",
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

      form.append("imagens", logo.file);
      for (const img of extraImages) {
        form.append("imagens", await compressImageFile(img.file));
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
      // Belt-and-suspenders: claim if the user is logged in but server didn't link.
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
      if (modoPrincipal === "loja") {
        try {
          await fetch("/api/lojista/criar-carteira-split", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              siteId: data.id,
              cpfCnpj: lojistaCpfCnpj.replace(/\D+/g, ""),
              nomeRazaoSocial: lojistaRazaoSocial.trim(),
              email: lojistaEmail.trim().toLowerCase(),
              mobilePhone: whatsapp.trim(),
            }),
          });
        } catch {
          /* wallet can be created later in /painel */
        }
      }
      setProgress(100);
      router.push(`/preview/${data.id}`);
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

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        goNext();
      }}
      className="flex min-h-[28rem] flex-col"
    >
      <div className="mb-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-slate-500">
            Passo {step} de 4 · {STEPS[step - 1].label}
          </p>
          <p className="text-xs tabular-nums text-slate-400">
            {Math.round(progressPct)}%
          </p>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-slate-900 transition-[width] duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {loading && (
        <div
          className="mb-5 rounded-2xl border border-slate-200/80 bg-slate-50 p-4"
          role="status"
        >
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-800">
              {LOADING_STEPS[loadingStep]}
            </p>
            <span className="text-xs tabular-nums text-slate-500">
              {Math.round(progress)}%
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-slate-900 transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="wizard-step flex-1 space-y-5" data-step={step}>
        {step === 1 && (
          <>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                <AjudaLabel texto={AJUDA.siteVitrineVsLoja} light>
                  Site Vitrine vs. Loja Completa
                </AjudaLabel>
              </h2>
              <p className="mt-1 text-sm text-slate-500">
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
                        ? "border-slate-900 bg-white shadow-sm"
                        : "border-slate-200/80 bg-slate-50/80 hover:border-slate-300"
                    }`}
                  >
                    {t.id === "loja" && (
                      <span className="absolute right-4 top-4 rounded-full bg-slate-900 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
                        Ideal para delivery
                      </span>
                    )}
                    <span className="block text-lg font-semibold text-slate-900">
                      {t.title}
                    </span>
                    <span className="mt-1 block text-sm leading-snug text-slate-500">
                      {t.blurb}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-sm font-medium text-slate-700">
                Estilo visual <span className="text-red-500">*</span>{" "}
                <span className="font-normal text-slate-400">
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
                        ? "border-slate-900 bg-white shadow-sm"
                        : "border-slate-200/80 bg-slate-50/80"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {t.title}
                      </span>
                      <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                        {t.badge}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs text-slate-500">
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
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Identidade da empresa
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                A logo é obrigatória — usamos as cores dela na paleta do site.
              </p>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">
                Logo <span className="text-red-500">*</span>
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
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-8 text-sm text-slate-600"
              >
                {logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logo.url}
                    alt="Logo"
                    className="size-24 rounded-2xl object-cover shadow-sm"
                  />
                ) : (
                  <ImagePlus className="size-8 text-slate-400" />
                )}
                <span className="font-semibold text-slate-900">
                  {logo ? "Trocar logo" : "Enviar logo"}
                </span>
                {extracting && (
                  <span className="text-xs text-slate-400">
                    Lendo as cores da logo…
                  </span>
                )}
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

            <Field label="Nome da empresa">
              <input
                required
                value={nomeEmpresa}
                onChange={(e) => setNomeEmpresa(e.target.value)}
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
            <DomainAvailabilityField
              value={dominio}
              disabled={loading}
              label={
                <AjudaLabel texto={AJUDA.dominioComBr} light>
                  Domínio .com.br
                </AjudaLabel>
              }
              onChange={(slug) => {
                setDominio(slug);
                setDomainOk(false);
              }}
              onStatusChange={(status) => {
                setCheckingDomain(status.checking);
                setDomainOk(status.disponivel === true);
              }}
            />
            <p className="flex items-center gap-1.5 text-xs text-slate-500">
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
                  className="rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm"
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
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Cores e fotos
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Comece por uma paleta de alta conversão. Logo e cores manuais
                ficam em opções secundárias.
              </p>
            </div>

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

            <div className="overflow-hidden rounded-2xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setSecondaryColorsOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-800"
                disabled={loading}
              >
                Opções avançadas (logo e cores manuais)
                <span className="text-xs font-medium text-slate-400">
                  {secondaryColorsOpen ? "Recolher" : "Abrir"}
                </span>
              </button>
              {secondaryColorsOpen && (
                <div className="space-y-4 border-t border-slate-100 px-4 py-4">
                  {logoPalette ? (
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-3 py-3 ${
                        useLogoPalette
                          ? "border-emerald-500 bg-emerald-50/70"
                          : "border-slate-200 bg-white"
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
                          <span className="text-sm font-semibold text-slate-900">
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
                          <span className="text-xs text-slate-500">
                            {logoPalette.primary} · {logoPalette.secondary}
                          </span>
                        </span>
                      </span>
                    </label>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Envie a logo no passo Identidade para extrair cores
                      automaticamente.
                    </p>
                  )}

                  <div>
                    <p className="mb-2 text-xs font-semibold text-slate-600">
                      Escolher outras cores manualmente
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2 text-xs text-slate-600">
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
                          className="size-9 cursor-pointer overflow-hidden rounded-full border border-slate-200 bg-transparent p-0"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-600">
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
                          className="size-9 cursor-pointer overflow-hidden rounded-full border border-slate-200 bg-transparent p-0"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">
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
                className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-600"
              >
                <ImagePlus className="size-5" /> Adicionar fotos
              </label>
              {extraImages.length > 0 && (
                <ul className="mt-3 grid grid-cols-4 gap-2">
                  {extraImages.map((img) => (
                    <li
                      key={img.id}
                      className="relative aspect-square overflow-hidden rounded-xl border border-slate-200"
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
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Vendas e cardápio
              </h2>
              <p className="mt-1 text-sm text-slate-500">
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
                      Chave Pix / Carteira de Recebimento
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
                </Field>
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4">
                  <p className="text-sm font-semibold text-slate-900">
                    <AjudaLabel texto={AJUDA.chavePixCarteira} light>
                      Carteira split (Asaas)
                    </AjudaLabel>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    CPF/CNPJ, razão social e e-mail para a carteira split.
                    Comissão da plataforma: 0%. Só a taxa Pix padrão (R$ 1,99);
                    frete 99 + taxa ficam na master.
                  </p>
                  <p className="mt-2 text-xs font-medium text-slate-600">
                    <AjudaLabel texto={AJUDA.entrega99} light>
                      Entrega Automática 99Entrega
                    </AjudaLabel>
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label="CPF ou CNPJ">
                      <input
                        required
                        value={lojistaCpfCnpj}
                        onChange={(e) => setLojistaCpfCnpj(e.target.value)}
                        placeholder="Somente números"
                        className="wiz-input"
                        disabled={loading}
                        inputMode="numeric"
                      />
                    </Field>
                    <Field label="E-mail do lojista">
                      <input
                        required
                        type="email"
                        value={lojistaEmail}
                        onChange={(e) => setLojistaEmail(e.target.value)}
                        placeholder="financeiro@suaempresa.com"
                        className="wiz-input"
                        disabled={loading}
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Nome / Razão Social">
                        <input
                          required
                          value={lojistaRazaoSocial}
                          onChange={(e) =>
                            setLojistaRazaoSocial(e.target.value)
                          }
                          placeholder="Como no documento"
                          className="wiz-input"
                          disabled={loading}
                        />
                      </Field>
                    </div>
                  </div>
                </div>
                <CategoryOrganizer
                  categories={categories}
                  onCategoriesChange={setCategories}
                  drafts={catalogDrafts}
                  onDraftsChange={setCatalogDrafts}
                  disabled={loading}
                />
              </>
            )}

            {modoPrincipal === "site" && (
              <p className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                Seu site terá páginas institucionais com WhatsApp. Sem carrinho
                de delivery.
              </p>
            )}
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

      <div className="sticky bottom-0 -mx-1 mt-8 flex items-center justify-between gap-3 border-t border-slate-100 bg-white/95 pt-4 backdrop-blur">
        <button
          type="button"
          disabled={loading || step === 1}
          onClick={() => {
            setError(null);
            setStep((s) => Math.max(1, s - 1));
          }}
          className="inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Voltar
        </button>
        <button
          type="submit"
          disabled={loading || !canContinue()}
          className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-40"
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
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </span>
      {children}
    </label>
  );
}

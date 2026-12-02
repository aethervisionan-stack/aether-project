"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  looksGenericDomain,
  sanitizeDomainSlug,
  suggestDomainVariations,
} from "@/lib/saas/domain";
import { compressImageFile } from "@/lib/saas/compress-image";
import {
  MODOS_PRINCIPAIS,
  TEMPLATES_LOJA,
  tipoSiteFromModo,
  type ManualCatalogDraft,
  type ModoPrincipal,
  type RecursoVenda,
  type TemplateLoja,
} from "@/lib/saas/commerce";
import {
  ARQUITETURAS,
  PALETAS,
  paletteFromPreset,
  type ArquiteturaSite,
  type ObjetivoSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";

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
  "Escrevendo textos…",
  "Montando o visual…",
  "Preparando o catálogo…",
  "Quase pronto…",
];

const emptyDraft = (): ManualCatalogDraft => ({
  nome: "",
  preco: "",
  categoria: "Mais Pedidos",
  descricao: "",
  imagemFile: null,
  imagemPreviewUrl: undefined,
});

export function SiteGeneratorForm() {
  const router = useRouter();
  const fileInputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState(1);
  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cidade, setCidade] = useState("");
  const [dominio, setDominio] = useState("");
  const [descricao, setDescricao] = useState("");
  const [objetivo, setObjetivo] = useState<ObjetivoSite>("catalogo");
  const [arquitetura, setArquitetura] =
    useState<ArquiteturaSite>("impacto_local");
  const [paletaPreset, setPaletaPreset] =
    useState<PaletaPreset>("verde_esmeralda");
  const [corCustom, setCorCustom] = useState("#0d9488");
  const [modoPrincipal, setModoPrincipal] = useState<ModoPrincipal>("loja");
  const [templateLoja, setTemplateLoja] =
    useState<TemplateLoja>("delivery_rapido");
  const [chavePix, setChavePix] = useState("");
  const [catalogDrafts, setCatalogDrafts] = useState<ManualCatalogDraft[]>([
    emptyDraft(),
  ]);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [images, setImages] = useState<PreviewImage[]>([]);
  const [domainOk, setDomainOk] = useState(false);
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [progress, setProgress] = useState(8);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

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

  // Live domain validation
  useEffect(() => {
    if (!dominio.trim()) {
      setDomainOk(false);
      setCheckingDomain(false);
      return;
    }
    setCheckingDomain(true);
    setDomainOk(false);
    const t = window.setTimeout(() => {
      if (looksGenericDomain(dominio, nomeEmpresa)) {
        setSuggestions(suggestDomainVariations(dominio, nomeEmpresa, cidade));
      } else {
        setSuggestions([]);
      }
      setDomainOk(true);
      setCheckingDomain(false);
    }, 550);
    return () => window.clearTimeout(t);
  }, [dominio, nomeEmpresa, cidade]);

  function onDomainChange(value: string) {
    setDominio(sanitizeDomainSlug(value));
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

  async function addFiles(fileList: File[]) {
    const room = Math.max(0, 5 - images.length);
    const picked = fileList.slice(0, room);
    if (!picked.length) return;
    const compressed = await Promise.all(
      picked.map((f) => compressImageFile(f)),
    );
    setImages((prev) => [
      ...prev,
      ...compressed.map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        url: URL.createObjectURL(file),
      })),
    ]);
  }

  function removeImage(id: string) {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((img) => img.id !== id);
    });
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragOver(false);
    void addFiles(Array.from(e.dataTransfer.files || []));
  }

  function canContinue(): boolean {
    if (step === 1) return Boolean(modoPrincipal);
    if (step === 2) {
      return Boolean(
        nomeEmpresa.trim() &&
          whatsapp.trim() &&
          cidade.trim() &&
          dominio.trim() &&
          domainOk &&
          descricao.trim(),
      );
    }
    if (step === 3) return Boolean(arquitetura && paletaPreset);
    if (step === 4) {
      if (modoPrincipal === "loja" && !chavePix.trim()) return false;
      return true;
    }
    return false;
  }

  function goNext() {
    setError(null);
    if (!canContinue()) {
      if (step === 2 && !domainOk) {
        setError("Aguarde a validação do domínio.");
      } else if (step === 4 && modoPrincipal === "loja" && !chavePix.trim()) {
        setError("Informe a chave Pix para a Loja Virtual.");
      } else {
        setError("Preencha os campos obrigatórios para continuar.");
      }
      return;
    }
    if (step < 4) setStep((s) => s + 1);
    else void submit();
  }

  async function submit() {
    setError(null);
    setLoading(true);
    try {
      const colors = paletteFromPreset(
        paletaPreset,
        paletaPreset === "custom" ? corCustom : undefined,
      );
      const form = new FormData();
      form.set("nomeEmpresa", nomeEmpresa.trim());
      form.set("whatsapp", whatsapp.trim());
      form.set("cidade", cidade.trim());
      form.set("dominio", sanitizeDomainSlug(dominio));
      form.set("descricao", descricao.trim());
      const resolvedObjetivo: ObjetivoSite =
        modoPrincipal === "loja" ? "catalogo" : objetivo;
      form.set("objetivo", resolvedObjetivo);
      form.set("arquitetura", arquitetura);
      form.set("paletaPreset", paletaPreset);
      form.set(
        "corPrimaria",
        paletaPreset === "custom" ? corCustom : colors.primary,
      );
      form.set(
        "modulos",
        JSON.stringify(
          modoPrincipal === "site"
            ? ["como_funciona", "localizacao"]
            : ["localizacao"],
        ),
      );
      form.set("modoPrincipal", modoPrincipal);
      form.set("templateLoja", templateLoja);
      form.set("tipoSite", tipoSiteFromModo(modoPrincipal));
      form.set("chavePix", modoPrincipal === "loja" ? chavePix.trim() : "");
      // Nudge palette from template on create
      if (modoPrincipal === "loja") {
        if (templateLoja === "delivery_rapido") {
          form.set("corPrimaria", "#ea580c");
          form.set("paletaPreset", "custom");
        } else if (templateLoja === "cardapio_gourmet") {
          form.set("corPrimaria", "#d4a017");
          form.set("paletaPreset", "custom");
        } else if (templateLoja === "vitrine_moderna") {
          form.set("corPrimaria", "#0f172a");
          form.set("paletaPreset", "custom");
        }
      }
      form.set("tokenGateway", "");
      form.set("tokenWhatsappApi", "");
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
            ? catalogDrafts.map(({ nome, preco, categoria, descricao: d }) => ({
                nome,
                preco,
                categoria,
                descricao: d,
              }))
            : [],
        ),
      );

      const imgs = await Promise.all(
        images.map((i) => compressImageFile(i.file)),
      );
      for (const file of imgs) form.append("imagens", file);

      if (modoPrincipal === "loja") {
        for (let index = 0; index < catalogDrafts.length; index++) {
          const draft = catalogDrafts[index];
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
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        throw new Error(data.error || "Não foi possível gerar o site.");
      }
      setProgress(100);
      router.push(`/preview/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
      setLoading(false);
    }
  }

  function onFormSubmit(e: FormEvent) {
    e.preventDefault();
    goNext();
  }

  const progressPct = (step / 4) * 100;

  return (
    <form
      onSubmit={onFormSubmit}
      className="flex min-h-[28rem] flex-col"
    >
      {/* Progress */}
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
        <div className="mt-3 flex gap-1.5">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={loading || s.id > step}
              onClick={() => s.id < step && setStep(s.id)}
              className={`h-1.5 flex-1 rounded-full transition ${
                s.id <= step ? "bg-slate-900" : "bg-slate-100"
              }`}
              aria-label={s.label}
            />
          ))}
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

      <div
        key={step}
        className="wizard-step flex-1 space-y-5"
      >
        {step === 1 && (
          <>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Qual experiência você quer?
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Escolha um caminho exclusivo. Você pode alternar na prévia.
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
                        Mais escolhido para Delivery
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
            {modoPrincipal === "loja" && (
              <div className="space-y-2 pt-2">
                <p className="text-sm font-medium text-slate-700">
                  Template da loja
                </p>
                {TEMPLATES_LOJA.map((t) => {
                  const selected = templateLoja === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={loading}
                      onClick={() => setTemplateLoja(t.id)}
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
            )}
          </>
        )}

        {step === 2 && (
          <>
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Identidade
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Dados essenciais para personalizar o site.
              </p>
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
                placeholder="11999998888"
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
            <Field label="Domínio">
              <div className="flex overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <input
                  required
                  value={dominio}
                  onChange={(e) => onDomainChange(e.target.value)}
                  placeholder="suaempresa"
                  className="wiz-input min-w-0 flex-1 rounded-none border-0 shadow-none"
                  disabled={loading}
                />
                <span className="flex shrink-0 items-center border-l border-slate-200/80 px-3 text-sm text-slate-400">
                  .com.br
                </span>
              </div>
              <div className="mt-2 min-h-[1.25rem] text-sm">
                {checkingDomain && (
                  <span className="text-slate-400">Verificando…</span>
                )}
                {!checkingDomain && domainOk && dominio && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600">
                    <CheckCircle2 className="size-4" aria-hidden />
                    Disponível
                  </span>
                )}
              </div>
              {suggestions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      disabled={loading}
                      onClick={() => onDomainChange(s)}
                      className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600"
                    >
                      {s}.com.br
                    </button>
                  ))}
                </div>
              )}
            </Field>
            <Field label="O que você vende?">
              <textarea
                required
                rows={3}
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Descreva em uma frase o que sua empresa oferece…"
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
                  className="rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-slate-300"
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
                Estilo
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Layout, cores e fotos da marca.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {ARQUITETURAS.map((a) => {
                const selected = arquitetura === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={loading}
                    onClick={() => setArquitetura(a.id)}
                    className={`rounded-2xl border p-3 text-left transition ${
                      selected
                        ? "border-slate-900 shadow-sm"
                        : "border-slate-200/80 bg-slate-50/60"
                    }`}
                  >
                    <div
                      className={`mb-3 aspect-[4/3] rounded-xl ${
                        a.id === "editorial_luxo"
                          ? "bg-gradient-to-br from-stone-200 to-amber-100"
                          : a.id === "tech_conversao"
                            ? "bg-gradient-to-br from-slate-800 to-cyan-700"
                            : "bg-gradient-to-br from-teal-100 to-sky-200"
                      }`}
                    />
                    <span className="block text-sm font-semibold text-slate-900">
                      {a.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {a.blurb}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Cores</p>
              <div className="flex flex-wrap items-center gap-3">
                {PALETAS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    title={p.title}
                    disabled={loading}
                    onClick={() => setPaletaPreset(p.id)}
                    className={`size-9 rounded-full border-2 transition ${
                      paletaPreset === p.id
                        ? "border-slate-900 scale-110"
                        : "border-white shadow-sm"
                    }`}
                    style={{ background: p.primary }}
                    aria-label={p.title}
                  />
                ))}
                <label className="relative size-9 cursor-pointer overflow-hidden rounded-full border-2 border-dashed border-slate-300 shadow-sm">
                  <input
                    type="color"
                    value={corCustom}
                    disabled={loading}
                    onChange={(e) => {
                      setCorCustom(e.target.value);
                      setPaletaPreset("custom");
                    }}
                    className="absolute inset-0 size-full cursor-pointer opacity-0"
                  />
                  <span
                    className="block size-full"
                    style={{ background: corCustom }}
                  />
                </label>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Fotos</p>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                className={`rounded-2xl border border-dashed p-6 text-center transition ${
                  dragOver
                    ? "border-slate-900 bg-slate-50"
                    : "border-slate-200/80 bg-white"
                }`}
              >
                <input
                  ref={fileRef}
                  id={fileInputId}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    void addFiles(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                  disabled={loading}
                />
                <ImagePlus className="mx-auto size-6 text-slate-400" />
                <p className="mt-2 text-sm text-slate-600">
                  Arraste fotos ou{" "}
                  <button
                    type="button"
                    className="font-semibold text-slate-900 underline"
                    onClick={() => fileRef.current?.click()}
                    disabled={loading || images.length >= 5}
                  >
                    escolha arquivos
                  </button>
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Opcional · até 5 · sem fotos usamos um visual elegante
                </p>
              </div>
              {images.length > 0 && (
                <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {images.map((img, index) => (
                    <li
                      key={img.id}
                      className="relative aspect-square overflow-hidden rounded-xl border border-slate-200"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={index === 0 ? "Logo" : `Foto ${index}`}
                        className="size-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(img.id)}
                        className="absolute right-1 top-1 rounded-full bg-black/55 p-1 text-white"
                        aria-label="Remover"
                        disabled={loading}
                      >
                        <X className="size-3.5" />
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
                Vendas
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {modoPrincipal === "loja"
                  ? "Configure o Pix e, se quiser, itens do cardápio."
                  : "Site institucional — nada de carrinho aqui."}
              </p>
            </div>

            {modoPrincipal === "loja" && (
              <Field label="Chave Pix">
                <input
                  required
                  value={chavePix}
                  onChange={(e) => setChavePix(e.target.value)}
                  placeholder="CPF, CNPJ, e-mail ou telefone"
                  className="wiz-input"
                  disabled={loading}
                />
              </Field>
            )}

            {modoPrincipal === "loja" && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <button
                type="button"
                onClick={() => setCatalogOpen((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-800"
                disabled={loading}
              >
                Itens do cardápio
                <span className="text-xs font-medium text-slate-400">
                  {catalogOpen ? "Recolher" : "Opcional"}
                </span>
              </button>
              {catalogOpen && (
                <div className="space-y-3 border-t border-slate-100 px-4 py-4">
                  <p className="text-xs text-slate-500">
                    Em branco, a IA monta o catálogo com preços sugeridos.
                  </p>
                  {catalogDrafts.map((row, index) => (
                    <div
                      key={index}
                      className="grid gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 sm:grid-cols-2"
                    >
                      <input
                        value={row.nome}
                        onChange={(e) =>
                          setCatalogDrafts((prev) =>
                            prev.map((d, i) =>
                              i === index ? { ...d, nome: e.target.value } : d,
                            ),
                          )
                        }
                        placeholder="Nome"
                        className="wiz-input"
                        disabled={loading}
                      />
                      <input
                        value={row.preco}
                        onChange={(e) =>
                          setCatalogDrafts((prev) =>
                            prev.map((d, i) =>
                              i === index ? { ...d, preco: e.target.value } : d,
                            ),
                          )
                        }
                        placeholder="Preço R$"
                        className="wiz-input"
                        disabled={loading}
                      />
                      <input
                        value={row.categoria}
                        onChange={(e) =>
                          setCatalogDrafts((prev) =>
                            prev.map((d, i) =>
                              i === index
                                ? { ...d, categoria: e.target.value }
                                : d,
                            ),
                          )
                        }
                        placeholder="Categoria"
                        className="wiz-input"
                        disabled={loading}
                      />
                      <label className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          disabled={loading}
                          onChange={async (e) => {
                            const raw = e.target.files?.[0];
                            e.target.value = "";
                            if (!raw) return;
                            const file = await compressImageFile(raw);
                            setCatalogDrafts((prev) =>
                              prev.map((d, i) => {
                                if (i !== index) return d;
                                if (d.imagemPreviewUrl) {
                                  URL.revokeObjectURL(d.imagemPreviewUrl);
                                }
                                return {
                                  ...d,
                                  imagemFile: file,
                                  imagemPreviewUrl: URL.createObjectURL(file),
                                };
                              }),
                            );
                          }}
                        />
                        <span className="cursor-pointer rounded-full border border-slate-200 bg-white px-3 py-1.5">
                          {row.imagemPreviewUrl ? "Trocar foto" : "Foto"}
                        </span>
                        {row.imagemPreviewUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={row.imagemPreviewUrl}
                            alt=""
                            className="size-8 rounded-lg object-cover"
                          />
                        )}
                      </label>
                    </div>
                  ))}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      setCatalogDrafts((prev) => [...prev, emptyDraft()])
                    }
                    className="text-xs font-semibold text-slate-700 underline"
                  >
                    + Adicionar item
                  </button>
                </div>
              )}
            </div>
            )}

            {modoPrincipal === "site" && (
              <p className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                Seu site terá páginas institucionais (sobre, serviços, prova
                social). Sem carrinho de delivery.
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

      {/* Fixed-feel footer nav */}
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
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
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
              Gerar meu site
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

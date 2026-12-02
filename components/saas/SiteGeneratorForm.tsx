"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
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
import {
  RECURSOS_VENDAS,
  TIPOS_SITE,
  type ManualCatalogDraft,
  type RecursoVenda,
  type TipoSite,
} from "@/lib/saas/commerce";
import {
  ARQUITETURAS,
  MODULOS,
  OBJETIVOS,
  PALETAS,
  paletteFromPreset,
  type ArquiteturaSite,
  type ModuloSite,
  type ObjetivoSite,
  type PaletaPreset,
} from "@/lib/saas/personalization";

type PreviewImage = {
  id: string;
  file: File;
  url: string;
};

const LOADING_STEPS = [
  "Analisando seu segmento...",
  "Personalizando arquitetura e CTAs...",
  "Escrevendo textos persuasivos...",
  "Montando módulos escolhidos...",
  "Finalizando seu site...",
];

export function SiteGeneratorForm() {
  const router = useRouter();
  const fileInputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);

  const [nomeEmpresa, setNomeEmpresa] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [cidade, setCidade] = useState("");
  const [dominio, setDominio] = useState("");
  const [descricao, setDescricao] = useState("");
  const [objetivo, setObjetivo] = useState<ObjetivoSite>("orcamentos");
  const [arquitetura, setArquitetura] =
    useState<ArquiteturaSite>("impacto_local");
  const [paletaPreset, setPaletaPreset] =
    useState<PaletaPreset>("verde_esmeralda");
  const [corCustom, setCorCustom] = useState("#0d9488");
  const [modulos, setModulos] = useState<ModuloSite[]>([
    "como_funciona",
    "localizacao",
  ]);
  const [tipoSite, setTipoSite] = useState<TipoSite>("vitrine");
  const [chavePix, setChavePix] = useState("");
  const [tokenGateway, setTokenGateway] = useState("");
  const [tokenWhatsappApi, setTokenWhatsappApi] = useState("");
  const [recursosVendas, setRecursosVendas] = useState<RecursoVenda[]>([
    "loja",
    "galeria_faq",
  ]);
  const [catalogDrafts, setCatalogDrafts] = useState<ManualCatalogDraft[]>([
    {
      nome: "",
      preco: "",
      categoria: "Mais Pedidos",
      descricao: "",
      imagemFile: null,
      imagemPreviewUrl: undefined,
    },
  ]);
  const [images, setImages] = useState<PreviewImage[]>([]);
  const [domainOk, setDomainOk] = useState(false);
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState(0);
  const [progress, setProgress] = useState(8);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      setProgress(8);
      return;
    }
    const stepTimer = window.setInterval(() => {
      setLoadingStep((s) => Math.min(s + 1, LOADING_STEPS.length - 1));
    }, 2000);
    const progressTimer = window.setInterval(() => {
      setProgress((p) => Math.min(p + Math.random() * 9 + 3, 92));
    }, 450);
    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(progressTimer);
    };
  }, [loading]);

  function onDomainChange(value: string) {
    const cleaned = sanitizeDomainSlug(value);
    setDominio(cleaned);
    setDomainOk(false);
    if (looksGenericDomain(cleaned, nomeEmpresa)) {
      setSuggestions(suggestDomainVariations(cleaned, nomeEmpresa, cidade));
    } else {
      setSuggestions([]);
    }
  }

  function verifyDomain() {
    if (!dominio.trim()) return;
    setCheckingDomain(true);
    setDomainOk(false);
    if (looksGenericDomain(dominio, nomeEmpresa)) {
      setSuggestions(suggestDomainVariations(dominio, nomeEmpresa, cidade));
    }
    window.setTimeout(() => {
      setDomainOk(true);
      setCheckingDomain(false);
    }, 700);
  }

  function toggleModulo(id: ModuloSite) {
    setModulos((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id],
    );
  }

  function toggleRecurso(id: RecursoVenda) {
    setRecursosVendas((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id],
    );
  }

  function updateDraft(index: number, patch: Partial<ManualCatalogDraft>) {
    setCatalogDrafts((prev) =>
      prev.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  function onFilesSelected(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    setImages((prev) => {
      const room = Math.max(0, 5 - prev.length);
      const next = files.slice(0, room).map((file) => ({
        id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
        file,
        url: URL.createObjectURL(file),
      }));
      return [...prev, ...next];
    });
  }

  function removeImage(id: string) {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((img) => img.id !== id);
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!domainOk) {
      setError('Clique em "Verificar" para confirmar a disponibilidade do domínio.');
      return;
    }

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
      form.set("objetivo", objetivo);
      form.set("arquitetura", arquitetura);
      form.set("paletaPreset", paletaPreset);
      form.set(
        "corPrimaria",
        paletaPreset === "custom" ? corCustom : colors.primary,
      );
      const syncedModulos = Array.from(
        new Set([
          ...modulos,
          ...(recursosVendas.includes("calculadora_instantanea")
            ? (["calculadora"] as ModuloSite[])
            : []),
          ...(recursosVendas.includes("galeria_faq")
            ? ([] as ModuloSite[])
            : []),
        ]),
      );
      form.set("modulos", JSON.stringify(syncedModulos));
      form.set("tipoSite", tipoSite);
      form.set("chavePix", tipoSite === "completo" ? chavePix.trim() : "");
      form.set(
        "tokenGateway",
        tipoSite === "completo" ? tokenGateway.trim() : "",
      );
      form.set(
        "tokenWhatsappApi",
        tipoSite === "completo" ? tokenWhatsappApi.trim() : "",
      );
      // Both modes need catalog; Completo also expects checkout modules
      const recursosForApi = Array.from(
        new Set<RecursoVenda>([
          ...recursosVendas,
          "loja",
          ...(tipoSite === "completo" ? ([] as RecursoVenda[]) : []),
        ]),
      );
      form.set("recursosVendas", JSON.stringify(recursosForApi));
      // Serialize drafts without File blobs
      form.set(
        "catalogoManual",
        JSON.stringify(
          catalogDrafts.map(({ nome, preco, categoria, descricao }) => ({
            nome,
            preco,
            categoria,
            descricao,
          })),
        ),
      );
      if (tipoSite === "completo" && !chavePix.trim()) {
        throw new Error(
          "No modo Completo Automatizado, informe a chave Pix para receber pagamentos.",
        );
      }
      for (const img of images) form.append("imagens", img.file);
      catalogDrafts.forEach((draft, index) => {
        if (draft.imagemFile) {
          form.append(`catalogoImagem_${index}`, draft.imagemFile);
        }
      });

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

  return (
    <form onSubmit={onSubmit} className="vitrine-form space-y-5">
      {loading && (
        <div
          className="vitrine-loading overflow-hidden rounded-2xl border border-[var(--vt-line)] bg-[var(--vt-field)] p-4"
          role="status"
          aria-live="polite"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-[var(--vt-ink)]">
              {LOADING_STEPS[loadingStep]}
            </p>
            <span className="text-xs font-medium tabular-nums text-[var(--vt-muted)]">
              {Math.round(progress)}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,var(--vt-accent),#5eead4)] transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <Field label="Nome da empresa">
        <input
          required
          value={nomeEmpresa}
          onChange={(e) => setNomeEmpresa(e.target.value)}
          placeholder="Ex.: Padaria São Jorge"
          className="vitrine-input"
          disabled={loading}
        />
      </Field>

      <Field label="WhatsApp com DDD">
        <input
          required
          inputMode="tel"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          placeholder="11999998888"
          className="vitrine-input"
          disabled={loading}
        />
      </Field>

      <Field label="Cidade/Estado">
        <input
          required
          value={cidade}
          onChange={(e) => setCidade(e.target.value)}
          placeholder="Campinas, SP"
          className="vitrine-input"
          disabled={loading}
        />
      </Field>

      <Field label="Domínio">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
          <div className="flex min-w-0 flex-1 overflow-hidden rounded-xl border border-[var(--vt-line)] bg-[var(--vt-field)]">
            <input
              required
              value={dominio}
              onChange={(e) => onDomainChange(e.target.value)}
              placeholder="suaempresa"
              className="vitrine-input min-w-0 flex-1 rounded-none border-0 bg-transparent"
              disabled={loading}
            />
            <span className="flex shrink-0 items-center border-l border-[var(--vt-line)] px-3 text-sm text-[var(--vt-muted)]">
              .com.br
            </span>
          </div>
          <button
            type="button"
            onClick={verifyDomain}
            disabled={!dominio || checkingDomain || loading}
            className="rounded-xl border border-[var(--vt-line)] bg-[var(--vt-field)] px-4 py-3 text-sm font-semibold text-[var(--vt-ink)] transition hover:border-[var(--vt-accent)] disabled:opacity-50"
          >
            {checkingDomain ? "Verificando…" : "Verificar"}
          </button>
        </div>
        {domainOk && (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-600">
            <CheckCircle2 className="size-4" aria-hidden />
            Domínio disponível
          </p>
        )}
        {suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                disabled={loading}
                onClick={() => {
                  setDominio(s);
                  setDomainOk(false);
                }}
                className="rounded-full border border-[var(--vt-line)] bg-white/70 px-3 py-1 text-xs font-semibold"
              >
                {s}.com.br
              </button>
            ))}
          </div>
        )}
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--vt-ink)]">
          Objetivo principal
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {OBJETIVOS.map((opt) => {
            const active = objetivo === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={loading}
                onClick={() => setObjetivo(opt.id)}
                className={`rounded-xl border px-3 py-3 text-left transition ${
                  active
                    ? "border-[var(--vt-accent)] bg-[var(--vt-accent-soft)] shadow-[0_0_0_1px_var(--vt-accent)]"
                    : "border-[var(--vt-line)] bg-[var(--vt-field)]"
                }`}
              >
                <span className="block text-sm font-semibold text-[var(--vt-ink)]">
                  {opt.title}
                </span>
                <span className="mt-1 block text-xs text-[var(--vt-muted)]">
                  {opt.blurb}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--vt-ink)]">
          Arquitetura
        </legend>
        <div className="grid gap-2">
          {ARQUITETURAS.map((opt) => {
            const active = arquitetura === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={loading}
                onClick={() => setArquitetura(opt.id)}
                className={`rounded-xl border px-3 py-3 text-left transition ${
                  active
                    ? "border-[var(--vt-accent)] bg-[var(--vt-accent-soft)] shadow-[0_0_0_1px_var(--vt-accent)]"
                    : "border-[var(--vt-line)] bg-[var(--vt-field)]"
                }`}
              >
                <span className="block text-sm font-semibold text-[var(--vt-ink)]">
                  {opt.title}
                </span>
                <span className="mt-1 block text-xs text-[var(--vt-muted)]">
                  {opt.blurb}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--vt-ink)]">
          Paleta de cores
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PALETAS.map((p) => {
            const active = paletaPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={loading}
                onClick={() => setPaletaPreset(p.id)}
                className={`rounded-xl border px-3 py-3 text-left transition ${
                  active
                    ? "border-[var(--vt-accent)] shadow-[0_0_0_1px_var(--vt-accent)]"
                    : "border-[var(--vt-line)] bg-[var(--vt-field)]"
                }`}
              >
                <span className="mb-2 flex gap-1">
                  <span
                    className="size-4 rounded-full"
                    style={{ background: p.primary }}
                  />
                  <span
                    className="size-4 rounded-full"
                    style={{ background: p.secondary }}
                  />
                </span>
                <span className="text-xs font-semibold text-[var(--vt-ink)]">
                  {p.title}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            disabled={loading}
            onClick={() => setPaletaPreset("custom")}
            className={`rounded-xl border px-3 py-3 text-left transition ${
              paletaPreset === "custom"
                ? "border-[var(--vt-accent)] shadow-[0_0_0_1px_var(--vt-accent)]"
                : "border-[var(--vt-line)] bg-[var(--vt-field)]"
            }`}
          >
            <span className="mb-2 block text-xs font-semibold text-[var(--vt-ink)]">
              Cor da marca
            </span>
            <input
              type="color"
              value={corCustom}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                setPaletaPreset("custom");
                setCorCustom(e.target.value);
              }}
              className="h-8 w-full cursor-pointer rounded border-0 bg-transparent"
              disabled={loading}
              aria-label="Escolher cor da marca"
            />
          </button>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--vt-ink)]">
          Módulos extras
        </legend>
        <div className="space-y-2">
          {MODULOS.map((m) => {
            const checked = modulos.includes(m.id);
            return (
              <label
                key={m.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition ${
                  checked
                    ? "border-[var(--vt-accent)] bg-[var(--vt-accent-soft)]"
                    : "border-[var(--vt-line)] bg-[var(--vt-field)]"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={checked}
                  disabled={loading}
                  onChange={() => toggleModulo(m.id)}
                />
                <span>
                  <span className="block text-sm font-semibold text-[var(--vt-ink)]">
                    {m.title}
                  </span>
                  <span className="block text-xs text-[var(--vt-muted)]">
                    {m.blurb}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--vt-ink)]">
          Tipo do seu site
        </legend>
        <p className="mb-3 text-xs text-[var(--vt-muted)]">
          Escolha como seus clientes vão comprar — obrigatório.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {TIPOS_SITE.map((t) => {
            const selected = tipoSite === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={loading}
                onClick={() => setTipoSite(t.id)}
                aria-pressed={selected}
                className={`rounded-2xl border px-4 py-5 text-left transition ${
                  selected
                    ? "border-[var(--vt-accent)] bg-[var(--vt-accent-soft)] shadow-[0_12px_40px_rgba(13,148,136,0.12)]"
                    : "border-[var(--vt-line)] bg-[var(--vt-field)] hover:border-[var(--vt-accent)]"
                }`}
              >
                <span className="block text-lg font-bold text-[var(--vt-ink)]">
                  {t.title}
                </span>
                <span className="mt-1 block text-sm leading-snug text-[var(--vt-muted)]">
                  {t.blurb}
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--vt-ink)]">
          Recursos e Vendas do Seu Site
        </legend>

        {tipoSite === "completo" && (
          <div className="mb-4 space-y-3 rounded-2xl border border-[var(--vt-line)] bg-[var(--vt-field)] p-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--vt-muted)]">
              Completo Automatizado — pagamentos
            </p>
            <Field label="Chave Pix (CPF/CNPJ/e-mail/telefone/aleatória) *">
              <input
                required={tipoSite === "completo"}
                value={chavePix}
                onChange={(e) => setChavePix(e.target.value)}
                placeholder="ex.: 11999998888 ou pix@suaempresa.com"
                className="vitrine-input"
                disabled={loading}
              />
            </Field>
            <Field label="Token do gateway (opcional)">
              <input
                value={tokenGateway}
                onChange={(e) => setTokenGateway(e.target.value)}
                placeholder="Token do provedor de pagamento"
                className="vitrine-input"
                disabled={loading}
                autoComplete="off"
              />
            </Field>
            <Field label="Token WhatsApp API (opcional)">
              <input
                value={tokenWhatsappApi}
                onChange={(e) => setTokenWhatsappApi(e.target.value)}
                placeholder="Token da API oficial do WhatsApp Business"
                className="vitrine-input"
                disabled={loading}
                autoComplete="off"
              />
            </Field>
          </div>
        )}

        {tipoSite === "vitrine" && (
          <p className="mb-3 rounded-xl border border-[var(--vt-line)] bg-[var(--vt-field)] px-3 py-2 text-xs text-[var(--vt-muted)]">
            Modo Vitrine: catálogo com CTA no WhatsApp e lista de interesse —
            sem carrinho nem checkout.
          </p>
        )}

        <div className="mt-3 space-y-2">
          {RECURSOS_VENDAS.map((r) => {
            const checked = recursosVendas.includes(r.id);
            return (
              <label
                key={r.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 transition ${
                  checked
                    ? "border-[var(--vt-accent)] bg-[var(--vt-accent-soft)]"
                    : "border-[var(--vt-line)] bg-[var(--vt-field)]"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={checked}
                  disabled={loading}
                  onChange={() => toggleRecurso(r.id)}
                />
                <span>
                  <span className="block text-sm font-semibold text-[var(--vt-ink)]">
                    {r.title}
                  </span>
                  <span className="block text-xs text-[var(--vt-muted)]">
                    {r.blurb}
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-4 rounded-xl border border-[var(--vt-line)] bg-[var(--vt-field)] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--vt-ink)]">
              Produtos / serviços / cardápio
            </p>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                setCatalogDrafts((prev) => [
                  ...prev,
                  {
                    nome: "",
                    preco: "",
                    categoria: "Mais Pedidos",
                    descricao: "",
                    imagemFile: null,
                    imagemPreviewUrl: undefined,
                  },
                ])
              }
              className="rounded-full border border-[var(--vt-line)] px-3 py-1 text-xs font-semibold"
            >
              + Adicionar Item
            </button>
          </div>
          <p className="mb-3 text-xs text-[var(--vt-muted)]">
            Deixe em branco para a IA montar um catálogo completo com preços
            sugeridos. Você pode anexar uma foto por item.
          </p>
          <div className="space-y-3">
            {catalogDrafts.map((row, index) => (
              <div
                key={index}
                className="grid gap-2 rounded-lg border border-[var(--vt-line)] bg-white/60 p-2 sm:grid-cols-2"
              >
                <input
                  value={row.nome}
                  onChange={(e) => updateDraft(index, { nome: e.target.value })}
                  placeholder="Nome do item"
                  className="vitrine-input"
                  disabled={loading}
                />
                <input
                  value={row.preco}
                  onChange={(e) => updateDraft(index, { preco: e.target.value })}
                  placeholder="Preço R$ (ex.: 49,90)"
                  className="vitrine-input"
                  disabled={loading}
                />
                <input
                  value={row.categoria}
                  onChange={(e) =>
                    updateDraft(index, { categoria: e.target.value })
                  }
                  placeholder="Categoria"
                  className="vitrine-input"
                  disabled={loading}
                />
                <input
                  value={row.descricao}
                  onChange={(e) =>
                    updateDraft(index, { descricao: e.target.value })
                  }
                  placeholder="Descrição curta"
                  className="vitrine-input"
                  disabled={loading}
                />
                <div className="flex items-center gap-2 sm:col-span-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--vt-line)] bg-white/80 px-3 py-2 text-xs font-semibold text-[var(--vt-muted)]">
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={loading}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        e.target.value = "";
                        setCatalogDrafts((prev) =>
                          prev.map((d, i) => {
                            if (i !== index) return d;
                            if (d.imagemPreviewUrl) {
                              URL.revokeObjectURL(d.imagemPreviewUrl);
                            }
                            return {
                              ...d,
                              imagemFile: file,
                              imagemPreviewUrl: file
                                ? URL.createObjectURL(file)
                                : undefined,
                            };
                          }),
                        );
                      }}
                    />
                    {row.imagemPreviewUrl ? "Trocar foto" : "Anexar foto"}
                  </label>
                  {row.imagemPreviewUrl && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={row.imagemPreviewUrl}
                        alt=""
                        className="size-10 rounded-lg object-cover"
                      />
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() =>
                          setCatalogDrafts((prev) =>
                            prev.map((d, i) => {
                              if (i !== index) return d;
                              if (d.imagemPreviewUrl) {
                                URL.revokeObjectURL(d.imagemPreviewUrl);
                              }
                              return {
                                ...d,
                                imagemFile: null,
                                imagemPreviewUrl: undefined,
                              };
                            }),
                          )
                        }
                        className="text-xs font-semibold text-red-600"
                      >
                        Remover
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </fieldset>

      <Field label="Descreva sua empresa, produtos e diferenciais">
        <textarea
          required
          rows={4}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Somos uma padaria artesanal no centro…"
          className="vitrine-input resize-y"
          disabled={loading}
        />
      </Field>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <label
            htmlFor={fileInputId}
            className="text-sm font-semibold text-[var(--vt-ink)]"
          >
            Imagens (logo + até 4 fotos)
          </label>
          <span className="text-xs text-[var(--vt-muted)]">
            {images.length}/5 · opcional — IA gera se vazio
          </span>
        </div>
        <input
          ref={fileRef}
          id={fileInputId}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={onFilesSelected}
          disabled={loading}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={images.length >= 5 || loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--vt-line)] bg-[var(--vt-field)] px-4 py-6 text-sm font-medium text-[var(--vt-muted)] transition hover:border-[var(--vt-accent)] disabled:opacity-50"
        >
          <ImagePlus className="size-5" aria-hidden />
          Adicionar imagens
        </button>
        {images.length > 0 && (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {images.map((img, index) => (
              <li
                key={img.id}
                className="group relative aspect-square overflow-hidden rounded-lg border border-[var(--vt-line)]"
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
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white"
                  aria-label="Remover imagem"
                  disabled={loading}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="vitrine-cta group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl px-5 py-4 text-base font-bold text-[#042f2e] transition disabled:opacity-70"
      >
        <span className="absolute inset-0 bg-[linear-gradient(120deg,#5eead4,#99f6e4_40%,#fde68a_78%,#5eead4)] opacity-95 transition group-hover:scale-[1.02]" />
        <span className="relative flex items-center gap-2">
          {loading ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden />
              Personalizando seu site…
            </>
          ) : (
            <>
              <Sparkles className="size-5" aria-hidden />
              Gerar Meu Site com IA
            </>
          )}
        </span>
      </button>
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
      <span className="mb-2 block text-sm font-semibold text-[var(--vt-ink)]">
        {label}
      </span>
      {children}
    </label>
  );
}

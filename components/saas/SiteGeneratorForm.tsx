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
import { ESTILOS, type EstiloSite } from "@/lib/saas/types";

type PreviewImage = {
  id: string;
  file: File;
  url: string;
};

const LOADING_STEPS = [
  "Analisando seu segmento...",
  "Escrevendo textos persuasivos...",
  "Otimizando layout para celular...",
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
  const [estilo, setEstilo] = useState<EstiloSite>("Limpo Corporativo");
  const [descricao, setDescricao] = useState("");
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
    }, 2200);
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
    const generic = looksGenericDomain(dominio, nomeEmpresa);
    if (generic) {
      setSuggestions(suggestDomainVariations(dominio, nomeEmpresa, cidade));
    }
    window.setTimeout(() => {
      setDomainOk(true);
      setCheckingDomain(false);
    }, 700);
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
      const form = new FormData();
      form.set("nomeEmpresa", nomeEmpresa.trim());
      form.set("whatsapp", whatsapp.trim());
      form.set("cidade", cidade.trim());
      form.set("dominio", sanitizeDomainSlug(dominio));
      form.set("estilo", estilo);
      form.set("descricao", descricao.trim());
      for (const img of images) {
        form.append("imagens", img.file);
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
              className="vitrine-progress-bar h-full rounded-full bg-[linear-gradient(90deg,var(--vt-accent),#5eead4)] transition-[width] duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <ul className="mt-3 space-y-1.5">
            {LOADING_STEPS.map((step, i) => (
              <li
                key={step}
                className={`flex items-center gap-2 text-xs transition ${
                  i <= loadingStep
                    ? "text-[var(--vt-ink)]"
                    : "text-[var(--vt-muted)]/55"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    i < loadingStep
                      ? "bg-teal-500"
                      : i === loadingStep
                        ? "animate-pulse bg-[var(--vt-accent)]"
                        : "bg-black/15"
                  }`}
                />
                {step}
              </li>
            ))}
          </ul>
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
          onChange={(e) => {
            setCidade(e.target.value);
            if (dominio && looksGenericDomain(dominio, nomeEmpresa)) {
              setSuggestions(
                suggestDomainVariations(dominio, nomeEmpresa, e.target.value),
              );
            }
          }}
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
          <div className="mt-3">
            <p className="text-xs font-medium text-[var(--vt-muted)]">
              Sugestões mais fortes para sua marca:
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setDominio(s);
                    setDomainOk(false);
                    setSuggestions(
                      suggestDomainVariations(s, nomeEmpresa, cidade),
                    );
                  }}
                  className="rounded-full border border-[var(--vt-line)] bg-white/70 px-3 py-1 text-xs font-semibold text-[var(--vt-ink)] transition hover:border-[var(--vt-accent)] hover:bg-[var(--vt-accent-soft)]"
                >
                  {s}.com.br
                </button>
              ))}
            </div>
          </div>
        )}
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--vt-ink)]">
          Estilo
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ESTILOS.map((option) => {
            const active = estilo === option;
            return (
              <button
                key={option}
                type="button"
                disabled={loading}
                onClick={() => setEstilo(option)}
                className={`rounded-xl border px-3 py-3 text-left text-sm font-medium transition ${
                  active
                    ? "border-[var(--vt-accent)] bg-[var(--vt-accent-soft)] text-[var(--vt-ink)] shadow-[0_0_0_1px_var(--vt-accent)]"
                    : "border-[var(--vt-line)] bg-[var(--vt-field)] text-[var(--vt-muted)] hover:border-[var(--vt-accent)]/50"
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </fieldset>

      <Field label="Descreva sua empresa, produtos e diferenciais">
        <textarea
          required
          rows={4}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          placeholder="Somos uma padaria artesanal no centro, famosos pelo pão de fermentação natural e atendimento de família…"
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
            {images.length}/5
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
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--vt-line)] bg-[var(--vt-field)] px-4 py-6 text-sm font-medium text-[var(--vt-muted)] transition hover:border-[var(--vt-accent)] hover:text-[var(--vt-ink)] disabled:opacity-50"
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
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                  aria-label="Remover imagem"
                  disabled={loading}
                >
                  <X className="size-3.5" />
                </button>
                {index === 0 && (
                  <span className="absolute bottom-1 left-1 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                    Logo
                  </span>
                )}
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
              Criando sua presença digital…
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

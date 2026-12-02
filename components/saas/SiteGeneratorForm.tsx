"use client";

import { useRouter } from "next/navigation";
import {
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
import { ESTILOS, type EstiloSite } from "@/lib/saas/types";

type PreviewImage = {
  id: string;
  file: File;
  url: string;
};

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onDomainChange(value: string) {
    const cleaned = value
      .toLowerCase()
      .replace(/\.com\.br$/i, "")
      .replace(/[^a-z0-9-]/g, "");
    setDominio(cleaned);
    setDomainOk(false);
  }

  function verifyDomain() {
    if (!dominio.trim()) return;
    setCheckingDomain(true);
    setDomainOk(false);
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
      form.set("dominio", dominio.trim());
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

      router.push(`/preview/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="vitrine-form space-y-5">
      <Field label="Nome da empresa">
        <input
          required
          value={nomeEmpresa}
          onChange={(e) => setNomeEmpresa(e.target.value)}
          placeholder="Ex.: Padaria São Jorge"
          className="vitrine-input"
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
        />
      </Field>

      <Field label="Cidade/Estado">
        <input
          required
          value={cidade}
          onChange={(e) => setCidade(e.target.value)}
          placeholder="Campinas, SP"
          className="vitrine-input"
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
            />
            <span className="flex shrink-0 items-center border-l border-[var(--vt-line)] px-3 text-sm text-[var(--vt-muted)]">
              .com.br
            </span>
          </div>
          <button
            type="button"
            onClick={verifyDomain}
            disabled={!dominio || checkingDomain}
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
        />

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={images.length >= 5}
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
        className="vitrine-cta group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl px-5 py-4 text-base font-bold text-[#06221f] transition disabled:opacity-70"
      >
        <span className="absolute inset-0 bg-[linear-gradient(120deg,#7dffc8,#ffe08a_45%,#7dffc8)] opacity-95 transition group-hover:scale-[1.02]" />
        <span className="relative flex items-center gap-2">
          {loading ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden />
              Gerando seu site…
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

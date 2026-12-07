"use client";

import { Loader2, Sparkles, X } from "lucide-react";
import { useState } from "react";

type Props = {
  /** Current photo (http(s), data URL, or blob URL). Required to run. */
  imageSrc?: string | null;
  dishName?: string;
  category?: string;
  /** Optional item description for AI generation */
  descricao?: string;
  /** Niche hint — beauty niches generate services, not food */
  nicho?: string;
  disabled?: boolean;
  className?: string;
  /** Compact button for dense editors */
  compact?: boolean;
  /** Called when user applies the enhanced image (data URL). */
  onApply: (dataUrl: string) => void | Promise<void>;
};

async function srcToPayload(
  src: string,
): Promise<{ imageBase64?: string; imageUrl?: string }> {
  if (src.startsWith("data:")) {
    return { imageBase64: src };
  }
  if (src.startsWith("blob:")) {
    const res = await fetch(src);
    const blob = await res.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Falha ao ler a foto."));
      reader.readAsDataURL(blob);
    });
    return { imageBase64: dataUrl };
  }
  if (/^https?:\/\//i.test(src)) {
    return { imageUrl: src };
  }
  throw new Error("Foto inválida — envie ou escolha uma imagem primeiro.");
}

export function MelhorarFotoStudio({
  imageSrc,
  dishName,
  category,
  descricao,
  nicho,
  disabled,
  className = "",
  compact,
  onApply,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [antes, setAntes] = useState<string | null>(null);
  const [depois, setDepois] = useState<string | null>(null);
  const [via, setVia] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  async function run() {
    setError(null);
    const hasImage = Boolean(imageSrc?.trim());
    const hasName = Boolean(dishName?.trim());
    if (!hasImage && !hasName) {
      setError("Informe o nome do item ou envie uma foto.");
      return;
    }
    setLoading(true);
    try {
      if (!hasImage) {
        const res = await fetch("/api/ia/gerar-foto-produto", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nome: dishName,
            descricao: descricao || category || undefined,
            nicho: nicho || undefined,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          dataUrl?: string;
          imageUrl?: string;
          error?: string;
          model?: string | null;
        };
        const url = data.dataUrl || data.imageUrl;
        if (!res.ok || !url) {
          throw new Error(data.error || "Falha ao gerar foto do produto.");
        }
        setAntes(null);
        setDepois(url);
        setVia(data.model || "gemini");
        setOpen(true);
        return;
      }

      const payload = await srcToPayload(imageSrc!.trim());
      const res = await fetch("/api/ia/melhorar-foto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          dishName: dishName || undefined,
          category: category || undefined,
          niche: nicho || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        antes?: string | null;
        depois?: string;
        via?: string;
        error?: string;
        generated?: boolean;
      };
      if (!res.ok || !data.depois) {
        throw new Error(data.error || "Falha ao gerar foto 4K.");
      }
      setAntes(data.antes || imageSrc || data.depois);
      setDepois(data.depois);
      setVia(data.via || null);
      setOpen(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível gerar a foto 4K.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function apply() {
    if (!depois) return;
    setApplying(true);
    try {
      await onApply(depois);
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Falha ao aplicar no cardápio.",
      );
    } finally {
      setApplying(false);
    }
  }

  return (
    <>
      <div className={`min-w-0 ${className}`}>
        <button
          type="button"
          disabled={disabled || loading || (!imageSrc && !dishName?.trim())}
          onClick={() => void run()}
          title={
            imageSrc
              ? "Transformar Foto em Estúdio 4K (IA)"
              : "Gerar foto 4K pelo nome do item"
          }
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-45 ${
            compact
              ? "h-8 px-2.5 text-[11px]"
              : "h-9 px-3 text-[12px]"
          }`}
        >
          {loading ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="size-3.5 text-emerald-600" aria-hidden />
          )}
          <span className={compact ? "hidden sm:inline" : ""}>
            {loading
              ? "Gerando 4K…"
              : imageSrc
                ? "✨ Transformar Foto em Estúdio 4K (IA)"
                : "✨ Gerar Foto 4K (IA)"}
          </span>
          {compact ? (
            <span className="sm:hidden">✨ 4K IA</span>
          ) : null}
        </button>
        {error ? (
          <p className="mt-1 text-[11px] leading-snug text-red-600" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {open && antes && depois ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center">
          <button
            type="button"
            aria-label="Fechar"
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                  Estúdio 4K · {via === "gemini" ? "IA Gemini" : "HD local"}
                </p>
                <h3 className="mt-1 text-[17px] font-semibold text-zinc-900">
                  Antes vs Depois
                </h3>
                <p className="mt-1 text-[13px] text-zinc-500">
                  {dishName || "Prato"}
                  {category ? ` · ${category}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex size-9 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <figure className="min-w-0">
                <div className="aspect-square overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={antes}
                    alt="Antes"
                    className="h-full w-full object-cover"
                  />
                </div>
                <figcaption className="mt-1.5 text-center text-[12px] font-medium text-zinc-500">
                  Antes
                </figcaption>
              </figure>
              <figure className="min-w-0">
                <div className="aspect-square overflow-hidden rounded-2xl border border-emerald-200 bg-zinc-50 ring-1 ring-emerald-500/20">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={depois}
                    alt="Depois"
                    className="h-full w-full object-cover"
                  />
                </div>
                <figcaption className="mt-1.5 text-center text-[12px] font-medium text-emerald-700">
                  Depois · Estúdio 4K
                </figcaption>
              </figure>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={applying}
                onClick={() => void apply()}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#18181B] text-[14px] font-semibold text-white hover:bg-black disabled:opacity-60"
              >
                {applying ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Sparkles className="size-4" aria-hidden />
                )}
                Aplicar no cardápio
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-12 items-center justify-center rounded-xl border border-zinc-200 px-5 text-[14px] font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Convert a data URL into a File for FormData uploads. */
export function dataUrlToFile(dataUrl: string, filename = "prato-4k.jpg"): File {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/i);
  const mime = m?.[1] || "image/jpeg";
  const b64 = m?.[2] || "";
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  const ext = mime.includes("png") ? "png" : "jpg";
  const name = filename.replace(/\.(jpe?g|png|webp)$/i, "") + `.${ext}`;
  return new File([bytes], name, { type: mime });
}

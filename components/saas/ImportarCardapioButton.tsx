"use client";

import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import type { CardapioImportado } from "@/lib/saas/cardapio-importado";
import { compressImageFile } from "@/lib/saas/compress-image";

const MAX_FILES = 5;

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result || "");
      const comma = value.indexOf(",");
      resolve(comma >= 0 ? value.slice(comma + 1) : value);
    };
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

export function ImportarCardapioButton({
  nicho,
  onImported,
  label = "📸 Subir Foto/Print do Cardápio Atual (A IA monta tudo sozinha)",
  prominent = true,
}: {
  nicho: string;
  onImported: (menu: CardapioImportado) => void;
  label?: string;
  prominent?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function onPick(list: FileList | null) {
    const files = Array.from(list || []).slice(0, MAX_FILES);
    if (inputRef.current) inputRef.current.value = "";
    if (!files.length) return;
    if (!nicho.trim()) {
      setError("Escolha o nicho da loja antes de importar o cardápio.");
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const arquivos = [];
      for (const file of files) {
        const isPdf =
          file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
        if (isPdf && file.size > 4 * 1024 * 1024) {
          throw new Error("O PDF precisa ter até 4 MB.");
        }
        const prepared = isPdf ? file : await compressImageFile(file);
        const base64 = await fileToBase64(prepared);
        arquivos.push({
          nome: file.name,
          mimeType: isPdf ? "application/pdf" : prepared.type || "image/jpeg",
          base64,
        });
      }
      const res = await fetch("/api/ia/importar-cardapio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nicho, arquivos }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        message?: string;
        nomeLoja?: string;
        categorias?: CardapioImportado["categorias"];
        totalItens?: number;
      };
      if (!res.ok || !data.ok || !data.categorias?.length) {
        throw new Error(
          data.message || data.error || "Não foi possível ler esse cardápio.",
        );
      }
      const menu: CardapioImportado = {
        nomeLoja: String(data.nomeLoja || "").trim(),
        categorias: data.categorias,
      };
      onImported(menu);
      const extra = files.length > MAX_FILES ? " Usei os 5 primeiros arquivos." : "";
      setNote(
        `${data.totalItens || 0} itens em ${menu.categorias.length} categorias.${extra}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao importar o cardápio.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.pdf"
        multiple
        className="sr-only"
        onChange={(event) => void onPick(event.target.files)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className={
          prominent
            ? "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-zinc-950 px-4 py-3 text-left text-[14px] font-semibold text-white disabled:opacity-50"
            : "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-3 py-2 text-[13px] font-semibold text-zinc-950 disabled:opacity-50"
        }
      >
        {busy ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden /> : null}
        {busy ? "Lendo cardápio…" : label}
      </button>
      <p className="text-[12px] leading-relaxed text-zinc-500">
        Até 5 fotos, prints ou um PDF. A IA monta categorias, preços e descrições.
      </p>
      {note ? <p className="text-[12px] font-medium text-emerald-700">{note}</p> : null}
      {error ? (
        <p className="text-[12px] font-medium text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

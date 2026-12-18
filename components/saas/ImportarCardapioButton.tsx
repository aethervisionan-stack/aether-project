"use client";

import { Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import type { CardapioImportado } from "@/lib/saas/cardapio-importado";
import { cropItemPhotosFromImage } from "@/lib/crop-menu-photos";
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

export function ImportarCardapioStudio({
  nicho,
  onApply,
}: {
  nicho: string;
  onApply: (
    menu: CardapioImportado,
    mode: "replace" | "append",
  ) => void | Promise<void>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState<"replace" | "append" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState<CardapioImportado | null>(null);

  async function onPick(list: FileList | null) {
    const all = Array.from(list || []);
    const files = all.slice(0, MAX_FILES);
    if (inputRef.current) inputRef.current.value = "";
    if (!files.length) return;
    if (!nicho.trim()) {
      setError("Escolha o nicho da loja antes de importar o cardápio.");
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    setPending(null);
    try {
      const menu = await attachCroppedPhotos(files, await readMenuFromFiles(files, nicho));
      setPending(menu);
      const extra =
        all.length > MAX_FILES ? " Usei os 5 primeiros arquivos." : "";
      setNote(
        `${countMenuItems(menu)} itens em ${menu.categorias.length} categorias.${extra}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao importar o cardápio.");
    } finally {
      setBusy(false);
    }
  }

  async function choose(mode: "replace" | "append") {
    if (!pending || applying) return;
    setApplying(mode);
    setError(null);
    try {
      await onApply(pending, mode);
      setPending(null);
      setNote(
        mode === "replace"
          ? "Cardápio substituído e salvo."
          : "Itens adicionados e salvos.",
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar o cardápio.",
      );
    } finally {
      setApplying(null);
    }
  }

  const locked = busy || applying !== null;

  return (
    <div className="rounded-2xl bg-zinc-950 p-4 text-white">
      <p className="text-[13px] font-semibold">Cardápio real em 1 clique</p>
      <p className="mt-1 text-[12px] leading-relaxed text-zinc-300">
        Até 5 prints de celular, fotos da galeria ou da câmera, ou um PDF.
      </p>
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
        disabled={locked}
        onClick={() => inputRef.current?.click()}
        className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-left text-[14px] font-semibold text-zinc-950 disabled:opacity-50"
      >
        {busy ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden /> : null}
        {busy ? "Lendo cardápio…" : "📸 Importar Cardápio via Print ou Foto (IA)"}
      </button>
      {pending ? (
        <div className="mt-3 space-y-2">
          <p className="text-[12px] leading-relaxed text-zinc-200">
            {countMenuItems(pending)} itens prontos. O que fazer com o cardápio atual?
          </p>
          <button
            type="button"
            disabled={locked}
            onClick={() => void choose("replace")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-white px-3 py-2 text-left text-[13px] font-semibold text-zinc-950 disabled:opacity-50"
          >
            {applying === "replace" ? "Salvando…" : "Substituir cardápio atual pelos itens importados"}
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={() => void choose("append")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-white/30 bg-transparent px-3 py-2 text-left text-[13px] font-semibold text-white disabled:opacity-50"
          >
            {applying === "append" ? "Salvando…" : "Adicionar aos itens existentes"}
          </button>
        </div>
      ) : null}
      {note && !pending ? (
        <p className="mt-2 text-[12px] font-medium text-emerald-300">{note}</p>
      ) : null}
      {note && pending ? (
        <p className="mt-2 text-[12px] font-medium text-emerald-300">{note}</p>
      ) : null}
      {error ? (
        <p className="mt-2 text-[12px] font-medium text-red-300" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

async function readMenuFromFiles(
  files: File[],
  nicho: string,
): Promise<CardapioImportado> {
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
    throw new Error(data.message || data.error || "Não foi possível ler esse cardápio.");
  }
  return {
    nomeLoja: String(data.nomeLoja || "").trim(),
    categorias: data.categorias,
  };
}

function countMenuItems(menu: CardapioImportado): number {
  return menu.categorias.reduce((sum, cat) => sum + cat.itens.length, 0);
}

function isPdfFile(file: File): boolean {
  return file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
}

async function attachCroppedPhotos(
  files: File[],
  menu: CardapioImportado,
): Promise<CardapioImportado> {
  let categorias = menu.categorias;
  for (let index = 0; index < files.length; index += 1) {
    if (isPdfFile(files[index])) continue;
    categorias = await cropItemPhotosFromImage(files[index], categorias, index);
  }
  return { ...menu, categorias };
}

export function ImportarCardapioButton({
  nicho,
  onImported,
  label = "📸 Subir Foto/Print do Cardápio Atual (A IA monta tudo sozinha)",
  prominent = true,
  dropzone = false,
}: {
  nicho: string;
  onImported: (menu: CardapioImportado) => void;
  label?: string;
  prominent?: boolean;
  /** Large drag-and-drop surface with an attached-file count. */
  dropzone?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [fileCount, setFileCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function onPick(list: FileList | null) {
    const all = Array.from(list || []);
    const files = all.slice(0, MAX_FILES);
    if (inputRef.current) inputRef.current.value = "";
    if (!files.length) return;
    if (!nicho.trim()) {
      setError("Escolha o nicho da loja antes de importar o cardápio.");
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    setFileCount(files.length);
    try {
      const menu = await readMenuFromFiles(files, nicho);
      onImported(menu);
      const extra = all.length > MAX_FILES ? " Usei os 5 primeiros arquivos." : "";
      setNote(
        `${countMenuItems(menu)} itens em ${menu.categorias.length} categorias.${extra}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao importar o cardápio.");
    } finally {
      setBusy(false);
    }
  }

  const fileLabel =
    fileCount === 1
      ? "1 arquivo anexado"
      : fileCount > 1
        ? `${fileCount} arquivos anexados`
        : "Nenhum arquivo anexado";

  if (dropzone) {
    return (
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          void onPick(event.dataTransfer.files);
        }}
        className={`rounded-3xl border-2 border-dashed px-4 py-6 text-center transition ${
          dragOver
            ? "border-zinc-950 bg-zinc-50"
            : "border-zinc-300 bg-white hover:border-zinc-500"
        }`}
      >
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
          className="mx-auto inline-flex min-h-12 max-w-full items-center justify-center gap-2 whitespace-normal rounded-2xl bg-zinc-950 px-4 py-3 text-[14px] font-semibold leading-snug text-white disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden /> : null}
          {busy ? "Lendo cardápio…" : label}
        </button>
        <p className="mt-3 text-[13px] text-zinc-600">
          Arraste o print ou o PDF aqui, ou toque para selecionar.
        </p>
        <p className="mt-1 text-[12px] font-semibold tabular-nums text-zinc-900">
          {fileLabel}
        </p>
        {note ? <p className="mt-2 text-[12px] font-medium text-emerald-700">{note}</p> : null}
        {error ? (
          <p className="mt-2 text-[12px] font-medium text-red-700" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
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
            : "inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-normal rounded-2xl border border-zinc-300 bg-white px-3 py-2 text-center text-[13px] font-semibold leading-snug text-zinc-950 disabled:opacity-50"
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

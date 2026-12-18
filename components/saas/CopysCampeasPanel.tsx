"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import type { CopyCampea } from "@/lib/saas/treinamento-parceiros";

type Props = {
  nomeLoja: string;
  linkPrevia: string;
  onNomeLoja: (value: string) => void;
  onLinkPrevia: (value: string) => void;
  copys: CopyCampea[];
  copiedKey: string | null;
  onCopy: (id: string, texto: string) => void;
};

export function CopysCampeasPanel({
  nomeLoja,
  linkPrevia,
  onNomeLoja,
  onLinkPrevia,
  copys,
  copiedKey,
  onCopy,
}: Props) {
  return (
    <div className="min-w-0">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block min-w-0 text-[13px] text-zinc-500">
          Nome da Loja do Lead
          <input
            value={nomeLoja}
            onChange={(e) => onNomeLoja(e.target.value)}
            placeholder="Ex.: Cantina da Praça"
            className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-950 outline-none focus:border-zinc-400"
          />
        </label>
        <label className="block min-w-0 text-[13px] text-zinc-500">
          Link da Prévia
          <input
            value={linkPrevia}
            onChange={(e) => onLinkPrevia(e.target.value)}
            placeholder="Se vazio, entra o seu link oficial"
            className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-950 outline-none focus:border-zinc-400"
          />
        </label>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3">
        {copys.map((copy) => (
          <article
            key={copy.id}
            className="flex min-w-0 flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="min-w-0 text-[15px] font-semibold leading-snug text-zinc-950">
                {copy.titulo}
              </h3>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                {copy.selo}
              </span>
            </div>
            <p className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-[13px] leading-relaxed text-zinc-700">
              {copy.texto}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => onCopy(copy.id, copy.texto)}
                className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border border-zinc-200 bg-white px-4 text-[13px] font-semibold text-zinc-900"
              >
                {copiedKey === copy.id ? (
                  <Check className="size-4" strokeWidth={1.5} aria-hidden />
                ) : (
                  <Copy className="size-4" strokeWidth={1.5} aria-hidden />
                )}
                {copiedKey === copy.id ? "Copiado" : "📋 Copiar Copy Completa"}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(copy.texto)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 text-center text-[13px] font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden />
                📲 Abrir no WhatsApp
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

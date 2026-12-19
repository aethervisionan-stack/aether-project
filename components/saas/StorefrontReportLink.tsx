"use client";

import { useState } from "react";

export function StorefrontReportLink({ storeName }: { storeName: string }) {
  const [open, setOpen] = useState(false);
  const mailto = `mailto:mynewstore.an@gmail.com?subject=${encodeURIComponent(
    `Denúncia de loja: ${storeName}`,
  )}&body=${encodeURIComponent(
    `Quero denunciar a loja ${storeName} por conteúdo suspeito ou phishing.`,
  )}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-2 text-[11px] font-medium text-zinc-400 underline-offset-2 hover:underline"
      >
        Denunciar esta loja
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 min-[520px]:items-center">
          <div className="w-full max-w-sm rounded-2xl bg-white p-4 text-left text-zinc-950">
            <p className="text-[15px] font-semibold">Denunciar esta loja</p>
            <p className="mt-2 text-[13px] leading-relaxed text-zinc-700">
              Se esta vitrine parecer golpe, phishing ou uso indevido de marca,
              avise a MYNEWSTORE. A análise é feita pela equipe da plataforma.
            </p>
            <div className="mt-4 grid gap-2">
              <a
                href={mailto}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 text-[13px] font-semibold text-white"
              >
                Enviar denúncia por e-mail
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-zinc-300 px-4 text-[13px] font-semibold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

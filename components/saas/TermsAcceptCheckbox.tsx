"use client";

import Link from "next/link";

type TermsAcceptCheckboxProps = {
  checked: boolean;
  onChange: (next: boolean) => void;
  id?: string;
  className?: string;
};

/**
 * Mandatory Terms + Privacy acceptance before store/partner checkout.
 */
export function TermsAcceptCheckbox({
  checked,
  onChange,
  id = "aceitou-termos-myn",
  className = "",
}: TermsAcceptCheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={`flex cursor-pointer items-start gap-2.5 text-left text-[12px] leading-relaxed text-zinc-700 ${className}`}
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 shrink-0 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-900/30"
      />
      <span>
        Li e concordo com os{" "}
        <Link
          href="/termos"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-zinc-950 underline underline-offset-2"
          onClick={(e) => e.stopPropagation()}
        >
          Termos de Uso
        </Link>{" "}
        e a{" "}
        <Link
          href="/privacidade"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-zinc-950 underline underline-offset-2"
          onClick={(e) => e.stopPropagation()}
        >
          Política de Privacidade
        </Link>{" "}
        da M Y N (CNPJ 58.581.666/0001-60).
      </span>
    </label>
  );
}

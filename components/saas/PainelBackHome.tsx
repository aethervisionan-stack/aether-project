import Link from "next/link";

/** Permanent painel chrome: always navigate back to the Vitrine landing. */
export function PainelBackHome({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-300/90 transition hover:text-emerald-200 ${className}`}
    >
      <span aria-hidden>←</span>
      Voltar para o Início
    </Link>
  );
}

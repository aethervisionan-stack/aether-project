import { VitrineLogo } from "@/components/VitrineLogo";
import { SITE_NAME } from "@/lib/site";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="relative flex min-h-[70vh] items-center justify-center bg-[#FAFAFA] px-5 text-zinc-900">
      <div className="max-w-md text-center">
        <VitrineLogo size="sm" href="/" className="text-zinc-500" />
        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-400">
          404
        </p>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          Página não encontrada
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-500">
          Esta rota não existe em {SITE_NAME}. Volte para a página inicial.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex rounded-full bg-[#18181B] px-6 py-3 text-sm font-medium text-white transition hover:bg-black"
        >
          Voltar para MyNewStore
        </Link>
      </div>
    </main>
  );
}

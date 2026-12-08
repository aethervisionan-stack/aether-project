"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";

/** Shared Apple premium design tokens (MyStore) */
export const vt = {
  page: "vitrine-shell relative isolate min-h-screen overflow-x-hidden bg-[#F5F5F7] text-[#1D1D1F] font-sans antialiased",
  /** Soft luminous atmosphere behind content (home parity) */
  atmosphere:
    "pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_55%_at_12%_8%,rgba(0,113,227,0.05),transparent_58%),radial-gradient(ellipse_55%_45%_at_88%_6%,rgba(16,185,129,0.04),transparent_55%),linear-gradient(180deg,#FFFFFF_0%,#F5F5F7_55%,#F5F5F7_100%)]",
  /** Clean flat workspace (parceiros) */
  atmosphereClean: "pointer-events-none absolute inset-0 -z-10 bg-[#F5F5F7]",
  /** Horizontal rhythm shared by header + main + footer */
  container: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0",
  main: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0 space-y-8 py-8 pb-36 sm:pb-40",
  footer: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0",
  card:
    "rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(0,0,0,0.08)] sm:p-8",
  cardFlush:
    "rounded-3xl border border-black/5 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(0,0,0,0.08)]",
  cardSub:
    "rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_rgba(0,0,0,0.08)] sm:p-8",
  hero: "rounded-3xl bg-[#1D1D1F] p-6 text-white shadow-[0_8px_30px_rgb(0,0,0,0.04)] sm:p-8",
  tableWrap: "overflow-x-auto rounded-3xl border border-black/5",
  tabsScroll:
    "relative overflow-x-hidden -mx-1 px-1 md:mx-0 md:px-0",
  skeleton: "animate-pulse rounded-2xl bg-[#F5F5F7]",
  title: "text-2xl font-semibold tracking-tight text-[#1D1D1F] sm:text-3xl",
  subtitle: "text-sm leading-relaxed text-[#6E6E73] sm:text-base",
  sectionTitle: "text-lg font-semibold tracking-tight text-[#1D1D1F]",
  label: "text-[13px] font-medium leading-relaxed text-[#6E6E73]",
  input:
    "h-12 w-full rounded-xl border border-black/5 bg-[#F5F5F7] px-4 text-[15px] text-[#1D1D1F] outline-none transition-all duration-200 placeholder:text-[#6E6E73]/80 focus:border-[#0071E3] focus:bg-white focus:ring-2 focus:ring-[#0071E3]/20",
  btn:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  btnDark:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#1D1D1F] px-6 text-[15px] font-semibold text-white transition-all duration-200 hover:bg-black active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  btnBlue:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[#0071E3] px-6 text-[15px] font-semibold text-white transition-all duration-200 hover:bg-[#0077ED] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  btnGhost:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-black/10 bg-white px-6 text-[15px] font-semibold text-[#1D1D1F] transition-all duration-200 hover:bg-[#F5F5F7] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  btnLight:
    "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#1D1D1F] transition-all duration-200 hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40",
  selectCard:
    "apple-select-card relative w-full rounded-2xl border border-black/5 bg-white px-5 py-5 text-left transition-all duration-200 hover:border-black/10",
  selectCardActive:
    "apple-select-card is-selected relative w-full rounded-2xl border-[#0071E3] bg-white px-5 py-5 text-left shadow-[0_0_0_1px_#0071E3] transition-all duration-200",
} as const;

export type VitrineNavId = "criar" | "painel" | "afiliados";

/** Primary chrome links — must stay visible after Apple redesign. */
const NAV: { id: VitrineNavId; href: string; label: string }[] = [
  { id: "criar", href: "/", label: "MyStore" },
  { id: "painel", href: "/painel", label: "Área do Cliente" },
  { id: "afiliados", href: "/parceiros", label: "Área do Parceiro" },
];

function resolveActive(pathname: string | null): VitrineNavId {
  if (!pathname) return "criar";
  if (pathname.startsWith("/parceiros") || pathname.startsWith("/afiliados"))
    return "afiliados";
  if (pathname.startsWith("/painel")) return "painel";
  return "criar";
}

const CONTEXT: Record<VitrineNavId, string> = {
  criar: "Criar site ou loja",
  painel: "Painel do cliente",
  afiliados: "Programa de parceiros",
};

type HeaderProps = {
  /** Override auto-detected active pill */
  active?: VitrineNavId;
  /** Extra controls on the right (e.g. logout) */
  trailing?: ReactNode;
  sticky?: boolean;
};

export function VitrineShellHeader({
  active,
  trailing,
  sticky = true,
}: HeaderProps) {
  const pathname = usePathname();
  const current = active ?? resolveActive(pathname);

  return (
    <header
      className={`${
        sticky ? "sticky top-0 z-40" : ""
      } apple-nav border-b border-black/5 bg-white/80 backdrop-blur-xl`}
    >
      <div
        className={`${vt.container} flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2 sm:min-h-16 sm:flex-nowrap sm:py-0`}
      >
        <div className="flex min-w-0 max-w-full items-center gap-3">
          <VitrineLogo size="md" href="/" />
          <span
            className="hidden truncate text-[13px] text-[#6E6E73] lg:inline"
            aria-hidden
          >
            ·
          </span>
          <span className="hidden truncate text-[13px] text-[#6E6E73] lg:inline">
            {CONTEXT[current]}
          </span>
        </div>

        <div className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <nav
            aria-label="Navegação MyStore"
            className="flex max-w-full flex-wrap items-center gap-1 rounded-full border border-black/5 bg-[#F5F5F7]/90 p-1"
          >
            {NAV.map((item) => {
              const isActive = item.id === current;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[12px] font-semibold transition-all duration-200 sm:px-3 sm:text-[13px] ${
                    isActive
                      ? "bg-[#1D1D1F] text-white shadow-sm"
                      : "text-[#6E6E73] hover:text-[#1D1D1F]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {trailing}
        </div>
      </div>
    </header>
  );
}

type ShellProps = {
  children: ReactNode;
  fontClassName?: string;
  active?: VitrineNavId;
  trailing?: ReactNode;
  /** When false, only wraps background (header rendered by caller) */
  withHeader?: boolean;
  /** Flat #FAFAFA workspace (parceiros) instead of luminous atmosphere */
  cleanWorkspace?: boolean;
};

export function VitrineShellFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-black/5 bg-white/80 backdrop-blur-xl">
      <div className={`${vt.footer} flex flex-col gap-5 py-10`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <VitrineLogo size="sm" href="/" />
            <p className="text-[12px] leading-relaxed text-[#6E6E73]">
              © {year} M Y S T O R E
            </p>
            <p className="text-[12px] leading-relaxed text-[#6E6E73]">
              Razão social: GUILHERME CAMILO DA SILVA
            </p>
            <p className="text-[12px] leading-relaxed text-[#6E6E73]">
              CNPJ 58.581.666/0001-60
            </p>
            <p className="text-[12px] leading-relaxed text-[#6E6E73]">
              Bauru, SP — Brasil
            </p>
          </div>
          <nav
            aria-label="Documentos legais"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <Link
              href="/termos"
              className="text-[13px] font-medium text-[#6E6E73] transition hover:text-[#1D1D1F]"
            >
              Termos
            </Link>
            <Link
              href="/privacidade"
              className="text-[13px] font-medium text-[#6E6E73] transition hover:text-[#1D1D1F]"
            >
              Privacidade
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}

/** Full-page light shell used by /, /painel, /parceiros */
export function VitrinePageShell({
  children,
  fontClassName = "",
  active,
  trailing,
  withHeader = true,
  cleanWorkspace = false,
}: ShellProps) {
  return (
    <div lang="pt-BR" className={`${fontClassName} ${vt.page} flex flex-col`}>
      <div
        className={cleanWorkspace ? vt.atmosphereClean : vt.atmosphere}
        aria-hidden
      />
      {withHeader ? (
        <VitrineShellHeader active={active} trailing={trailing} />
      ) : null}
      <div className="flex-1">{children}</div>
      <VitrineShellFooter />
    </div>
  );
}

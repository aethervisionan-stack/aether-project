"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";

/** Shared Apple / Stripe / Linear design tokens (Executivo Enterprise) */
export const vt = {
  page: "vitrine-shell relative isolate min-h-screen overflow-x-hidden bg-[#FAFAFA] text-zinc-900 antialiased",
  /** Soft luminous atmosphere behind content (home parity) */
  atmosphere:
    "pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_55%_at_12%_8%,rgba(16,185,129,0.06),transparent_58%),radial-gradient(ellipse_55%_45%_at_88%_6%,rgba(245,158,11,0.04),transparent_55%),linear-gradient(180deg,#FAFAFA_0%,#FAFAFA_55%,#F5F5F7_100%)]",
  /** Clean flat workspace (parceiros) */
  atmosphereClean: "pointer-events-none absolute inset-0 -z-10 bg-[#FAFAFA]",
  /** Horizontal rhythm shared by header + main + footer */
  container: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0",
  main: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0 space-y-8 py-10 pb-36 sm:py-14 sm:pb-40",
  footer: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0",
  card:
    "rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-[0_2px_24px_rgba(24,24,27,0.04)] backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/80 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.18)] sm:p-8",
  cardFlush:
    "rounded-2xl border border-zinc-200/70 bg-white/80 shadow-[0_2px_24px_rgba(24,24,27,0.04)] backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/80 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.18)]",
  cardSub:
    "rounded-2xl border border-zinc-200/70 bg-white/80 p-6 shadow-[0_2px_24px_rgba(24,24,27,0.04)] backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/80 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.18)] sm:p-8",
  cardZinc:
    "rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-6 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset] backdrop-blur-md transition duration-200 hover:border-zinc-300/90 hover:bg-white/90 sm:p-8",
  glassBadge:
    "inline-flex items-center gap-1.5 rounded-full border border-white/60 bg-white/55 px-3 py-1 text-[11px] font-medium tracking-tight text-zinc-600 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] backdrop-blur-md ring-1 ring-zinc-900/5",
  hero: "rounded-2xl bg-zinc-950 p-6 text-white sm:p-8",
  tableWrap:
    "overflow-x-auto rounded-2xl border border-zinc-200/70 bg-white/80 shadow-[0_2px_24px_rgba(24,24,27,0.04)] backdrop-blur-xl",
  tabsScroll:
    "relative overflow-x-hidden -mx-1 px-1 md:mx-0 md:px-0",
  skeleton: "animate-pulse rounded-2xl bg-zinc-100",
  title: "text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl",
  subtitle: "text-sm leading-relaxed text-zinc-500 sm:text-base",
  sectionTitle: "text-lg font-semibold tracking-tight text-zinc-900",
  label: "text-[13px] font-medium leading-relaxed text-zinc-500",
  input:
    "h-11 w-full rounded-xl border border-zinc-200 bg-white/90 px-4 text-[15px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5",
  btn:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
  btnDark:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 text-[15px] font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40",
  btnGhost:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-200/90 bg-white/80 px-5 text-[15px] font-medium text-zinc-900 backdrop-blur-sm transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40",
  btnLight:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium text-zinc-950 transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40",
  /** Illuminated black glass — primary CTAs on cinematic surfaces */
  btnBlackGlass:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-black/55 px-5 text-[15px] font-medium text-white shadow-[0_0_0_1px_rgba(16,185,129,0.28),0_0_28px_-4px_rgba(16,185,129,0.5),0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-xl transition hover:border-emerald-400/35 hover:bg-black/70 hover:shadow-[0_0_0_1px_rgba(16,185,129,0.45),0_0_36px_-2px_rgba(16,185,129,0.7)] disabled:cursor-not-allowed disabled:opacity-40",
  /** Black glass + emerald glow pulse (hero primary) */
  btnBlackGlassPulse:
    "myn-black-glass-pulse inline-flex h-11 items-center justify-center gap-2 rounded-full border border-emerald-400/30 bg-black/60 px-5 text-[15px] font-semibold tracking-tight text-white backdrop-blur-xl transition hover:border-emerald-300/50 hover:bg-black/75 disabled:cursor-not-allowed disabled:opacity-40",
  /** Secondary black glass on dark hero */
  btnBlackGlassGhost:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 text-[15px] font-medium text-white backdrop-blur-xl transition hover:border-white/35 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40",
  glassBadgeDark:
    "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 py-1 text-[11px] font-medium tracking-tight text-white/85 shadow-[0_1px_0_rgba(255,255,255,0.08)_inset] backdrop-blur-md ring-1 ring-white/10",
} as const;

export type VitrineNavId = "criar" | "painel" | "afiliados";

/** UI chrome must stay relative — never absolute *.vercel.app (DEPLOYMENT_NOT_FOUND). */
const NAV: { id: VitrineNavId; href: string; label: string }[] = [
  { id: "criar", href: "/", label: "MYN" },
  { id: "painel", href: "/painel", label: "Área do Cliente" },
  { id: "afiliados", href: "/parceiros", label: "Área do Parceiro" },
];

function resolveActive(pathname: string | null): VitrineNavId {
  if (!pathname) return "criar";
  if (pathname.startsWith("/parceiros") || pathname.startsWith("/afiliados"))
    return "afiliados";
  if (pathname.startsWith("/painel")) return "painel";
  if (pathname.startsWith("/criar-loja")) return "criar";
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
  /** Cinematic landing: sticky black glass chrome */
  tone?: "light" | "blackGlass";
};

export function VitrineShellHeader({
  active,
  trailing,
  sticky = true,
  tone = "light",
}: HeaderProps) {
  const pathname = usePathname();
  const current = active ?? resolveActive(pathname);
  const dark = tone === "blackGlass";

  return (
    <header
      className={`${
        sticky ? "sticky top-0 z-40" : ""
      } ${
        dark
          ? "border-b border-white/10 bg-black/55 shadow-[0_1px_0_rgba(255,255,255,0.06)_inset] backdrop-blur-2xl"
          : "border-b border-zinc-200/60 bg-white/70 shadow-[0_1px_0_rgba(255,255,255,0.65)_inset] backdrop-blur-2xl"
      }`}
    >
      <div
        className={`${vt.container} flex h-16 items-center justify-between gap-3`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <VitrineLogo size="md" href="/" inverted={dark} />
          <span
            className={`hidden truncate text-[13px] sm:inline ${
              dark ? "text-white/45" : "text-zinc-500"
            }`}
            aria-hidden
          >
            ·
          </span>
          <span
            className={`hidden truncate text-[13px] tracking-tight sm:inline ${
              dark ? "text-white/55" : "text-zinc-500"
            }`}
          >
            {CONTEXT[current]}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <nav
            aria-label="Navegação MYN"
            className={
              dark
                ? "flex items-center gap-1 rounded-full border border-white/15 bg-black/40 p-1 shadow-[0_1px_0_rgba(255,255,255,0.08)_inset] backdrop-blur-md ring-1 ring-white/10"
                : "flex items-center gap-1 rounded-full border border-white/70 bg-white/50 p-1 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] backdrop-blur-md ring-1 ring-zinc-900/5"
            }
          >
            {NAV.map((item) => {
              const isActive = item.id === current;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`rounded-full px-2.5 py-1.5 text-[12px] font-semibold tracking-tight transition sm:px-3 sm:text-[13px] ${
                    dark
                      ? isActive
                        ? "bg-white/15 text-white shadow-sm ring-1 ring-white/20"
                        : "text-white/65 hover:text-white"
                      : isActive
                        ? "bg-zinc-950 text-white shadow-sm"
                        : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          {current !== "criar" ? (
            <Link
              href="/#criar"
              className={
                dark
                  ? "myn-black-glass-pulse hidden h-9 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-black/60 px-3.5 text-[13px] font-medium tracking-tight text-white backdrop-blur-xl transition hover:bg-black/75 sm:inline-flex"
                  : "hidden h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 text-[13px] font-medium tracking-tight text-white transition hover:bg-black sm:inline-flex"
              }
            >
              Criar loja
              <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
            </Link>
          ) : (
            <Link
              href="/#criar"
              className={
                dark
                  ? "myn-black-glass-pulse hidden h-9 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-black/60 px-3.5 text-[13px] font-medium tracking-tight text-white backdrop-blur-xl transition hover:bg-black/75 lg:inline-flex"
                  : "hidden h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 text-[13px] font-medium tracking-tight text-white transition hover:bg-black lg:inline-flex"
              }
            >
              Começar
              <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
            </Link>
          )}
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
  /** Sticky black glass header (home cinematic hero) */
  headerTone?: "light" | "blackGlass";
};

export function VitrineShellFooter() {
  return (
    <footer className="mt-auto border-t border-zinc-200/70 bg-white/70 backdrop-blur-xl">
      <div className={`${vt.footer} flex flex-col gap-5 py-10`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <VitrineLogo size="sm" href="/" />
            <p className="text-[12px] leading-relaxed text-zinc-500">
              © 2026 M Y N · CNPJ 58.581.666/0001-60 · Bauru, SP — Brasil
            </p>
            <p className="text-[12px] leading-relaxed text-zinc-500">
              Contato:{" "}
              <a
                href="mailto:mystore.an@gmail.com"
                className="font-medium text-zinc-600 transition hover:text-zinc-900"
              >
                mystore.an@gmail.com
              </a>
              {" · "}
              <a
                href="https://wa.me/5514991997866"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-zinc-600 transition hover:text-zinc-900"
              >
                WhatsApp (14) 99199-7866
              </a>
            </p>
          </div>
          <nav
            aria-label="Documentos legais"
            className="flex flex-wrap items-center gap-x-5 gap-y-2"
          >
            <Link
              href="/termos"
              className="text-[13px] font-medium text-zinc-600 transition hover:text-zinc-900"
            >
              Termos
            </Link>
            <Link
              href="/privacidade"
              className="text-[13px] font-medium text-zinc-600 transition hover:text-zinc-900"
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
  headerTone = "light",
}: ShellProps) {
  return (
    <div lang="pt-BR" className={`${fontClassName} ${vt.page} flex flex-col`}>
      <div
        className={cleanWorkspace ? vt.atmosphereClean : vt.atmosphere}
        aria-hidden
      />
      {withHeader ? (
        <VitrineShellHeader
          active={active}
          trailing={trailing}
          tone={headerTone}
        />
      ) : null}
      <div className="flex-1">{children}</div>
      <VitrineShellFooter />
    </div>
  );
}

"use client";

import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { VitrineLogo } from "@/components/VitrineLogo";

/** Shared M Y N design tokens — one system across the entire SaaS shell */
export const vt = {
  page: "vitrine-shell relative isolate min-h-screen overflow-x-hidden bg-[#FAFAFA] text-zinc-900 antialiased",
  atmosphere:
    "pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,#FAFAFA_0%,#FFFFFF_40%,#FAFAFA_100%)]",
  atmosphereClean: "pointer-events-none absolute inset-0 -z-10 bg-[#FAFAFA]",
  container: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0",
  main: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0 space-y-8 py-10 pb-36 sm:py-14 sm:pb-40",
  footer: "max-w-6xl mx-auto px-5 sm:px-8 lg:px-12 w-full min-w-0",
  section: "border-b border-zinc-200/80",
  sectionPad: "py-20 md:py-28",
  sectionHeading:
    "text-3xl font-semibold tracking-tight text-zinc-900 md:text-5xl",
  sectionLead:
    "mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-zinc-500 md:text-base",
  card:
    "rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_24px_rgba(24,24,27,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/90 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.16)] sm:p-8",
  cardFlush:
    "rounded-3xl border border-zinc-200/80 bg-white shadow-[0_2px_24px_rgba(24,24,27,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/90 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.16)]",
  cardSub:
    "rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-[0_2px_24px_rgba(24,24,27,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-zinc-300/90 hover:shadow-[0_16px_40px_-16px_rgba(24,24,27,0.16)] sm:p-8",
  cardZinc:
    "rounded-3xl border border-zinc-200/80 bg-[#FAFAFA] p-6 shadow-[0_1px_0_rgba(255,255,255,0.7)_inset] transition duration-200 hover:border-zinc-300/90 hover:bg-white sm:p-8",
  glassBadge:
    "inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3 py-1 text-[11px] font-medium tracking-tight text-zinc-600 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset]",
  hero: "rounded-3xl bg-zinc-950 p-6 text-white sm:p-8",
  tableWrap:
    "overflow-x-auto rounded-3xl border border-zinc-200/80 bg-white shadow-[0_2px_24px_rgba(24,24,27,0.04)]",
  tabsScroll: "relative overflow-x-hidden -mx-1 px-1 md:mx-0 md:px-0",
  skeleton: "animate-pulse rounded-3xl bg-zinc-100",
  title: "text-3xl font-semibold tracking-tight text-zinc-900 md:text-5xl",
  subtitle: "text-sm leading-relaxed text-zinc-500 sm:text-base",
  sectionTitle: "text-lg font-semibold tracking-tight text-zinc-900",
  label: "text-[13px] font-semibold leading-relaxed text-zinc-700",
  input:
    "h-11 w-full rounded-xl border border-zinc-200 bg-white/90 px-4 text-[15px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/5",
  btn:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40",
  btnDark:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 text-[15px] font-medium text-white shadow-xl backdrop-blur-xl transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40",
  btnGhost:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-200/80 bg-white px-5 text-[15px] font-medium text-zinc-900 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40",
  btnLight:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-[15px] font-medium text-zinc-950 transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40",
  /** Static dark glass — primary CTAs (no pulse) */
  btnBlackGlass:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 text-[15px] font-medium text-white shadow-xl backdrop-blur-xl transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40",
  /** Alias — same static glass (pulse removed) */
  btnBlackGlassPulse:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 text-[15px] font-semibold tracking-tight text-white shadow-xl backdrop-blur-xl transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-40",
  /** Secondary on dark surfaces */
  btnBlackGlassGhost:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 bg-transparent px-5 text-[15px] font-medium text-white/90 backdrop-blur-xl transition hover:border-white/30 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-40",
  glassBadgeDark:
    "inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-medium tracking-tight text-white/85 shadow-[0_1px_0_rgba(255,255,255,0.08)_inset] backdrop-blur-md",
  /** Full-page dark glass landing tokens */
  darkPage:
    "vitrine-shell vitrine-shell-dark relative isolate min-h-screen overflow-x-hidden bg-zinc-950 text-zinc-100 antialiased",
  darkAtmosphere:
    "pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_70%_50%_at_15%_0%,rgba(255,255,255,0.06),transparent_55%),radial-gradient(ellipse_50%_40%_at_90%_10%,rgba(16,185,129,0.08),transparent_50%),linear-gradient(180deg,#09090b_0%,#0c0c0f_50%,#09090b_100%)]",
  darkSection: "border-b border-white/10",
  darkCard:
    "rounded-3xl border border-white/12 bg-white/[0.06] p-6 shadow-[0_1px_0_rgba(255,255,255,0.06)_inset] backdrop-blur-xl sm:p-8",
  darkCardFlush:
    "rounded-3xl border border-white/12 bg-white/[0.06] shadow-[0_1px_0_rgba(255,255,255,0.06)_inset] backdrop-blur-xl",
  darkHeading:
    "text-3xl font-semibold tracking-tight text-white md:text-5xl",
  darkLead:
    "mx-auto mt-4 max-w-2xl text-[15px] leading-relaxed text-white/55 md:text-base",
  darkTableWrap:
    "overflow-x-auto rounded-3xl border border-white/12 bg-white/[0.04] backdrop-blur-xl",
} as const;

export type VitrineNavId = "criar" | "painel" | "afiliados";

const AREA_NAV: { id: VitrineNavId; href: string; label: string }[] = [
  { id: "criar", href: "/", label: "MYN" },
  { id: "painel", href: "/painel", label: "Área do Cliente" },
  { id: "afiliados", href: "/parceiros", label: "Área do Parceiro" },
];

const LANDING_ANCHORS = [
  { href: "/#recursos", label: "Recursos" },
  { href: "/#demos", label: "Modelos ao vivo" },
  { href: "/#faq", label: "Dúvidas" },
] as const;

function resolveActive(pathname: string | null): VitrineNavId {
  if (!pathname) return "criar";
  if (pathname.startsWith("/parceiros") || pathname.startsWith("/afiliados"))
    return "afiliados";
  if (pathname.startsWith("/painel")) return "painel";
  if (pathname.startsWith("/criar-loja") || pathname.startsWith("/criar"))
    return "criar";
  return "criar";
}

const CONTEXT: Record<VitrineNavId, string> = {
  criar: "Criar site ou loja",
  painel: "Painel do cliente",
  afiliados: "Programa de parceiros",
};

type HeaderProps = {
  active?: VitrineNavId;
  trailing?: ReactNode;
  sticky?: boolean;
  tone?: "light" | "blackGlass";
  /** Home conversion header: anchors + áreas + CTA */
  variant?: "default" | "landing";
};

export function VitrineShellHeader({
  active,
  trailing,
  sticky = true,
  tone = "light",
  variant = "default",
}: HeaderProps) {
  const pathname = usePathname();
  const current = active ?? resolveActive(pathname);
  const dark = tone === "blackGlass";
  const landing = variant === "landing";
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (landing) {
    return (
      <header
        className={`${
          sticky ? "sticky top-0 z-40" : ""
        } border-b border-white/10 bg-black/55 shadow-[0_1px_0_rgba(255,255,255,0.06)_inset] backdrop-blur-2xl`}
      >
        <div
          className={`${vt.container} flex h-16 items-center justify-between gap-3`}
        >
          <div className="flex min-w-0 items-center gap-4 lg:gap-8">
            <VitrineLogo size="md" href="/" inverted />
            <nav
              aria-label="Seções da página"
              className="hidden items-center gap-1 md:flex"
            >
              {LANDING_ANCHORS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rounded-full px-3 py-1.5 text-[13px] font-medium tracking-tight text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href="/painel"
              className="hidden rounded-full px-2.5 py-1.5 text-[12px] font-semibold tracking-tight text-white/80 transition hover:bg-white/10 hover:text-white lg:inline-flex lg:px-3 lg:text-[13px]"
            >
              Área do Cliente
            </Link>
            <Link
              href="/parceiros"
              className="hidden rounded-full px-2.5 py-1.5 text-[12px] font-semibold tracking-tight text-white/80 transition hover:bg-white/10 hover:text-white lg:inline-flex lg:px-3 lg:text-[13px]"
            >
              Área do Parceiro
            </Link>
            <Link
              href="/criar"
              className={`${vt.btnBlackGlass} h-9 px-3.5 text-[13px]`}
            >
              Criar minha loja
              <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
            </Link>
            <button
              type="button"
              className="inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/15 lg:hidden"
              aria-expanded={mobileOpen}
              aria-controls="landing-mobile-nav"
              aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? (
                <X className="size-4" strokeWidth={1.75} aria-hidden />
              ) : (
                <Menu className="size-4" strokeWidth={1.75} aria-hidden />
              )}
            </button>
            {trailing}
          </div>
        </div>

        {mobileOpen ? (
          <div
            id="landing-mobile-nav"
            className="border-t border-white/10 bg-black/80 backdrop-blur-2xl lg:hidden"
          >
            <nav
              aria-label="Menu mobile"
              className={`${vt.container} flex flex-col gap-1 py-3`}
            >
              {LANDING_ANCHORS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-[14px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
              <div className="my-1 border-t border-white/10" />
              <Link
                href="/painel"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-[14px] font-semibold text-white transition hover:bg-white/10"
              >
                Área do Cliente
              </Link>
              <Link
                href="/parceiros"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-[14px] font-semibold text-white transition hover:bg-white/10"
              >
                Área do Parceiro
              </Link>
              <Link
                href="/criar"
                onClick={() => setMobileOpen(false)}
                className={`${vt.btnBlackGlass} mt-1 h-11 w-full text-[14px]`}
              >
                Criar minha loja
                <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
              </Link>
            </nav>
          </div>
        ) : null}
      </header>
    );
  }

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

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <nav
            aria-label="Navegação MYN"
            className={
              dark
                ? "flex max-w-full flex-wrap items-center gap-1 rounded-full border border-white/15 bg-black/40 p-1 shadow-[0_1px_0_rgba(255,255,255,0.08)_inset] backdrop-blur-md ring-1 ring-white/10"
                : "flex max-w-full flex-wrap items-center gap-1 rounded-full border border-white/70 bg-white/50 p-1 shadow-[0_1px_0_rgba(255,255,255,0.8)_inset] backdrop-blur-md ring-1 ring-zinc-900/5"
            }
          >
            {AREA_NAV.map((item) => {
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
          <Link
            href="/criar"
            className={
              dark
                ? `${vt.btnBlackGlass} hidden h-9 px-3.5 text-[13px] sm:inline-flex`
                : "hidden h-9 items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 text-[13px] font-medium tracking-tight text-white transition hover:bg-black sm:inline-flex"
            }
          >
            Criar minha loja
            <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
          </Link>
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
  withHeader?: boolean;
  cleanWorkspace?: boolean;
  headerTone?: "light" | "blackGlass";
  headerVariant?: "default" | "landing";
  footerTone?: "light" | "dark";
  /** Dark vivid glass canvas (home) */
  pageTone?: "light" | "dark";
};

export function VitrineShellFooter({
  tone = "light",
}: {
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";

  return (
    <footer
      className={
        dark
          ? "mt-auto border-t border-white/10 bg-zinc-950"
          : "mt-auto border-t border-zinc-200/70 bg-white/70 backdrop-blur-xl"
      }
    >
      <div className={`${vt.footer} flex flex-col gap-5 py-12`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <VitrineLogo size="sm" href="/" inverted={dark} />
            <p
              className={`text-[12px] leading-relaxed ${
                dark ? "text-white/55" : "text-zinc-500"
              }`}
            >
              © 2026 M Y N · CNPJ 58.581.666/0001-60 · Bauru, SP — Brasil
            </p>
            <p
              className={`text-[12px] leading-relaxed ${
                dark ? "text-white/55" : "text-zinc-500"
              }`}
            >
              Contato:{" "}
              <a
                href="mailto:mystore.an@gmail.com"
                className={`font-medium transition ${
                  dark
                    ? "text-white/75 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                mystore.an@gmail.com
              </a>
              {" · "}
              <a
                href="https://wa.me/5514991997866"
                target="_blank"
                rel="noopener noreferrer"
                className={`font-medium transition ${
                  dark
                    ? "text-white/75 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                WhatsApp (14) 99199-7866
              </a>
            </p>
          </div>
          <nav
            aria-label="Acesso rápido e documentos"
            className="flex flex-col gap-3 sm:items-end"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:justify-end">
              <Link
                href="/painel"
                className={`text-[13px] font-semibold transition ${
                  dark
                    ? "text-white/85 hover:text-white"
                    : "text-zinc-700 hover:text-zinc-900"
                }`}
              >
                Área do Cliente
              </Link>
              <Link
                href="/parceiros"
                className={`text-[13px] font-semibold transition ${
                  dark
                    ? "text-white/85 hover:text-white"
                    : "text-zinc-700 hover:text-zinc-900"
                }`}
              >
                Área do Parceiro
              </Link>
              <Link
                href="/criar"
                className={`text-[13px] font-semibold transition ${
                  dark
                    ? "text-white/85 hover:text-white"
                    : "text-zinc-700 hover:text-zinc-900"
                }`}
              >
                Criar minha loja
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:justify-end">
              <Link
                href="/termos"
                className={`text-[13px] font-medium transition ${
                  dark
                    ? "text-white/70 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Termos de Uso
              </Link>
              <Link
                href="/privacidade"
                className={`text-[13px] font-medium transition ${
                  dark
                    ? "text-white/70 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Política de Privacidade
              </Link>
            </div>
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
  headerVariant = "default",
  footerTone = "light",
  pageTone = "light",
}: ShellProps) {
  const dark = pageTone === "dark";
  return (
    <div
      lang="pt-BR"
      className={`${fontClassName} ${dark ? vt.darkPage : vt.page} flex flex-col`}
    >
      <div
        className={
          dark
            ? vt.darkAtmosphere
            : cleanWorkspace
              ? vt.atmosphereClean
              : vt.atmosphere
        }
        aria-hidden
      />
      {withHeader ? (
        <VitrineShellHeader
          active={active}
          trailing={trailing}
          tone={headerTone}
          variant={headerVariant}
        />
      ) : null}
      <div className="flex-1">{children}</div>
      <VitrineShellFooter tone={footerTone} />
    </div>
  );
}

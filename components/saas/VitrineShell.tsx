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
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 text-[15px] font-semibold text-white opacity-100 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40",
  btnGhost:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-5 text-[15px] font-semibold text-zinc-950 opacity-100 transition hover:border-zinc-900 disabled:cursor-not-allowed disabled:opacity-40",
  btnLight:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-5 text-[15px] font-semibold text-zinc-950 opacity-100 transition hover:border-zinc-900 disabled:cursor-not-allowed disabled:opacity-40",
  /** Solid primary CTAs — high contrast */
  btnBlackGlass:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 text-[15px] font-semibold text-white opacity-100 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40",
  /** Alias — same solid primary */
  btnBlackGlassPulse:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 text-[15px] font-semibold tracking-tight text-white opacity-100 transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40",
  /** Secondary solid light */
  btnBlackGlassGhost:
    "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-zinc-300 bg-white px-5 text-[15px] font-semibold text-zinc-950 opacity-100 transition hover:border-zinc-900 disabled:cursor-not-allowed disabled:opacity-40",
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
  { id: "painel", href: "/painel", label: "Minha Loja" },
  { id: "afiliados", href: "/parceiros", label: "Área do Parceiro" },
];

const LANDING_ANCHORS = [
  { href: "/#recursos", label: "Recursos" },
  { href: "/#demos", label: "Modelos ao vivo" },
  { href: "/#faq", label: "Dúvidas" },
] as const;

const LANDING_PORTALS = [
  { href: "/painel", label: "Minha Loja", mobileLabel: "Minha Loja (Lojista)" },
  {
    href: "/parceiros",
    label: "Área do Parceiro",
    mobileLabel: "Área do Parceiro (Afiliado)",
  },
  {
    href: "/entregador",
    label: "Área do Entregador",
    mobileLabel: "Área do Entregador (Motoboy)",
  },
] as const;

const CONTATO_EMAIL = "mynewstore.an@gmail.com";

const OFFICIAL_SOCIALS = [
  {
    id: "instagram",
    href: "https://www.instagram.com/mynewstore.an/",
    label: "Instagram oficial M Y N",
  },
  {
    id: "facebook",
    href: "https://www.facebook.com/profile.php?id=61597078303990",
    label: "Facebook oficial M Y N",
  },
  {
    id: "tiktok",
    href: "https://www.tiktok.com/@mynewstore.an?lang=pt-BR",
    label: "TikTok oficial M Y N",
  },
] as const;

function SocialGlyph({ id }: { id: (typeof OFFICIAL_SOCIALS)[number]["id"] }) {
  if (id === "instagram") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden fill="currentColor">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
      </svg>
    );
  }
  if (id === "facebook") {
    return (
      <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden fill="currentColor">
        <path d="M24 12.073C24 5.446 18.627 0 12 0S0 5.446 0 12.073c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden fill="currentColor">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

function OfficialSocialLinks({
  tone = "dark",
  className = "",
}: {
  tone?: "dark" | "light";
  className?: string;
}) {
  const buttonClass =
    tone === "dark"
      ? "inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-all hover:bg-white/15 hover:text-white"
      : "inline-flex h-11 w-11 items-center justify-center rounded-full border border-zinc-300 bg-zinc-950/5 text-zinc-700 transition-all hover:bg-zinc-950/10 hover:text-zinc-950";
  return (
    <div className={className}>
      <div className="flex items-center gap-1.5">
      {OFFICIAL_SOCIALS.map((item) => (
        <a
          key={item.id}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={item.label}
          className={buttonClass}
        >
          <SocialGlyph id={item.id} />
        </a>
      ))}
      </div>
    </div>
  );
}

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
        <div className="mx-auto flex h-16 w-full min-w-0 max-w-6xl items-center justify-between gap-3 overflow-x-hidden px-4 sm:px-6 lg:px-8">
          <VitrineLogo size="md" href="/" inverted />
          <nav
            aria-label="Seções da página"
            className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex"
          >
            {LANDING_ANCHORS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium tracking-tight text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
            <nav
              aria-label="Acessos dos portais"
              className="hidden items-center gap-0.5 whitespace-nowrap lg:flex"
            >
              {LANDING_PORTALS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex h-10 items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold tracking-tight text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/criar"
                className="ml-1 inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3.5 text-[13px] font-semibold text-emerald-800 shadow-[0_0_0_1px_rgba(16,185,129,0.35)] transition hover:bg-emerald-50"
              >
                Criar minha loja
                <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
              </Link>
            </nav>
            <button
              type="button"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/15 lg:hidden"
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
              className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-1 overflow-x-hidden px-4 py-3 sm:px-6"
            >
              {LANDING_ANCHORS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-11 items-center rounded-xl px-3 py-2.5 text-[14px] font-medium text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 rounded-2xl border border-white/10 bg-white/[0.04] p-2">
                <p className="px-3 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                  Acessar Portais
                </p>
                <div className="flex flex-col gap-1.5">
                  {LANDING_PORTALS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-11 items-center rounded-xl px-3 py-2.5 text-[14px] font-semibold text-white transition hover:bg-white/10"
                    >
                      {item.mobileLabel}
                    </Link>
                  ))}
                  <Link
                    href="/criar"
                    onClick={() => setMobileOpen(false)}
                    className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-[14px] font-semibold text-emerald-800 transition hover:bg-emerald-50"
                  >
                    Criar minha loja
                    <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden />
                  </Link>
                </div>
              </div>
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
        className={`${vt.container} flex flex-col gap-2 py-2 sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-0`}
      >
        <div className="flex min-w-0 items-center justify-between gap-3">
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
          <div className="sm:hidden">{trailing}</div>
        </div>

        <nav
          aria-label="Navegação MYN"
          className="grid grid-cols-3 gap-1 sm:hidden"
        >
          {AREA_NAV.map((item) => {
            const isActive = item.id === current;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center rounded-xl px-1 text-center text-[13px] font-semibold leading-tight ${
                  dark
                    ? isActive
                      ? "bg-white/15 text-white ring-1 ring-white/20"
                      : "border border-white/15 text-white/80"
                    : isActive
                      ? "bg-zinc-950 text-white"
                      : "border border-zinc-200 bg-white text-zinc-800"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden min-w-0 flex-1 flex-wrap items-center justify-end gap-2 sm:flex">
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
                  className={`inline-flex min-h-11 items-center rounded-full px-3 text-[13px] font-semibold tracking-tight transition ${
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
            href="/criar-loja"
            className={
              dark
                ? `${vt.btnBlackGlass} hidden h-11 px-3.5 text-[13px] sm:inline-flex`
                : "hidden h-11 items-center gap-1.5 rounded-full bg-zinc-950 px-3.5 text-[13px] font-medium tracking-tight text-white transition hover:bg-black sm:inline-flex"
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
      <div className={`${vt.footer} flex flex-col gap-8 py-16`}>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr] lg:items-start">
          <div className="space-y-3">
            <VitrineLogo size="sm" href="/" inverted={dark} />
            <p
              className={`text-[12px] leading-relaxed ${
                dark ? "text-white/55" : "text-zinc-500"
              }`}
            >
              © 2026 M Y N
            </p>
            <p
              className={`text-[13px] leading-relaxed ${
                dark ? "text-white/70" : "text-zinc-600"
              }`}
            >
              <a
                href={`mailto:${CONTATO_EMAIL}`}
                className={`font-medium transition ${
                  dark ? "hover:text-white" : "hover:text-zinc-950"
                }`}
              >
                {CONTATO_EMAIL}
              </a>
            </p>
            <p
              className={`text-[13px] leading-relaxed ${
                dark ? "text-white/70" : "text-zinc-600"
              }`}
            >
              <a
                href="https://wa.me/5514991997866"
                target="_blank"
                rel="noopener noreferrer"
                className={`font-medium transition ${
                  dark ? "hover:text-white" : "hover:text-zinc-950"
                }`}
              >
                WhatsApp (14) 99199-7866
              </a>
            </p>
            <OfficialSocialLinks tone={dark ? "dark" : "light"} />
          </div>
          <nav aria-label="Links rápidos" className="flex flex-col gap-2">
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                dark ? "text-white/40" : "text-zinc-400"
              }`}
            >
              Links rápidos
            </p>
            <div className="flex flex-col gap-2">
              <Link
                href="/painel"
                className={`text-[13px] font-semibold transition ${
                  dark
                    ? "text-white/85 hover:text-white"
                    : "text-zinc-700 hover:text-zinc-900"
                }`}
              >
                Minha Loja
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
                href="/criar-loja"
                className={`text-[13px] font-semibold transition ${
                  dark
                    ? "text-white/85 hover:text-white"
                    : "text-zinc-700 hover:text-zinc-900"
                }`}
              >
                Criar minha loja
              </Link>
              <Link
                href="/entregador"
                className={`text-[13px] font-semibold transition ${
                  dark
                    ? "text-white/85 hover:text-white"
                    : "text-zinc-700 hover:text-zinc-900"
                }`}
              >
                Portal do Entregador
              </Link>
            </div>
          </nav>
          <nav aria-label="Documentos legais" className="flex flex-col gap-2">
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.14em] ${
                dark ? "text-white/40" : "text-zinc-400"
              }`}
            >
              Legal
            </p>
            <div className="flex flex-col gap-2">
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
              <Link
                href="/exclusao-de-dados"
                className={`text-[13px] font-medium transition ${
                  dark
                    ? "text-white/70 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Exclusão de Dados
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

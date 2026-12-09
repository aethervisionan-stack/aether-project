import Link from "next/link";
import type { CSSProperties } from "react";

/** Official spaced brand mark — visual lockup only (SEO/prose stay "MyNewStore"). */
export const VITRINE_MARK = "M Y N E W S T O R E";
export const VITRINE_BRAND = "MyNewStore";
/** @deprecated use VITRINE_BRAND — kept for gradual rename */
export const MYSTORE_BRAND = VITRINE_BRAND;
export const MYSTORE_MARK = VITRINE_MARK;

const SIZE: Record<"sm" | "md" | "lg", string> = {
  sm: "text-[11px] sm:text-[12px]",
  md: "text-[15px] sm:text-[17px]",
  lg: "text-[20px] sm:text-[24px]",
};

type VitrineLogoProps = {
  className?: string;
  /** Visual size of the lockup */
  size?: "sm" | "md" | "lg";
  /** Dark canvas (storefront / OG-adjacent) */
  inverted?: boolean;
  /** Wrap in link (default `/`); pass `false` for a non-linked mark */
  href?: string | false;
  style?: CSSProperties;
};

/**
 * Apple-clean official mark: uppercase spaced letters, tracking-[0.35em].
 * Use for header/footer chrome and Express default logo preview.
 */
export function VitrineLogo({
  className = "",
  size = "md",
  inverted = false,
  href = "/",
  style,
}: VitrineLogoProps) {
  const color = inverted ? "text-white" : "text-zinc-900";
  const mark = (
    <span
      className={`inline-block font-semibold uppercase tracking-[0.22em] sm:tracking-[0.28em] ${SIZE[size]} ${color} ${className}`}
      style={style}
    >
      {VITRINE_MARK}
    </span>
  );

  if (href === false) {
    return (
      <span className="inline-flex items-center" aria-label={VITRINE_BRAND}>
        {mark}
      </span>
    );
  }

  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center"
      aria-label={VITRINE_BRAND}
    >
      {mark}
    </Link>
  );
}

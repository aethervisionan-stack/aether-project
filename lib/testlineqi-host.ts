/**
 * Hosts that serve TestLineQi at `/` via an internal rewrite to `/teste-qi`.
 * The public product path stays `/teste-qi` (payment return, APIs, other hosts).
 *
 * Next.js wraps `has.host` values in `^...$` (see prepare-destination).
 * `isTestLineQiHost` applies the same full-string match to the Host header.
 */

export const TESTLINEQI_HOSTS = [
  "linetestqi.company",
  "www.linetestqi.company",
] as const;

/** Regex body only — callers add anchors. */
export const TESTLINEQI_HOST_PATTERN = "(www\\.)?linetestqi\\.company";

const TESTLINEQI_HOST_RE = new RegExp(`^${TESTLINEQI_HOST_PATTERN}$`);

/** Hostname from a Host header (`name`, `name:port`). Empty when missing. */
export function hostnameFromHostHeader(hostHeader: string | null): string {
  const host = (hostHeader ?? "").trim().toLowerCase();
  if (!host) return "";
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    return end === -1 ? host : host.slice(1, end);
  }
  const colon = host.indexOf(":");
  return colon === -1 ? host : host.slice(0, colon);
}

export function isTestLineQiHost(hostHeader: string | null): boolean {
  return TESTLINEQI_HOST_RE.test(hostnameFromHostHeader(hostHeader));
}

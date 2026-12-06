import { redirect } from "next/navigation";

/**
 * Legacy path — canonical portal is /parceiros.
 * Deep routes under /afiliados/previa/* stay put.
 */
export default async function AfiliadosRedirectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, raw] of Object.entries(sp || {})) {
    if (raw == null) continue;
    if (Array.isArray(raw)) {
      for (const v of raw) qs.append(key, v);
    } else {
      qs.set(key, raw);
    }
  }
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  redirect(`/parceiros${suffix}`);
}

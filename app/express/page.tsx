import { redirect } from "next/navigation";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Public alias — always the same 3-step wizard as /criar-loja. */
export default async function ExpressCreatePage({ searchParams }: Props) {
  const params = await searchParams;
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      for (const v of value) qs.append(key, String(v));
    } else {
      qs.set(key, String(value));
    }
  }
  const suffix = qs.toString();
  redirect(suffix ? `/criar-loja?${suffix}` : "/criar-loja");
}

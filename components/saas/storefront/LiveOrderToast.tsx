"use client";

import { ShoppingBag, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { firstNamesBR } from "@/lib/saas/niche-themes";

type MenuItemLike = { nome: string };

const INTERVAL_MS = 18_000;
const VISIBLE_MS = 5_200;

function pickCity(fallback: string): string {
  const cities = [
    "São Paulo",
    "Rio de Janeiro",
    "Belo Horizonte",
    "Curitiba",
    "Porto Alegre",
    "Brasília",
    "Salvador",
    "Recife",
    "Fortaleza",
    "Campinas",
    "Florianópolis",
    "Goiânia",
  ];
  const clean = String(fallback || "").trim();
  if (clean && clean.toLowerCase() !== "sua cidade") return clean;
  return cities[Math.floor(Math.random() * cities.length)]!;
}

export function LiveOrderToast({
  items,
  cidade,
  accent,
  enabled = true,
}: {
  items: MenuItemLike[];
  cidade?: string | null;
  accent?: string;
  enabled?: boolean;
}) {
  const names = useMemo(() => firstNamesBR(), []);
  const menu = useMemo(
    () => items.map((i) => i.nome).filter(Boolean),
    [items],
  );
  const [toast, setToast] = useState<{
    name: string;
    item: string;
    city: string;
  } | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!enabled || menu.length === 0 || dismissed) return;

    let hideTimer: number | undefined;

    const show = () => {
      const name = names[Math.floor(Math.random() * names.length)]!;
      const item = menu[Math.floor(Math.random() * menu.length)]!;
      const city = pickCity(cidade || "");
      setToast({ name, item, city });
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setToast(null), VISIBLE_MS);
    };

    const kickoff = window.setTimeout(show, 4_500);
    const interval = window.setInterval(show, INTERVAL_MS);

    return () => {
      window.clearTimeout(kickoff);
      window.clearInterval(interval);
      window.clearTimeout(hideTimer);
    };
  }, [enabled, menu, names, cidade, dismissed]);

  if (!toast || dismissed) return null;

  return (
    <div className="pointer-events-none fixed bottom-28 left-4 z-[55] sm:bottom-32 sm:left-6">
      <div className="pointer-events-auto flex max-w-[min(92vw,20rem)] items-start gap-2.5 rounded-2xl border border-zinc-200/80 bg-white/95 p-3 shadow-[0_16px_40px_-16px_rgba(24,24,27,0.45)] backdrop-blur-md animate-[storefront-toast-in_0.45s_ease-out]">
        <span
          className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ background: accent || "var(--niche-primary, #DC2626)" }}
        >
          <ShoppingBag className="size-4" strokeWidth={2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold leading-snug text-zinc-900">
            {toast.name} em {toast.city}
          </p>
          <p className="mt-0.5 text-[12px] leading-snug text-zinc-500">
            acabou de pedir <span className="font-medium text-zinc-800">{toast.item}</span>
          </p>
        </div>
        <button
          type="button"
          aria-label="Dispensar"
          onClick={() => {
            setToast(null);
            setDismissed(true);
          }}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
    </div>
  );
}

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
    <div className="pointer-events-none fixed bottom-6 left-4 z-[55] sm:bottom-8 sm:left-6">
      <div className="apple-ios-toast pointer-events-auto flex max-w-[min(92vw,20rem)] items-start gap-2.5 p-3 animate-[storefront-toast-in_0.45s_ease-out]">
        <span
          className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-white"
          style={{ background: accent || "#1D1D1F" }}
        >
          <ShoppingBag className="size-4" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E6E73]">
            Novo pedido
          </p>
          <p className="text-[13px] font-semibold leading-snug text-[#1D1D1F]">
            {toast.name} em {toast.city}
          </p>
          <p className="mt-0.5 text-[12px] leading-snug text-[#6E6E73]">
            pediu{" "}
            <span className="font-medium text-[#1D1D1F]">{toast.item}</span>
          </p>
        </div>
        <button
          type="button"
          aria-label="Dispensar"
          onClick={() => {
            setToast(null);
            setDismissed(true);
          }}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[#6E6E73] transition hover:bg-[#F5F5F7] hover:text-[#1D1D1F]"
        >
          <X className="size-3.5" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
    </div>
  );
}

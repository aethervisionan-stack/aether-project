/**
 * Niche chips for Manual Prévia + Hunter clone.
 * Text-only labels (no emojis). Official niches + Outro free-text.
 */

import type { NichoPreviaId } from "@/lib/saas/previas";

export type NichoChipGroup = "delivery" | "beleza" | "servicos" | "outro";

export type NichoChip = {
  id: NichoPreviaId | "outro";
  label: string;
  /** Free-text search string for Hunter / radar */
  hunterQuery: string;
  group: NichoChipGroup;
};

export const NICHO_CHIP_GROUP_ORDER: readonly NichoChipGroup[] = [
  "delivery",
  "beleza",
  "servicos",
  "outro",
] as const;

export const NICHO_CHIP_GROUP_LABELS: Record<NichoChipGroup, string> = {
  delivery: "Delivery",
  beleza: "Beleza",
  servicos: "Serviços",
  outro: "Outro",
};

/** Official niches — text-only, no emoji (Hunter + Manual + Express). */
export const NICHO_CHIPS: readonly NichoChip[] = [
  { id: "hamburgueria", label: "Hamburgueria", hunterQuery: "hamburgueria", group: "delivery" },
  { id: "pizzaria", label: "Pizzaria", hunterQuery: "pizzaria", group: "delivery" },
  { id: "acai", label: "Açaí & Sorveteria", hunterQuery: "açaí sorveteria", group: "delivery" },
  { id: "restaurante", label: "Marmitaria & Restaurante", hunterQuery: "marmitaria restaurante", group: "delivery" },
  { id: "marmitaria", label: "Marmitaria", hunterQuery: "marmitaria", group: "delivery" },
  { id: "bebidas", label: "Disk Bebidas", hunterQuery: "disk bebidas cerveja", group: "delivery" },
  { id: "sushi", label: "Sushi & Oriental", hunterQuery: "sushi japonês", group: "delivery" },
  { id: "lanches", label: "Lanches & Hot Dog", hunterQuery: "lanches hot dog", group: "delivery" },
  { id: "cafe", label: "Confeitaria & Café", hunterQuery: "confeitaria cafeteria", group: "delivery" },
  { id: "espetinhos", label: "Espetinhos & Churrasco", hunterQuery: "espetinho churrasco", group: "delivery" },
  { id: "salao", label: "Salão & Cabeleireira", hunterQuery: "salão de beleza cabeleireira", group: "beleza" },
  { id: "unhas", label: "Manicure, Pedicure & Unhas", hunterQuery: "manicure pedicure unhas", group: "beleza" },
  { id: "sobrancelha", label: "Design de Sobrancelhas & Cílios", hunterQuery: "design de sobrancelha cílios", group: "beleza" },
  { id: "barbearia", label: "Barbearia", hunterQuery: "barbearia", group: "beleza" },
  { id: "clinica", label: "Clínica & Estética", hunterQuery: "clínica estética", group: "beleza" },
  { id: "pet", label: "Pet Shop", hunterQuery: "pet shop", group: "servicos" },
  { id: "loja", label: "Loja & Varejo", hunterQuery: "loja varejo", group: "servicos" },
  { id: "outro", label: "Outro", hunterQuery: "", group: "outro" },
] as const;

export function nichoChipById(
  id: string | null | undefined,
): NichoChip | undefined {
  const v = String(id || "").trim().toLowerCase();
  return NICHO_CHIPS.find((c) => c.id === v);
}

export function nichoChipsByGroup(group: NichoChipGroup): NichoChip[] {
  return NICHO_CHIPS.filter((c) => c.group === group);
}

export function isBeautyNichoId(id: string | null | undefined): boolean {
  const v = String(id || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return (
    v === "salao" ||
    v === "unhas" ||
    v === "sobrancelha" ||
    v === "barbearia" ||
    v === "clinica" ||
    v.includes("beleza") ||
    v.includes("unha") ||
    v.includes("nail") ||
    v.includes("brow") ||
    v.includes("sobrancel") ||
    v.includes("estetic")
  );
}

/** Append ?editar=1 (or &editar=1) so /previa opens the full editor. */
export function withEditarParam(url: string): string {
  const raw = String(url || "").trim();
  if (!raw) return raw;
  try {
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://vitrine.local";
    const u = new URL(raw, base);
    u.searchParams.set("editar", "1");
    if (/^https?:\/\//i.test(raw)) return u.toString();
    return `${u.pathname}${u.search}${u.hash}`;
  } catch {
    if (/([?&])editar=/i.test(raw)) return raw;
    return raw.includes("?") ? `${raw}&editar=1` : `${raw}?editar=1`;
  }
}

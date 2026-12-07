/**
 * Niche chips for Manual Prévia + Hunter clone.
 * Text-only labels (no emojis). Delivery + beauty + Outro free-text.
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

/** Text-only chips for partner UX — delivery + beauty + Outro. */
export const NICHO_CHIPS: readonly NichoChip[] = [
  { id: "hamburgueria", label: "Hambúrguer", hunterQuery: "hamburgueria", group: "delivery" },
  { id: "pizzaria", label: "Pizza", hunterQuery: "pizzaria", group: "delivery" },
  { id: "restaurante", label: "Restaurante", hunterQuery: "restaurante", group: "delivery" },
  { id: "sushi", label: "Sushi", hunterQuery: "sushi", group: "delivery" },
  { id: "acai", label: "Açaí", hunterQuery: "açaí", group: "delivery" },
  { id: "delivery", label: "Delivery", hunterQuery: "delivery", group: "delivery" },
  { id: "padaria", label: "Padaria", hunterQuery: "padaria", group: "delivery" },
  { id: "cafe", label: "Café", hunterQuery: "cafeteria", group: "delivery" },
  { id: "barbearia", label: "Barbearia", hunterQuery: "barbearia", group: "beleza" },
  { id: "salao", label: "Beleza", hunterQuery: "salão de beleza", group: "beleza" },
  { id: "unhas", label: "Unhas", hunterQuery: "nail designer unhas", group: "beleza" },
  { id: "sobrancelha", label: "Sobrancelha", hunterQuery: "design de sobrancelha", group: "beleza" },
  { id: "clinica", label: "Clínica", hunterQuery: "clínica estética", group: "beleza" },
  { id: "pet", label: "Pet", hunterQuery: "pet shop", group: "servicos" },
  { id: "loja", label: "Loja", hunterQuery: "loja", group: "servicos" },
  { id: "oficina", label: "Oficina", hunterQuery: "oficina", group: "servicos" },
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

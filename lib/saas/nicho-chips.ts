/**
 * Niche chips with icons for Manual Prévia + Hunter clone.
 * Delivery + beauty (incl. nail/brow) + Outro free-text.
 */

import type { NichoPreviaId } from "@/lib/saas/previas";

export type NichoChip = {
  id: NichoPreviaId | "outro";
  label: string;
  icon: string;
  /** Free-text search string for Hunter / radar */
  hunterQuery: string;
  group: "delivery" | "beleza" | "servicos" | "outro";
};

/** Icons listed for partner UX — delivery + beauty + Outro. */
export const NICHO_CHIPS: readonly NichoChip[] = [
  { id: "hamburgueria", label: "Hambúrguer", icon: "🍔", hunterQuery: "hamburgueria", group: "delivery" },
  { id: "pizzaria", label: "Pizza", icon: "🍕", hunterQuery: "pizzaria", group: "delivery" },
  { id: "restaurante", label: "Restaurante", icon: "🍽️", hunterQuery: "restaurante", group: "delivery" },
  { id: "sushi", label: "Sushi", icon: "🍣", hunterQuery: "sushi", group: "delivery" },
  { id: "acai", label: "Açaí", icon: "🍧", hunterQuery: "açaí", group: "delivery" },
  { id: "delivery", label: "Delivery", icon: "🛵", hunterQuery: "delivery", group: "delivery" },
  { id: "padaria", label: "Padaria", icon: "🥐", hunterQuery: "padaria", group: "delivery" },
  { id: "cafe", label: "Café", icon: "☕", hunterQuery: "cafeteria", group: "delivery" },
  { id: "barbearia", label: "Barbearia", icon: "💈", hunterQuery: "barbearia", group: "beleza" },
  { id: "salao", label: "Beleza", icon: "💇", hunterQuery: "salão de beleza", group: "beleza" },
  { id: "unhas", label: "Unhas", icon: "💅", hunterQuery: "nail designer unhas", group: "beleza" },
  { id: "sobrancelha", label: "Sobrancelha", icon: "✨", hunterQuery: "design de sobrancelha", group: "beleza" },
  { id: "clinica", label: "Clínica", icon: "🏥", hunterQuery: "clínica estética", group: "beleza" },
  { id: "pet", label: "Pet", icon: "🐾", hunterQuery: "pet shop", group: "servicos" },
  { id: "loja", label: "Loja", icon: "🛍️", hunterQuery: "loja", group: "servicos" },
  { id: "oficina", label: "Oficina", icon: "🔧", hunterQuery: "oficina", group: "servicos" },
  { id: "outro", label: "Outro", icon: "✏️", hunterQuery: "", group: "outro" },
] as const;

export function nichoChipById(
  id: string | null | undefined,
): NichoChip | undefined {
  const v = String(id || "").trim().toLowerCase();
  return NICHO_CHIPS.find((c) => c.id === v);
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

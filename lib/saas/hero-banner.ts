/** Niche-aware hero banner recipes (gradient / photo overlay). */

import { harmonicFundo } from "@/lib/saas/logo-palette";

export type HeroBannerStyle = {
  gradient: string;
  overlay: string;
  accentAngle: string;
  label: string;
};

const NICHE_RECIPES: Record<string, Omit<HeroBannerStyle, "gradient">> = {
  padaria: {
    overlay:
      "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.35), transparent 55%)",
    accentAngle: "135deg",
    label: "Padaria artesanal",
  },
  restaurante: {
    overlay:
      "radial-gradient(circle at 80% 20%, rgba(255,255,255,0.28), transparent 50%)",
    accentAngle: "145deg",
    label: "Restaurante local",
  },
  delivery: {
    overlay:
      "linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.35))",
    accentAngle: "120deg",
    label: "Delivery rápido",
  },
  barbearia: {
    overlay:
      "radial-gradient(circle at 50% 0%, rgba(255,255,255,0.2), transparent 60%)",
    accentAngle: "160deg",
    label: "Barbearia",
  },
  cafe: {
    overlay:
      "radial-gradient(circle at 30% 70%, rgba(255,255,255,0.3), transparent 55%)",
    accentAngle: "140deg",
    label: "Café",
  },
  clinica: {
    overlay:
      "linear-gradient(160deg, rgba(255,255,255,0.4), transparent 60%)",
    accentAngle: "150deg",
    label: "Clínica",
  },
  pet: {
    overlay:
      "radial-gradient(circle at 70% 40%, rgba(255,255,255,0.32), transparent 55%)",
    accentAngle: "125deg",
    label: "Pet shop",
  },
  salao: {
    overlay:
      "radial-gradient(circle at 40% 20%, rgba(255,255,255,0.35), transparent 50%)",
    accentAngle: "155deg",
    label: "Salão",
  },
  loja: {
    overlay:
      "linear-gradient(180deg, rgba(255,255,255,0.15), rgba(0,0,0,0.2))",
    accentAngle: "135deg",
    label: "Loja",
  },
  oficina: {
    overlay:
      "linear-gradient(145deg, rgba(255,255,255,0.12), rgba(0,0,0,0.28))",
    accentAngle: "130deg",
    label: "Oficina",
  },
};

function normalizeNicho(raw: string): string {
  const v = String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  if (!v) return "loja";
  if (v.includes("padar")) return "padaria";
  if (v.includes("restaur") || v.includes("comida")) return "restaurante";
  if (v.includes("deliver") || v.includes("ifood")) return "delivery";
  if (v.includes("barbe")) return "barbearia";
  if (v.includes("cafe") || v.includes("cafeteria")) return "cafe";
  if (v.includes("clinic") || v.includes("saude")) return "clinica";
  if (v.includes("pet")) return "pet";
  if (v.includes("salao") || v.includes("beleza") || v.includes("estetic"))
    return "salao";
  if (v.includes("oficin") || v.includes("mecan")) return "oficina";
  if (v.includes("loja") || v.includes("comercio")) return "loja";
  return v.split(/\s+/)[0] || "loja";
}

/**
 * Build a CSS gradient hero from brand palette + niche mood.
 * When `photoUrl` is provided, callers should layer it under the overlay.
 */
export function buildHeroBanner(
  primary: string,
  secondary: string,
  nichoOrDescricao = "",
  fundo?: string,
): HeroBannerStyle {
  const key = normalizeNicho(nichoOrDescricao);
  const recipe = NICHE_RECIPES[key] || NICHE_RECIPES.loja;
  const wash = fundo || harmonicFundo(primary);
  return {
    gradient: `linear-gradient(${recipe.accentAngle}, ${primary} 0%, ${secondary} 48%, ${wash} 100%)`,
    overlay: recipe.overlay,
    accentAngle: recipe.accentAngle,
    label: recipe.label,
  };
}

export function resolveCorFundo(
  primary: string,
  explicit?: string | null,
): string {
  const raw = String(explicit || "").trim();
  if (/^#?[0-9a-fA-F]{6}$/.test(raw)) {
    return raw.startsWith("#") ? raw : `#${raw}`;
  }
  return harmonicFundo(primary);
}

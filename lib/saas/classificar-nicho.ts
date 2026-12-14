import { foldLocal } from "@/lib/saas/estado-loja";

export const NICHOS_OFICIAIS = [
  "Hamburgueria",
  "Pizzaria",
  "Sushi",
  "Açaí",
  "Marmitaria",
  "Disk Bebidas",
  "Salão & Beleza",
  "Barbearia",
  "Padaria & Confeitaria",
  "Pet Shop",
] as const;

export type NichoOficial = (typeof NICHOS_OFICIAIS)[number];

const REGRAS: Array<{ nicho: NichoOficial; teste: RegExp; termos: string[] }> = [
  {
    nicho: "Barbearia",
    teste: /barbear|barber|barbeiro/,
    termos: ["barbear", "barber"],
  },
  {
    nicho: "Pet Shop",
    teste: /pet shop|petshop|\bpet\b|banho e tosa|veterinar|racao/,
    termos: ["pet", "tosa", "veterinar"],
  },
  {
    nicho: "Salão & Beleza",
    teste: /salao|beleza|manicure|unha|nail|sobrancelha|cilio|estetica|spa|cabeleir|hairdresser|beauty/,
    termos: ["salão", "salao", "beleza", "manicure", "estética", "estetica"],
  },
  {
    nicho: "Padaria & Confeitaria",
    teste: /padaria|panificadora|confeitaria|doceria|bolo|cafeteria|cafe|bakery|pastry/,
    termos: ["padaria", "confeitaria", "cafeteria", "doceria"],
  },
  {
    nicho: "Disk Bebidas",
    teste: /bebida|adega|cerveja|conveniencia|distribuidora|chopp|alcohol|beverage/,
    termos: ["bebida", "adega", "cerveja", "chopp"],
  },
  {
    nicho: "Açaí",
    teste: /acai|sorvete|sorveteria|gelato|milkshake|ice cream|ice_cream/,
    termos: ["açaí", "acai", "sorvete", "sorveteria"],
  },
  {
    nicho: "Sushi",
    teste: /sushi|japones|temaki|poke|yakisoba/,
    termos: ["sushi", "japonês", "japones", "temaki", "poke"],
  },
  {
    nicho: "Pizzaria",
    teste: /pizza|pizzaria|forneria|esfiha/,
    termos: ["pizza", "pizzaria", "esfiha"],
  },
  {
    nicho: "Hamburgueria",
    teste: /burger|smash|lanche|hamburguer|sanduiche|hot dog|hotdog|fast food|fast_food/,
    termos: ["hambur", "burger", "lanche", "smash"],
  },
  {
    nicho: "Marmitaria",
    teste: /marmita|marmitex|restaurante|churrasco|espetinho|prato feito|comida caseira|restaurant/,
    termos: ["marmit", "restaurante", "churrasco", "espet"],
  },
];

export function classificarNicho(
  nome: string,
  tags: Record<string, string> = {},
): NichoOficial | null {
  const texto = foldLocal(
    [nome, tags.cuisine, tags.amenity, tags.shop, tags.craft].filter(Boolean).join(" "),
  );
  if (!texto) return null;
  for (const regra of REGRAS) {
    if (regra.teste.test(texto)) return regra.nicho;
  }
  return null;
}

/** Fragmentos que encontram o nicho oficial e também os rótulos antigos, com ou sem acento. */
export function termosNichoBusca(nicho: string): string[] {
  const n = foldLocal(nicho);
  if (!n || n === "todos" || n === "todas" || n === "todos os nichos") return [];
  for (const regra of REGRAS) {
    if (regra.teste.test(n)) return regra.termos;
  }
  return n
    .split(/\s+/)
    .map((parte) => parte.replace(/[^a-z0-9]+/g, ""))
    .filter((parte) => parte.length >= 4)
    .slice(0, 3);
}

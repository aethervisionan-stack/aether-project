import type {
  CatalogAddon,
  ComplementGroup,
  ComplementOption,
} from "@/lib/saas/commerce";
import { formatBRL } from "@/lib/saas/commerce";

export type SelectedComplement = {
  grupoId: string;
  grupo: string;
  opcaoId: string;
  nome: string;
  preco: number;
  qty: number;
};

function freshId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function option(nome: string, preco: number): ComplementOption {
  return { id: freshId("opt"), nome, preco };
}

export function presetComplementGroup(
  kind: "adicionais" | "ponto" | "borda" | "bebida",
): ComplementGroup {
  if (kind === "ponto") {
    return {
      id: freshId("grupo"),
      titulo: "Escolha o ponto da carne",
      obrigatorio: true,
      min: 1,
      max: 1,
      opcoes: [
        option("Mal passado", 0),
        option("Ao ponto", 0),
        option("Bem passado", 0),
      ],
    };
  }
  if (kind === "borda") {
    return {
      id: freshId("grupo"),
      titulo: "Borda recheada",
      obrigatorio: false,
      min: 0,
      max: 1,
      opcoes: [option("Catupiry", 8), option("Cheddar", 8)],
    };
  }
  if (kind === "bebida") {
    return {
      id: freshId("grupo"),
      titulo: "Escolha sua bebida",
      obrigatorio: false,
      min: 0,
      max: 1,
      opcoes: [
        option("Refrigerante lata", 6),
        option("Suco", 8),
        option("Água", 4),
      ],
    };
  }
  return {
    id: freshId("grupo"),
    titulo: "Adicionais",
    obrigatorio: false,
    min: 0,
    max: 5,
    opcoes: [option("Bacon", 4), option("Queijo", 3), option("Ovo", 2)],
  };
}

export function emptyComplementGroup(): ComplementGroup {
  return {
    id: freshId("grupo"),
    titulo: "Novo grupo",
    obrigatorio: false,
    min: 0,
    max: 1,
    opcoes: [option("Opção", 0)],
  };
}

export function resolveComplementGroups(input: {
  complementos_grupos?: ComplementGroup[];
  adicionais?: CatalogAddon[];
} | null | undefined): ComplementGroup[] {
  const groups = input?.complementos_grupos || [];
  if (groups.length) return groups;
  const addons = input?.adicionais || [];
  if (!addons.length) return [];
  return [
    {
      id: "legado-adicionais",
      titulo: "Adicionais",
      obrigatorio: false,
      min: 0,
      max: Math.max(1, addons.length),
      opcoes: addons.map((addon) => ({
        id: addon.id,
        nome: addon.nome,
        preco: addon.preco,
      })),
    },
  ];
}

export function groupSelectionCount(
  group: ComplementGroup,
  qtyByOption: Record<string, number>,
): number {
  return group.opcoes.reduce(
    (sum, option) => sum + Math.max(0, qtyByOption[option.id] || 0),
    0,
  );
}

export function missingRequiredGroups(
  groups: ComplementGroup[],
  qtyByOption: Record<string, number>,
): ComplementGroup[] {
  return groups.filter((group) => {
    const count = groupSelectionCount(group, qtyByOption);
    const min = group.obrigatorio ? Math.max(1, group.min || 1) : group.min || 0;
    return count < min;
  });
}

export function selectedComplements(
  groups: ComplementGroup[],
  qtyByOption: Record<string, number>,
): SelectedComplement[] {
  const rows: SelectedComplement[] = [];
  for (const group of groups) {
    for (const option of group.opcoes) {
      if (option.pausado) continue;
      const qty = Math.max(0, qtyByOption[option.id] || 0);
      if (!qty) continue;
      rows.push({
        grupoId: group.id,
        grupo: group.titulo,
        opcaoId: option.id,
        nome: option.nome,
        preco: option.preco,
        qty,
      });
    }
  }
  return rows;
}

export function complementsExtraTotal(rows: SelectedComplement[]): number {
  return rows.reduce((sum, row) => sum + row.preco * row.qty, 0);
}

export function complementLineId(
  productId: string,
  rows: SelectedComplement[],
  notes: string,
): string {
  if (!rows.length && !notes.trim()) return productId;
  const key = rows
    .map((row) => `${row.opcaoId}x${row.qty}`)
    .sort()
    .join("_");
  const noteKey = notes.trim()
    ? notes.trim().toLowerCase().replace(/\s+/g, "-").slice(0, 24)
    : "";
  return [productId, key, noteKey].filter(Boolean).join("__");
}

export function formatComplementLines(
  rows: SelectedComplement[],
  notes?: string,
): string[] {
  const lines: string[] = [];
  let lastGroup = "";
  for (const row of rows) {
    if (row.grupo !== lastGroup) {
      lines.push(row.grupo);
      lastGroup = row.grupo;
    }
    const qty = row.qty > 1 ? `${row.qty}× ` : "";
    const price = row.preco > 0 ? ` +${formatBRL(row.preco * row.qty)}` : "";
    lines.push(`  ${qty}${row.nome}${price}`);
  }
  if (notes?.trim()) lines.push(`  Obs.: ${notes.trim()}`);
  return lines;
}

export function parseSelectedComplements(raw: unknown): SelectedComplement[] {
  if (!Array.isArray(raw)) return [];
  const rows: SelectedComplement[] = [];
  for (const entry of raw.slice(0, 40)) {
    const item = (entry || {}) as Record<string, unknown>;
    const nome = String(item.nome || "").trim();
    const grupo = String(item.grupo || "").trim();
    if (!nome || !grupo) continue;
    rows.push({
      grupoId: String(item.grupoId || grupo),
      grupo,
      opcaoId: String(item.opcaoId || nome),
      nome,
      preco: Number(item.preco) || 0,
      qty: Math.max(1, Math.round(Number(item.qty) || 1)),
    });
  }
  return rows;
}

export function formatComplementPlain(
  rows: SelectedComplement[],
  notes?: string,
): string {
  return formatComplementLines(rows, notes).join("\n");
}

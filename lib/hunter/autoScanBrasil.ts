export type AutoScanEscopo = "interiores" | "capitais" | "completo";

export type AutoScanCidade = {
  cidade: string;
  uf: string;
};

export type AutoScanNicho = {
  label: string;
  query: string;
};

export type AutoScanRodada = AutoScanCidade & AutoScanNicho;

export const AUTO_SCAN_INTERIORES: readonly AutoScanCidade[] = [
  { cidade: "Bauru", uf: "SP" },
  { cidade: "Marília", uf: "SP" },
  { cidade: "Ribeirão Preto", uf: "SP" },
  { cidade: "Campinas", uf: "SP" },
  { cidade: "Sorocaba", uf: "SP" },
  { cidade: "São José do Rio Preto", uf: "SP" },
  { cidade: "Piracicaba", uf: "SP" },
  { cidade: "Jundiaí", uf: "SP" },
  { cidade: "Santos", uf: "SP" },
  { cidade: "Londrina", uf: "PR" },
  { cidade: "Maringá", uf: "PR" },
  { cidade: "Uberlândia", uf: "MG" },
];

export const AUTO_SCAN_CAPITAIS: readonly AutoScanCidade[] = [
  { cidade: "São Paulo", uf: "SP" },
  { cidade: "Rio de Janeiro", uf: "RJ" },
  { cidade: "Belo Horizonte", uf: "MG" },
  { cidade: "Curitiba", uf: "PR" },
  { cidade: "Goiânia", uf: "GO" },
  { cidade: "Brasília", uf: "DF" },
  { cidade: "Fortaleza", uf: "CE" },
  { cidade: "Recife", uf: "PE" },
  { cidade: "Salvador", uf: "BA" },
  { cidade: "Porto Alegre", uf: "RS" },
];

export const AUTO_SCAN_NICHOS: readonly AutoScanNicho[] = [
  { label: "Hamburgueria", query: "hamburgueria" },
  { label: "Pizzaria", query: "pizzaria" },
  { label: "Japonesa & Sushi", query: "japonesa sushi" },
  { label: "Marmitex & Executivos", query: "marmitex executivos" },
  { label: "Lanches & Hot Dog", query: "lanches hot dog" },
  { label: "Açaí & Sorveteria", query: "acai sorveteria" },
  { label: "Pastelaria & Salgados", query: "pastelaria salgados" },
  { label: "Bebidas & Adega", query: "bebidas adega" },
];

export const HUNTER_PRODUTO_NICHOS = [
  { id: "hamburgueria", label: "Hamburgueria", hunterQuery: "hamburgueria" },
  { id: "pizzaria", label: "Pizzaria", hunterQuery: "pizzaria" },
  { id: "sushi", label: "Japonesa & Sushi", hunterQuery: "japonesa sushi" },
  { id: "marmitaria", label: "Marmitex & Executivos", hunterQuery: "marmitex executivos" },
  { id: "lanches", label: "Lanches & Hot Dog", hunterQuery: "lanches hot dog" },
  { id: "acai", label: "Açaí & Sorveteria", hunterQuery: "acai sorveteria" },
  { id: "pastelaria", label: "Pastelaria & Salgados", hunterQuery: "pastelaria salgados" },
  { id: "esfiharia", label: "Esfiharia & Árabe", hunterQuery: "esfiharia comida arabe" },
  { id: "doces", label: "Doces & Bolos", hunterQuery: "doces bolos" },
  { id: "padaria", label: "Padaria & Café", hunterQuery: "padaria cafe" },
  { id: "bebidas", label: "Bebidas & Adega", hunterQuery: "bebidas adega" },
  { id: "frango", label: "Frango Assado & Churrasco", hunterQuery: "frango assado churrasco" },
] as const;

export function hunterProdutoNichoById(id: string | null | undefined) {
  const v = String(id || "").trim().toLowerCase();
  return HUNTER_PRODUTO_NICHOS.find((item) => item.id === v);
}

export function cidadesDoEscopoAutoScan(escopo: AutoScanEscopo): AutoScanCidade[] {
  if (escopo === "interiores") return [...AUTO_SCAN_INTERIORES];
  if (escopo === "capitais") return [...AUTO_SCAN_CAPITAIS];
  return [...AUTO_SCAN_INTERIORES, ...AUTO_SCAN_CAPITAIS];
}

export function montarFilaAutoScan(
  escopo: AutoScanEscopo,
  limite: number,
): AutoScanRodada[] {
  const fila: AutoScanRodada[] = [];
  const teto = Math.max(1, Math.floor(limite) || 1);
  for (const local of cidadesDoEscopoAutoScan(escopo)) {
    for (const nicho of AUTO_SCAN_NICHOS) {
      fila.push({ ...local, ...nicho });
      if (fila.length >= teto) return fila;
    }
  }
  return fila;
}

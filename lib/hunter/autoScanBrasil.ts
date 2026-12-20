export type AutoScanEscopo = "interiores" | "capitais" | "completo";
export type AutoScanLimite = 30 | 100 | 300 | "continuo";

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

export const AUTO_SCAN_POLOS_BRASIL: readonly AutoScanCidade[] = [
  { cidade: "São Paulo", uf: "SP" },
  { cidade: "Campinas", uf: "SP" },
  { cidade: "Guarulhos", uf: "SP" },
  { cidade: "São Bernardo do Campo", uf: "SP" },
  { cidade: "Osasco", uf: "SP" },
  { cidade: "Ribeirão Preto", uf: "SP" },
  { cidade: "Sorocaba", uf: "SP" },
  { cidade: "São José dos Campos", uf: "SP" },
  { cidade: "Santos", uf: "SP" },
  { cidade: "São José do Rio Preto", uf: "SP" },
  { cidade: "Bauru", uf: "SP" },
  { cidade: "Piracicaba", uf: "SP" },
  { cidade: "Jundiaí", uf: "SP" },
  { cidade: "Marília", uf: "SP" },
  { cidade: "Rio de Janeiro", uf: "RJ" },
  { cidade: "Niterói", uf: "RJ" },
  { cidade: "Campos dos Goytacazes", uf: "RJ" },
  { cidade: "Belo Horizonte", uf: "MG" },
  { cidade: "Uberlândia", uf: "MG" },
  { cidade: "Juiz de Fora", uf: "MG" },
  { cidade: "Contagem", uf: "MG" },
  { cidade: "Uberaba", uf: "MG" },
  { cidade: "Montes Claros", uf: "MG" },
  { cidade: "Curitiba", uf: "PR" },
  { cidade: "Londrina", uf: "PR" },
  { cidade: "Maringá", uf: "PR" },
  { cidade: "Cascavel", uf: "PR" },
  { cidade: "Ponta Grossa", uf: "PR" },
  { cidade: "Florianópolis", uf: "SC" },
  { cidade: "Joinville", uf: "SC" },
  { cidade: "Blumenau", uf: "SC" },
  { cidade: "Chapecó", uf: "SC" },
  { cidade: "Porto Alegre", uf: "RS" },
  { cidade: "Caxias do Sul", uf: "RS" },
  { cidade: "Pelotas", uf: "RS" },
  { cidade: "Canoas", uf: "RS" },
  { cidade: "Goiânia", uf: "GO" },
  { cidade: "Anápolis", uf: "GO" },
  { cidade: "Brasília", uf: "DF" },
  { cidade: "Salvador", uf: "BA" },
  { cidade: "Feira de Santana", uf: "BA" },
  { cidade: "Vitória da Conquista", uf: "BA" },
  { cidade: "Recife", uf: "PE" },
  { cidade: "Olinda", uf: "PE" },
  { cidade: "Caruaru", uf: "PE" },
  { cidade: "Fortaleza", uf: "CE" },
  { cidade: "Juazeiro do Norte", uf: "CE" },
  { cidade: "Belém", uf: "PA" },
  { cidade: "Ananindeua", uf: "PA" },
  { cidade: "Manaus", uf: "AM" },
  { cidade: "Cuiabá", uf: "MT" },
  { cidade: "Rondonópolis", uf: "MT" },
  { cidade: "Campo Grande", uf: "MS" },
  { cidade: "Dourados", uf: "MS" },
  { cidade: "Vitória", uf: "ES" },
  { cidade: "Vila Velha", uf: "ES" },
  { cidade: "Serra", uf: "ES" },
];

export const AUTO_SCAN_NICHOS: readonly AutoScanNicho[] = [
  { label: "Hamburgueria", query: "hamburgueria" },
  { label: "Pizzaria", query: "pizzaria" },
  { label: "Japonesa & Sushi", query: "japonesa sushi" },
  { label: "Marmitex & Executivos", query: "marmitex executivos" },
  { label: "Lanches & Hot Dog", query: "lanches hot dog" },
  { label: "Açaí & Sorveteria", query: "acai sorveteria" },
  { label: "Pastelaria & Salgados", query: "pastelaria salgados" },
  { label: "Esfiharia & Árabe", query: "esfiharia comida arabe" },
  { label: "Doces & Bolos", query: "doces bolos" },
  { label: "Padaria & Café", query: "padaria cafe" },
  { label: "Bebidas & Adega", query: "bebidas adega" },
  { label: "Frango Assado & Churrasco", query: "frango assado churrasco" },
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
  return [...AUTO_SCAN_POLOS_BRASIL];
}

export function montarFilaAutoScan(
  escopo: AutoScanEscopo,
  limite: AutoScanLimite | number,
  nicho?: AutoScanNicho,
): AutoScanRodada[] {
  const fila: AutoScanRodada[] = [];
  const continuo = limite === "continuo";
  const teto = continuo
    ? Number.POSITIVE_INFINITY
    : Math.max(1, Math.floor(Number(limite)) || 1);
  const nichoRodada = nicho || { label: "Todos os Nichos", query: "Todos os Nichos" };
  for (const local of cidadesDoEscopoAutoScan(escopo)) {
    fila.push({ ...local, ...nichoRodada });
    if (fila.length >= teto) return fila;
  }
  return fila;
}

export function ehErroCreditoSerper(texto: string | null | undefined): boolean {
  const blob = String(texto || "").toLowerCase();
  if (!blob) return false;
  return (
    /cr[eé]dito/.test(blob) ||
    /not enough credit/.test(blob) ||
    /insufficient credit/.test(blob) ||
    /out of credit/.test(blob) ||
    /quota/.test(blob) ||
    /payment required/.test(blob) ||
    (/http 40[023]/.test(blob) && /serper/.test(blob) && /credit|quota|payment/.test(blob))
  );
}

export const AVISO_MOTOR_OSM =
  "O motor do Hunter agora é OpenStreetMap 100% Gratuito & Ilimitado (Zero Créditos).";

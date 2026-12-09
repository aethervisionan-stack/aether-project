/**
 * Merchant-facing Lalamove city/market preferences (Brazil).
 * Lalamove API Market header for Brazil is always `BR`; these codes are UX + metadata.
 */

export type LalamoveMarketCode =
  | "BR_SAO"
  | "BR_RIO"
  | "BR_BHZ"
  | "BR_CUR"
  | "BR_POA"
  | "BR_BSB"
  | "BR_REC"
  | "BR_FOR"
  | "BR_SAL"
  | "BR_GOI";

export const LALAMOVE_MARKETS: {
  code: LalamoveMarketCode;
  label: string;
  city: string;
}[] = [
  { code: "BR_SAO", label: "São Paulo (SP)", city: "sao_paulo" },
  { code: "BR_RIO", label: "Rio de Janeiro (RJ)", city: "rio_de_janeiro" },
  { code: "BR_BHZ", label: "Belo Horizonte (MG)", city: "belo_horizonte" },
  { code: "BR_CUR", label: "Curitiba (PR)", city: "curitiba" },
  { code: "BR_POA", label: "Porto Alegre (RS)", city: "porto_alegre" },
  { code: "BR_BSB", label: "Brasília (DF)", city: "brasilia" },
  { code: "BR_REC", label: "Recife (PE)", city: "recife" },
  { code: "BR_FOR", label: "Fortaleza (CE)", city: "fortaleza" },
  { code: "BR_SAL", label: "Salvador (BA)", city: "salvador" },
  { code: "BR_GOI", label: "Goiânia (GO)", city: "goiania" },
];

export const LALAMOVE_API_MARKET = "BR";
export const LALAMOVE_LANGUAGE = "pt_BR";

export function parseLalamoveMarket(raw: unknown): LalamoveMarketCode {
  const v = String(raw || "")
    .trim()
    .toUpperCase();
  const hit = LALAMOVE_MARKETS.find((m) => m.code === v);
  return hit?.code || "BR_SAO";
}

export function lalamoveMarketLabel(code: string): string {
  const hit = LALAMOVE_MARKETS.find((m) => m.code === code);
  return hit?.label || code || "Brasil";
}

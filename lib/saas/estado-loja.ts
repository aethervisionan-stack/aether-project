/** UF gravada em public.lojas_globais.estado. Madrid e outras cidades de fora usam o código do país. */

export const UFS_FILTRO = [
  "SP",
  "RJ",
  "MG",
  "PR",
  "RS",
  "BA",
  "SC",
  "GO",
  "PE",
  "CE",
  "AC",
  "AL",
  "AM",
  "AP",
  "DF",
  "ES",
  "MA",
  "MS",
  "MT",
  "PA",
  "PB",
  "PI",
  "RN",
  "RO",
  "RR",
  "SE",
  "TO",
] as const;

const UFS = new Set<string>(UFS_FILTRO);

const ESTRANGEIRAS: Record<string, string> = {
  madrid: "ES",
  barcelona: "ES",
  valencia: "ES",
  sevilla: "ES",
  lisboa: "PT",
  porto: "PT",
  miami: "US",
  "cidade do mexico": "MX",
};

export const AVISO_COLUNA_ESTADO =
  "Aplique supabase/migrations/20261214_lojas_globais_estado.sql no Supabase para gravar a UF.";

export function foldLocal(value: string): string {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function ehConsultaBrasil(cidade: string | undefined, pais = "BR"): boolean {
  if (pais !== "BR") return false;
  const nome = foldLocal(cidade || "");
  return !nome || nome === "brasil" || nome.startsWith("brasil ");
}

export function ufValida(value: string | undefined): string {
  const uf = String(value || "").trim().toUpperCase();
  return UFS.has(uf) ? uf : "";
}

export function colunaEstadoAusente(message: string): boolean {
  return /estado/i.test(message) && /column|schema cache|could not find/i.test(message);
}

type CidadeUf = { nome: string; uf: string };

let nomesOrdenados: Array<[string, string]> | null = null;

export function registrarCidades(cidades: readonly CidadeUf[]) {
  nomesOrdenados = cidades
    .map((cidade) => [foldLocal(cidade.nome), cidade.uf] as [string, string])
    .sort((a, b) => b[0].length - a[0].length);
}

export function inferirEstado(cidade: string): string {
  const raw = String(cidade || "").trim();
  const folded = foldLocal(raw);
  if (!folded) return "";
  const estrangeira = ESTRANGEIRAS[folded];
  if (estrangeira) return estrangeira;
  const sufixo = raw.match(/(?:^|[\s,·\-–/])([A-Za-z]{2})\s*$/);
  if (sufixo && UFS.has(sufixo[1].toUpperCase())) return sufixo[1].toUpperCase();
  for (const [nome, uf] of nomesOrdenados || []) {
    if (folded === nome || folded.startsWith(`${nome} `) || folded.startsWith(`${nome},`) || folded.startsWith(`${nome} ·`)) {
      return uf;
    }
  }
  for (const [nome, uf] of Object.entries(ESTRANGEIRAS)) {
    if (folded === nome || folded.startsWith(`${nome} `)) return uf;
  }
  return "";
}

export type FonteTituloId = "moderna" | "editorial" | "impacto";

export const FONTE_TITULO_OPCOES: ReadonlyArray<{
  id: FonteTituloId;
  label: string;
  stack: string;
}> = [
  {
    id: "moderna",
    label: "Moderna",
    stack: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  },
  {
    id: "editorial",
    label: "Editorial",
    stack: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
  },
  {
    id: "impacto",
    label: "Impacto",
    stack: 'Impact, "Arial Black", "Segoe UI", sans-serif',
  },
];

export function normalizeFonteTitulo(raw: unknown): FonteTituloId {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if (v === "editorial" || v === "impacto") return v;
  return "moderna";
}

export function fonteTituloStack(raw: unknown): string {
  const id = normalizeFonteTitulo(raw);
  return (
    FONTE_TITULO_OPCOES.find((option) => option.id === id)?.stack ||
    FONTE_TITULO_OPCOES[0].stack
  );
}

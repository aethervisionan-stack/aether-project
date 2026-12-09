import "server-only";

/**
 * Server-only guards so former mock ranking people/codes never reach the
 * podium — even if leftover rows linger in DB. Kept out of client bundles.
 */

const RANKING_DEMO_CODE_DENYLIST = [
  "PARCEIRO-GOLD",
  "PARCEIRO-PLAT",
  "PARCEIRO-EMRD",
  "PARCEIRO-RUBY",
  "PARCEIRO-SLVR",
  "PARCEIRO-BRNZ",
  "PARCEIRO-A7K2",
  "PARCEIRO-M3N9",
  "PARCEIRO-QX41",
  "PARCEIRO-ZT88",
  "PARCEIRO-AUDIT",
] as const;

const RANKING_DEMO_CODE_SET = new Set(
  RANKING_DEMO_CODE_DENYLIST.map((c) => c.toUpperCase()),
);

const RANKING_DEMO_NAME_DENYLIST = [
  "Ana Souza",
  "Bruno Lima",
  "Carla Dias",
  "Diego Alves",
  "Elena Costa",
  "Fábio Nunes",
  "Fabio Nunes",
  "Giulia Rocha",
  "Hugo Martins",
  "Iris Mendes",
  "João Pereira",
  "Joao Pereira",
  "Auditoria Local",
] as const;

function stripAccentsLower(s: string): string {
  return String(s || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/** Hard-block known demo / homolog codes from ranking. */
export function isRankingDemoCodigo(codigo: string): boolean {
  const c = String(codigo || "")
    .trim()
    .toUpperCase();
  if (!c) return true;
  if (RANKING_DEMO_CODE_SET.has(c)) return true;
  if (c === "HOMOLOG70" || c.startsWith("HOMOLOG")) return true;
  return false;
}

/** Hard-block test / homolog emails from ranking display. */
export function isRankingDemoEmail(email: string): boolean {
  const e = String(email || "")
    .trim()
    .toLowerCase();
  if (!e) return false;
  if (e.endsWith("@test.local") || e.endsWith("@local.dev")) return true;
  if (e.startsWith("homolog@") || e.startsWith("audit@")) return true;
  if (e.includes("+test@") || e.includes("+demo@")) return true;
  return false;
}

/** Hard-block former mock names from ranking display. */
export function isRankingDemoNome(nome: string): boolean {
  const n = stripAccentsLower(nome);
  if (!n) return false;
  return RANKING_DEMO_NAME_DENYLIST.some((d) => stripAccentsLower(d) === n);
}

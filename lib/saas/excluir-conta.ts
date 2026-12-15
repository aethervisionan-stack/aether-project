export const CONFIRMACAO_EXCLUSAO = "EXCLUIR";

export type Titular = {
  id: string;
  email: string;
};

export type SiteTitular = {
  id: string;
  nome_empresa?: string | null;
  owner_id?: string | null;
  owner_email?: string | null;
  conteudo_json?: unknown;
};

export function confirmacaoValida(value: unknown): boolean {
  return String(value || "").trim() === CONFIRMACAO_EXCLUSAO;
}

function jsonOwner(raw: unknown): { id: string; email: string } {
  if (!raw || typeof raw !== "object") return { id: "", email: "" };
  const row = raw as { owner_id?: unknown; owner_email?: unknown };
  return {
    id: String(row.owner_id || "").trim(),
    email: String(row.owner_email || "").trim().toLowerCase(),
  };
}

/** A loja sai só se o id do Google é o dono, ou se o e-mail confere e não há outro dono. */
export function siteDoTitular(site: SiteTitular, titular: Titular): boolean {
  const email = titular.email.trim().toLowerCase();
  const embedded = jsonOwner(site.conteudo_json);
  const ownerId = String(site.owner_id || embedded.id || "").trim();
  const ownerEmail = String(site.owner_email || embedded.email || "")
    .trim()
    .toLowerCase();
  if (ownerId && ownerId === titular.id) return true;
  if (email && ownerEmail === email && (!ownerId || ownerId === titular.id)) {
    return true;
  }
  return false;
}

export function erroDeTabelaAusente(message: string): boolean {
  return /does not exist|schema cache|42P01|PGRST204|Could not find the table/i.test(
    message,
  );
}

export function linkWhatsappFundador(input: {
  email: string;
  lojas: string[];
  motivo: string;
}): string {
  const nomes = input.lojas.map((nome) => nome.trim()).filter(Boolean);
  const texto = [
    "Olá, quero falar antes de excluir minha conta MYN.",
    `E-mail: ${input.email || "não informado"}`,
    `Loja: ${nomes.length ? nomes.join(", ") : "sem loja vinculada"}`,
    `Motivo: ${input.motivo.trim() || "não informado"}`,
  ].join("\n");
  return `https://wa.me/5514991997866?text=${encodeURIComponent(texto)}`;
}

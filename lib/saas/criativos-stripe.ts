import {
  PACOTES_CRIATIVOS,
  creditCriativosSession,
  pacoteFromCreditos,
} from "@/lib/saas/criativos-creditos";

export async function creditCheckoutSession(session: {
  id: string;
  payment_status?: string | null;
  status?: string | null;
  amount_total?: number | null;
  metadata?: Record<string, string> | null;
}) {
  if (String(session.metadata?.tipo || "") !== "creditos_criativos") {
    return { ok: false as const, status: 400, error: "Sessão sem créditos de criativos." };
  }
  const paid =
    session.payment_status === "paid" ||
    session.payment_status === "no_payment_required" ||
    session.status === "complete";
  if (!paid) {
    return { ok: false as const, status: 402, error: "Pagamento ainda não confirmado." };
  }
  const pacote = pacoteFromCreditos(session.metadata?.creditos);
  if (!pacote) {
    return { ok: false as const, status: 400, error: "Pacote inválido." };
  }
  const expected = PACOTES_CRIATIVOS[pacote];
  if (session.amount_total != null && session.amount_total !== expected) {
    return { ok: false as const, status: 400, error: "Valor da sessão não confere." };
  }
  const userId = String(session.metadata?.user_id || "").trim();
  const afiliadoId = String(session.metadata?.afiliado_id || "").trim();
  if (!userId || !afiliadoId) {
    return { ok: false as const, status: 400, error: "Sessão sem afiliado." };
  }
  const wallet = await creditCriativosSession({
    userId,
    afiliadoId,
    sessionId: session.id,
    creditos: pacote,
  });
  return { ok: true as const, wallet };
}

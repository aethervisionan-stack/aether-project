import { NextResponse } from "next/server";
import { ensureAfiliadoForUser } from "@/lib/saas/afiliados-server";
import {
  PACOTES_CRIATIVOS,
  pacoteFromCreditos,
  readCriativosWallet,
  type PacoteCriativos,
} from "@/lib/saas/criativos-creditos";
import { creditCheckoutSession } from "@/lib/saas/criativos-stripe";
import { appBaseUrl, getStripe } from "@/lib/saas/stripe";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

async function afiliadoDaSessao() {
  const user = await getSupabaseAuthUser();
  if (!user) return null;
  const { afiliado } = await ensureAfiliadoForUser({
    userId: user.id,
    email: user.email || "",
  });
  return {
    userId: user.id,
    email: String(user.email || "").trim().toLowerCase(),
    afiliadoId: afiliado.id,
  };
}

export async function POST(request: Request) {
  try {
    const auth = await afiliadoDaSessao();
    if (!auth) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const body = (await request.json().catch(() => ({}))) as {
      pacote?: number | string;
      session_id?: string;
      sessionId?: string;
    };
    const sessionId = String(body.session_id || body.sessionId || "").trim();
    if (sessionId) {
      const stripe = getStripe();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (String(session.metadata?.user_id || "") !== auth.userId) {
        return NextResponse.json({ error: "Essa compra é de outra conta." }, { status: 403 });
      }
      const result = await creditCheckoutSession(session);
      if (!result.ok) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json({ ok: true, ...result.wallet });
    }

    const pacote = pacoteFromCreditos(body.pacote);
    if (!pacote) {
      return NextResponse.json(
        { error: "Escolha o pacote de 5 artes (R$ 10) ou 10 artes (R$ 20)." },
        { status: 400 },
      );
    }
    const stripe = getStripe();
    const base = appBaseUrl(request);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      locale: "pt-BR",
      customer_email: auth.email || undefined,
      client_reference_id: auth.afiliadoId,
      success_url: `${base}/parceiros?creditos_ok=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/parceiros?creditos_ok=0`,
      metadata: {
        tipo: "creditos_criativos",
        user_id: auth.userId,
        afiliado_id: auth.afiliadoId,
        creditos: String(pacote),
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "brl",
            unit_amount: PACOTES_CRIATIVOS[pacote as PacoteCriativos],
            product_data: {
              name: `${pacote} artes 4K com IA · M Y N`,
              description: `R$ 2,00 por imagem · ${pacote} créditos de geração`,
            },
          },
        },
      ],
    });
    return NextResponse.json({ url: session.url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Não foi possível abrir a recarga." },
      { status: 500 },
    );
  }
}

export async function GET() {
  try {
    const auth = await afiliadoDaSessao();
    if (!auth) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }
    const wallet = await readCriativosWallet(auth.userId, auth.afiliadoId);
    return NextResponse.json(wallet);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Não foi possível ler os créditos." },
      { status: 500 },
    );
  }
}

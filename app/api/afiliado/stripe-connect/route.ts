import { NextResponse } from "next/server";
import { afiliadoDoUsuario, guardarStripeAfiliado } from "@/lib/saas/estudio-loja";
import {
  appBaseUrl,
  createConnectExpressAccount,
  createConnectOnboardingLink,
} from "@/lib/saas/stripe";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getSupabaseAuthUser();
  if (!user?.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const afiliado = await afiliadoDoUsuario(user.id, user.email);
  const base = appBaseUrl(request);
  const returnUrl = `${base}/afiliados?aba=criar-ia`;
  try {
    if (afiliado.stripeAccountId) {
      const link = await createConnectOnboardingLink(afiliado.stripeAccountId, {
        refreshUrl: returnUrl,
        returnUrl,
      });
      return NextResponse.json({ ok: true, url: link.url });
    }
    const created = await createConnectExpressAccount(
      {
        email: afiliado.email || user.email,
        businessName: "Parceiro M Y N",
        siteId: afiliado.id,
      },
      { refreshUrl: returnUrl, returnUrl },
    );
    await guardarStripeAfiliado(afiliado.id, created.accountId);
    return NextResponse.json({
      ok: true,
      url: created.onboardingUrl,
      simulado: created.simulated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Falha ao conectar o Stripe.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

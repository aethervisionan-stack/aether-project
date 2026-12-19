import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export async function resolveOwnerSiteId(
  requestedId?: string,
): Promise<{ siteId: string } | { error: string; status: number }> {
  const supabase = getSupabaseAdmin();
  const want = String(requestedId || "").trim();

  try {
    const auth = await createSupabaseServerClient();
    const { data: userData } = await auth.auth.getUser();
    const user = userData.user;
    if (user && want) {
      const { data } = await supabase
        .from("sites")
        .select("id, owner_id, owner_email, conteudo_json")
        .eq("id", want)
        .maybeSingle();
      if (!data) return { error: "Loja não encontrada.", status: 404 };
      const content = withContentDefaults(
        data.conteudo_json as Partial<ConteudoSite>,
        {},
      );
      const email = String(user.email || "").toLowerCase();
      const owns =
        String(data.owner_id || "") === user.id ||
        content.owner_id === user.id ||
        (email &&
          (String(data.owner_email || "").toLowerCase() === email ||
            content.owner_email.toLowerCase() === email));
      if (!owns) return { error: "Sem permissão nesta loja.", status: 403 };
      return { siteId: String(data.id) };
    }
  } catch {
    /* cookie do painel abaixo */
  }

  const session = await readPainelSessionFromCookies();
  if (session?.siteId) {
    if (want && want !== session.siteId) {
      return { error: "Sem permissão nesta loja.", status: 403 };
    }
    return { siteId: session.siteId };
  }

  return { error: "Não autenticado.", status: 401 };
}

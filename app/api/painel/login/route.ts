import { NextResponse } from "next/server";
import {
  codesMatch,
  normalizeWhatsappDigits,
} from "@/lib/saas/access-code";
import { toComBrDomain } from "@/lib/saas/domain";
import {
  encodePainelSession,
  PAINEL_COOKIE,
  painelCookieOptions,
} from "@/lib/saas/painel-session";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";
import { enforceIpRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";

type Body = {
  dominio?: string;
  whatsapp?: string;
  codigo?: string;
  demo?: boolean;
};

function publicSite(row: Record<string, unknown>) {
  const conteudo = withContentDefaults(
    row.conteudo_json as Partial<ConteudoSite>,
    { cidade: String(row.cidade || "") },
  );
  return {
    id: String(row.id),
    nome_empresa: String(row.nome_empresa || ""),
    dominio: String(row.dominio || ""),
    whatsapp: String(row.whatsapp || ""),
    cidade: String(row.cidade || ""),
    estilo: row.estilo,
    imagens_urls: Array.isArray(row.imagens_urls) ? row.imagens_urls : [],
    status_pagamento: String(row.status_pagamento || ""),
    conteudo_json: {
      ...conteudo,
      // Never echo access code to logged-in client unnecessarily — still needed
      // for owner awareness in demo; keep it for gerenciar "código" reminder.
      codigo_acesso: conteudo.codigo_acesso,
    },
  };
}

export async function POST(request: Request) {
  try {
    const limited = enforceIpRateLimit(request, "painel-login", {
      limit: 12,
      windowMs: 60_000,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => ({}))) as Body;
    const supabase = getSupabaseAdmin();

    if (body.demo) {
      const { data: demoList, error } = await supabase
        .from("sites")
        .select("*")
        .eq("status_pagamento", "ativo")
        .limit(20);
      const demoRow = (demoList || [])[0] || null;

      if (error || !demoRow) {
        return NextResponse.json(
          {
            error:
              "Nenhum site ativo para demonstração. Publique um site na prévia primeiro.",
          },
          { status: 404 },
        );
      }

      const token = encodePainelSession(String(demoRow.id));
      const res = NextResponse.json({
        ok: true,
        demo: true,
        site: publicSite(demoRow as Record<string, unknown>),
        redirect: "/painel/gerenciar",
      });
      res.cookies.set(PAINEL_COOKIE, token, painelCookieOptions());
      return res;
    }

    const codigo = String(body.codigo || "").trim();
    const dominio = toComBrDomain(String(body.dominio || ""));
    const waDigits = normalizeWhatsappDigits(String(body.whatsapp || ""));

    if (!codigo || codigo.replace(/\D+/g, "").length !== 6) {
      return NextResponse.json(
        { error: "Informe o código de acesso de 6 dígitos." },
        { status: 400 },
      );
    }
    if (!dominio && !waDigits) {
      return NextResponse.json(
        { error: "Informe o domínio .com.br ou o WhatsApp cadastrado." },
        { status: 400 },
      );
    }

    let row: Record<string, unknown> | null = null;

    if (dominio) {
      const { data } = await supabase
        .from("sites")
        .select("*")
        .eq("dominio", dominio)
        .eq("status_pagamento", "ativo")
        .maybeSingle();
      row = (data as Record<string, unknown>) || null;
    }

    if (!row && waDigits) {
      const { data: list } = await supabase
        .from("sites")
        .select("*")
        .eq("status_pagamento", "ativo")
        .limit(80);
      row =
        (list || []).find((s) =>
          normalizeWhatsappDigits(String(s.whatsapp || "")).endsWith(
            waDigits.slice(-11),
          ),
        ) || null;
    }

    if (!row) {
      return NextResponse.json(
        {
          error:
            "Não encontramos um site ativo com esses dados. Confira domínio/WhatsApp.",
        },
        { status: 404 },
      );
    }

    const conteudo = withContentDefaults(
      row.conteudo_json as Partial<ConteudoSite>,
      {
        cidade: String(row.cidade || ""),
      },
    );

    if (!codesMatch(conteudo.codigo_acesso, codigo)) {
      return NextResponse.json(
        { error: "Código de acesso incorreto." },
        { status: 401 },
      );
    }

    const token = encodePainelSession(String(row.id));
    const res = NextResponse.json({
      ok: true,
      demo: false,
      site: publicSite(row),
      redirect: "/painel/gerenciar",
    });
    res.cookies.set(PAINEL_COOKIE, token, painelCookieOptions());
    return res;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao entrar no painel.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

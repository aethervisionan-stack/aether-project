import { NextResponse } from "next/server";
import {
  displayNomeAfiliado,
  normalizeAfiliadoCodigo,
  resolveVipNivel,
  type VipNivelId,
} from "@/lib/saas/afiliados";
import {
  enrichChatAutores,
  ensureAfiliadoForUser,
  listClientesDoAfiliado,
} from "@/lib/saas/afiliados-server";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { getSupabaseAuthUser } from "@/lib/saas/supabase-server";
import { SITE_URL } from "@/lib/site";

export const runtime = "nodejs";

const MAX_MENSAGEM = 400;
const CHAT_LIMIT = 60;

type ChatRow = {
  id: string;
  user_id: string;
  afiliado_codigo: string;
  autor_nome: string;
  nivel_vip: number;
  mensagem: string;
  destaque_venda: boolean;
  created_at: string;
  avatar_url?: string;
  nome?: string;
  sobrenome?: string;
  vendas_ativadas?: number;
};

function isMissingRelation(err: { message?: string; code?: string } | null) {
  if (!err) return false;
  const msg = String(err.message || "").toLowerCase();
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table") ||
    msg.includes("schema cache")
  );
}

function allowedHostnames(): Set<string> {
  const hosts = new Set<string>();
  try {
    hosts.add(new URL(SITE_URL).hostname.toLowerCase());
  } catch {
    hosts.add("vitrine.app");
  }
  hosts.add("localhost");
  hosts.add("127.0.0.1");
  return hosts;
}

/** Block external http(s) links unless same SaaS domain (or localhost). */
function mensagemTemLinkExterno(mensagem: string): boolean {
  const allowed = allowedHostnames();
  const re = /https?:\/\/[^\s<>"')\]]+/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(mensagem)) !== null) {
    const raw = match[0].replace(/[.,;:!?)]+$/, "");
    try {
      const url = new URL(raw);
      if (!allowed.has(url.hostname.toLowerCase())) {
        return true;
      }
    } catch {
      return true;
    }
  }
  return false;
}

function mapChatRow(row: Record<string, unknown>): ChatRow {
  const nivel = Math.min(
    7,
    Math.max(1, Math.round(Number(row.nivel_vip) || 1)),
  ) as VipNivelId;
  return {
    id: String(row.id),
    user_id: String(row.user_id || ""),
    afiliado_codigo: normalizeAfiliadoCodigo(row.afiliado_codigo),
    autor_nome: String(row.autor_nome || "Parceiro").trim() || "Parceiro",
    nivel_vip: nivel,
    mensagem: String(row.mensagem || ""),
    destaque_venda: Boolean(row.destaque_venda),
    created_at: row.created_at
      ? String(row.created_at)
      : new Date().toISOString(),
  };
}

/** GET — last 60 messages, oldest → newest, with live profile enrichment. */
export async function GET() {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("afiliados_chat_mensagens")
      .select(
        "id, user_id, afiliado_codigo, autor_nome, nivel_vip, mensagem, destaque_venda, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(CHAT_LIMIT);

    if (error) {
      if (isMissingRelation(error)) {
        return NextResponse.json({
          mensagens: [] as ChatRow[],
          tableReady: false,
          warning:
            "Tabela afiliados_chat_mensagens ainda não existe. Aplique a migration 20260326_afiliados_chat.sql no Supabase.",
        });
      }
      throw new Error(error.message || "Falha ao carregar o chat.");
    }

    const newestFirst = (data || []).map((row) =>
      mapChatRow(row as Record<string, unknown>),
    );
    const mensagens = [...newestFirst].reverse();

    const profiles = await enrichChatAutores(
      mensagens.map((m) => m.user_id),
    );

    const enriched = mensagens.map((m) => {
      const p = profiles.get(m.user_id);
      if (!p) {
        return {
          ...m,
          nome: m.autor_nome,
          sobrenome: "",
          avatar_url: "",
          vendas_ativadas: 0,
        };
      }
      const full = displayNomeAfiliado(
        {
          nome: p.nome,
          sobrenome: p.sobrenome,
          codigo: p.codigo,
          email: "",
        },
        m.autor_nome,
      );
      return {
        ...m,
        autor_nome: full,
        nome: p.nome || m.autor_nome,
        sobrenome: p.sobrenome || "",
        avatar_url: p.avatar_url || "",
        nivel_vip: p.nivel_vip || m.nivel_vip,
        vendas_ativadas: p.vendas_ativadas,
      };
    });

    return NextResponse.json({ mensagens: enriched, tableReady: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao carregar o chat.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST — auth required; max 400 chars; VIP level from vendas; no external links. */
export async function POST(request: Request) {
  try {
    const user = await getSupabaseAuthUser();
    if (!user) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      afiliado_codigo?: string;
      autor_nome?: string;
      mensagem?: string;
      destaque_venda?: boolean;
    };

    const meta = (user.user_metadata || {}) as Record<string, unknown>;
    const metaNome = String(
      meta.nome || meta.full_name || meta.name || "",
    ).trim();

    const { afiliado, tableReady, warning } = await ensureAfiliadoForUser({
      userId: user.id,
      email: user.email || "",
      nome: metaNome,
      whatsapp: String(meta.whatsapp || meta.phone || "").trim(),
    });

    if (!tableReady) {
      return NextResponse.json(
        {
          error:
            warning ||
            "Cadastro de afiliado indisponível. Tente novamente em instantes.",
        },
        { status: 503 },
      );
    }

    const mensagem = String(body.mensagem || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!mensagem) {
      return NextResponse.json(
        { error: "Escreva uma mensagem." },
        { status: 400 },
      );
    }
    if (mensagem.length > MAX_MENSAGEM) {
      return NextResponse.json(
        { error: `Mensagem limitada a ${MAX_MENSAGEM} caracteres.` },
        { status: 400 },
      );
    }
    if (mensagemTemLinkExterno(mensagem)) {
      return NextResponse.json(
        {
          error:
            "Links externos não são permitidos. Use apenas links do domínio Vitrine.",
        },
        { status: 400 },
      );
    }

    const profileName = displayNomeAfiliado(afiliado, "");
    const autor_nome =
      profileName ||
      String(body.autor_nome || "").trim() ||
      metaNome ||
      (user.email || "").split("@")[0] ||
      "Parceiro";

    const codigoBody = normalizeAfiliadoCodigo(body.afiliado_codigo || "");
    const afiliado_codigo =
      codigoBody && codigoBody === afiliado.codigo
        ? codigoBody
        : afiliado.codigo;

    const clientes = await listClientesDoAfiliado(afiliado.codigo);
    const vendasAtivadas = clientes.filter(
      (c) => c.status_pagamento === "ativo",
    ).length;
    const nivel_vip = resolveVipNivel(vendasAtivadas).id;
    const destaque_venda = Boolean(body.destaque_venda);

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("afiliados_chat_mensagens")
      .insert({
        user_id: user.id,
        afiliado_codigo,
        autor_nome: autor_nome.slice(0, 80),
        nivel_vip,
        mensagem,
        destaque_venda,
      })
      .select(
        "id, user_id, afiliado_codigo, autor_nome, nivel_vip, mensagem, destaque_venda, created_at",
      )
      .single();

    if (error) {
      if (isMissingRelation(error)) {
        return NextResponse.json(
          {
            error:
              "Tabela afiliados_chat_mensagens ainda não existe. Aplique a migration 20260326_afiliados_chat.sql no Supabase.",
          },
          { status: 503 },
        );
      }
      throw new Error(error.message || "Falha ao enviar mensagem.");
    }

    const mapped = mapChatRow((data || {}) as Record<string, unknown>);
    return NextResponse.json({
      ok: true,
      mensagem: {
        ...mapped,
        nome: afiliado.nome || mapped.autor_nome,
        sobrenome: afiliado.sobrenome || "",
        avatar_url: afiliado.avatar_url || "",
        vendas_ativadas: vendasAtivadas,
        nivel_vip,
        autor_nome,
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao enviar mensagem.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

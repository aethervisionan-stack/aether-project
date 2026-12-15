import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import {
  confirmacaoValida,
  erroDeTabelaAusente,
  siteDoTitular,
  type SiteTitular,
  type Titular,
} from "@/lib/saas/excluir-conta";
import { SITE_IMAGES_BUCKET } from "@/lib/saas/site-images";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SITE_FIELDS = "id, nome_empresa, owner_id, owner_email, conteudo_json";

async function usuarioDaSessao(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) return null;
  return data.user;
}

function titularDe(user: User): Titular {
  return {
    id: user.id,
    email: String(user.email || "").trim().toLowerCase(),
  };
}

async function buscarSites(
  supabase: SupabaseClient,
  column: string,
  value: string,
): Promise<SiteTitular[]> {
  const query =
    column === "conteudo_owner_id"
      ? supabase
          .from("sites")
          .select(SITE_FIELDS)
          .eq("conteudo_json->>owner_id", value)
      : column === "conteudo_owner_email"
        ? supabase
            .from("sites")
            .select(SITE_FIELDS)
            .ilike("conteudo_json->>owner_email", value)
        : column === "owner_email"
          ? supabase.from("sites").select(SITE_FIELDS).ilike(column, value)
          : supabase.from("sites").select(SITE_FIELDS).eq(column, value);
  const { data, error } = await query.limit(100);
  if (error) {
    if (erroDeTabelaAusente(error.message)) return [];
    throw new Error(error.message);
  }
  return (data || []) as SiteTitular[];
}

async function lojasDoTitular(
  supabase: SupabaseClient,
  titular: Titular,
): Promise<SiteTitular[]> {
  const lotes = await Promise.all([
    buscarSites(supabase, "owner_id", titular.id),
    titular.email
      ? buscarSites(supabase, "owner_email", titular.email)
      : Promise.resolve([]),
    buscarSites(supabase, "conteudo_owner_id", titular.id),
    titular.email
      ? buscarSites(supabase, "conteudo_owner_email", titular.email)
      : Promise.resolve([]),
  ]);
  const map = new Map<string, SiteTitular>();
  for (const site of lotes.flat()) {
    if (!site?.id || !siteDoTitular(site, titular)) continue;
    map.set(String(site.id), site);
  }
  return [...map.values()];
}

async function apagar(
  supabase: SupabaseClient,
  table: string,
  column: string,
  values: string[],
): Promise<void> {
  const ids = [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))];
  if (!ids.length) return;
  const { error } = await supabase.from(table).delete().in(column, ids);
  if (error && !erroDeTabelaAusente(error.message)) {
    throw new Error(error.message);
  }
}

async function apagarIgual(
  supabase: SupabaseClient,
  table: string,
  column: string,
  value: string,
): Promise<void> {
  if (!value) return;
  const { error } = await supabase.from(table).delete().eq(column, value);
  if (error && !erroDeTabelaAusente(error.message)) {
    throw new Error(error.message);
  }
}

async function esvaziarPasta(
  supabase: SupabaseClient,
  prefix: string,
  depth = 0,
): Promise<void> {
  if (!prefix || depth > 5) return;
  const { data, error } = await supabase.storage
    .from(SITE_IMAGES_BUCKET)
    .list(prefix, { limit: 100 });
  if (error || !data?.length) return;
  const arquivos: string[] = [];
  for (const item of data) {
    const path = `${prefix}/${item.name}`;
    if (item.metadata) arquivos.push(path);
    else await esvaziarPasta(supabase, path, depth + 1);
  }
  if (arquivos.length) {
    await supabase.storage.from(SITE_IMAGES_BUCKET).remove(arquivos);
  }
}

async function codigoDoParceiro(
  supabase: SupabaseClient,
  titular: Titular,
): Promise<string> {
  const { data, error } = await supabase
    .from("afiliados")
    .select("codigo")
    .eq("user_id", titular.id)
    .maybeSingle();
  if (error || !data) return "";
  return String((data as { codigo?: string }).codigo || "").trim();
}

async function excluirDados(titular: Titular): Promise<string[]> {
  const supabase = getSupabaseAdmin();
  const lojas = await lojasDoTitular(supabase, titular);
  const siteIds = lojas.map((loja) => String(loja.id));
  const codigo = await codigoDoParceiro(supabase, titular);

  if (codigo) {
    await apagarIgual(supabase, "partner_commissions", "ref_code", codigo);
  }
  await apagar(supabase, "partner_commissions", "site_id", siteIds);
  await apagar(supabase, "loja_whatsapp_conexoes", "site_id", siteIds);
  await apagar(supabase, "loja_pedidos", "site_id", siteIds);
  await apagar(supabase, "loja_pedido_status", "site_id", siteIds);
  await apagarIgual(supabase, "afiliado_saques", "user_id", titular.id);
  await apagarIgual(supabase, "afiliados_chat_mensagens", "user_id", titular.id);
  await apagarIgual(supabase, "historico_afiliados", "user_id", titular.id);
  await apagarIgual(supabase, "afiliados", "user_id", titular.id);
  await apagar(supabase, "sites", "id", siteIds);

  await esvaziarPasta(supabase, titular.id).catch(() => undefined);
  await esvaziarPasta(supabase, `afiliados/${titular.id}`).catch(() => undefined);
  for (const siteId of siteIds) {
    await esvaziarPasta(supabase, `uploads/${siteId}`).catch(() => undefined);
  }

  return lojas.map((loja) => String(loja.nome_empresa || "Loja"));
}

export async function GET() {
  try {
    const user = await usuarioDaSessao();
    if (!user) {
      return NextResponse.json({ error: "Entre com o Google para continuar." }, { status: 401 });
    }
    const titular = titularDe(user);
    const lojas = await lojasDoTitular(getSupabaseAdmin(), titular);
    return NextResponse.json({
      email: titular.email,
      lojas: lojas.map((loja) => ({
        id: String(loja.id),
        nome: String(loja.nome_empresa || "Loja"),
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Não foi possível listar as lojas.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await usuarioDaSessao();
    if (!user) {
      return NextResponse.json({ error: "Entre com o Google para continuar." }, { status: 401 });
    }
    const body = (await request.json().catch(() => ({}))) as {
      confirmacao?: string;
    };
    if (!confirmacaoValida(body.confirmacao)) {
      return NextResponse.json(
        { error: "Digite EXCLUIR para confirmar a exclusão permanente." },
        { status: 400 },
      );
    }

    const titular = titularDe(user);
    const lojas = await excluirDados(titular);

    const session = await createSupabaseServerClient();
    await session.auth.signOut();

    const { error } = await getSupabaseAdmin().auth.admin.deleteUser(titular.id);
    if (error && !/not found/i.test(error.message)) {
      return NextResponse.json(
        {
          error:
            "Os dados da loja foram removidos, mas o login não pôde ser encerrado. Fale com o fundador no WhatsApp.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      mensagem: "Exclusão concluída. Sua conta, suas lojas e seus dados foram removidos.",
      lojas,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Não foi possível excluir a conta.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

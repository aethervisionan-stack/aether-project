import { randomUUID } from "node:crypto";
import { activateSiteAfterPayment } from "@/lib/saas/activate-site";
import { ensureAfiliadoForUser } from "@/lib/saas/afiliados-server";
import type { CatalogoProduto } from "@/lib/saas/commerce";
import {
  resolveDominioFqdn,
  sanitizeDomainSlug,
} from "@/lib/saas/domain";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults } from "@/lib/saas/types";

export const CLAUDE_MODELS = ["claude-sonnet-4-5", "claude-3-7-sonnet-latest"] as const;
export const CLAUDE_LIMITE_DIA = 30;
export const IMPLANTACAO_MIN = 150;
export const IMPLANTACAO_PADRAO = 300;
export const MENSALIDADE = 70;

export type VitrineProduto = {
  nome: string;
  preco: number;
  descricao: string;
};

export type VitrineCategoria = {
  nome: string;
  produtos: VitrineProduto[];
};

export type DadosVitrine = {
  nome: string;
  nicho: string;
  headline: string;
  sobre: string;
  tema: { primaria: string; secundaria: string; fundo: string };
  capa: string;
  categorias: VitrineCategoria[];
};

export type LojaRascunho = {
  id: string;
  afiliado_id: string;
  status: "rascunho" | "aguardando_pagamento" | "ativa";
  valor_implantacao: number;
  tipo_dominio: "subdominio" | "proprio";
  subdominio: string;
  dominio_proprio: string;
  whatsapp_loja: string;
  chave_pix: string;
  stripe_subscription_id: string;
  stripe_customer_id: string;
  dados_vitrine: DadosVitrine;
  site_id: string | null;
};

const VAZIA: DadosVitrine = {
  nome: "",
  nicho: "",
  headline: "",
  sobre: "",
  tema: { primaria: "#18181B", secundaria: "#D4AF37", fundo: "#FAFAFA" },
  capa: "",
  categorias: [],
};

export function normalizarVitrine(raw: unknown, nichoFallback: string): DadosVitrine {
  const row = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const temaRaw = row.tema && typeof row.tema === "object" ? (row.tema as Record<string, unknown>) : {};
  const categoriasRaw = Array.isArray(row.categorias) ? row.categorias : [];
  const categorias: VitrineCategoria[] = [];
  for (const cat of categoriasRaw) {
    if (!cat || typeof cat !== "object") continue;
    const c = cat as Record<string, unknown>;
    const nome = String(c.nome || "").trim();
    if (!nome) continue;
    const produtos: VitrineProduto[] = [];
    const lista = Array.isArray(c.produtos) ? c.produtos : [];
    for (const item of lista) {
      if (!item || typeof item !== "object") continue;
      const p = item as Record<string, unknown>;
      const nomeItem = String(p.nome || "").trim();
      if (nomeItem.length < 2) continue;
      const preco = Number(String(p.preco ?? "").replace(",", "."));
      produtos.push({
        nome: nomeItem.slice(0, 120),
        preco: Number.isFinite(preco) && preco >= 0 ? Math.round(preco * 100) / 100 : 0,
        descricao: String(p.descricao || "").trim().slice(0, 400),
      });
    }
    if (produtos.length) categorias.push({ nome: nome.slice(0, 80), produtos });
  }
  return {
    nome: String(row.nome || "").trim().slice(0, 120),
    nicho: String(row.nicho || nichoFallback || "").trim().slice(0, 80),
    headline: String(row.headline || "").trim().slice(0, 180),
    sobre: String(row.sobre || "").trim().slice(0, 800),
    tema: {
      primaria: hex(temaRaw.primaria, "#18181B"),
      secundaria: hex(temaRaw.secundaria, "#D4AF37"),
      fundo: hex(temaRaw.fundo, "#FAFAFA"),
    },
    capa: String(row.capa || "").trim().slice(0, 400),
    categorias,
  };
}

function hex(value: unknown, fallback: string): string {
  const raw = String(value || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : fallback;
}

export function extrairJsonObjeto(text: string): unknown {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("O Claude não devolveu a vitrine em JSON.");
  return JSON.parse(match[0]) as unknown;
}

function inicioDoDiaSP(): string {
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${day}T00:00:00-03:00`).toISOString();
}

export async function contarClaudeHoje(afiliadoId: string): Promise<number> {
  const supabase = getSupabaseAdmin();
  const { count, error } = await supabase
    .from("loja_claude_uso")
    .select("id", { count: "exact", head: true })
    .eq("afiliado_id", afiliadoId)
    .gte("created_at", inicioDoDiaSP());
  if (error) return 0;
  return count || 0;
}

export async function registrarClaudeUso(afiliadoId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await supabase.from("loja_claude_uso").insert({ afiliado_id: afiliadoId });
}

function mapRascunho(row: Record<string, unknown>): LojaRascunho {
  const status = String(row.status || "rascunho");
  const tipo = String(row.tipo_dominio || "subdominio");
  return {
    id: String(row.id),
    afiliado_id: String(row.afiliado_id || ""),
    status: status === "ativa" || status === "aguardando_pagamento" ? status : "rascunho",
    valor_implantacao: Number(row.valor_implantacao) || IMPLANTACAO_PADRAO,
    tipo_dominio: tipo === "proprio" ? "proprio" : "subdominio",
    subdominio: String(row.subdominio || ""),
    dominio_proprio: String(row.dominio_proprio || ""),
    whatsapp_loja: String(row.whatsapp_loja || ""),
    chave_pix: String(row.chave_pix || ""),
    stripe_subscription_id: String(row.stripe_subscription_id || ""),
    stripe_customer_id: String(row.stripe_customer_id || ""),
    dados_vitrine: normalizarVitrine(row.dados_vitrine, ""),
    site_id: row.site_id ? String(row.site_id) : null,
  };
}

export async function lerRascunho(id: string): Promise<LojaRascunho | null> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("lojas_rascunho")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return mapRascunho(data as Record<string, unknown>);
}

export async function salvarRascunho(opts: {
  id?: string;
  afiliadoId: string;
  valor: number;
  nicho: string;
  vitrine?: DadosVitrine;
}): Promise<LojaRascunho> {
  const supabase = getSupabaseAdmin();
  const valor = Math.max(IMPLANTACAO_MIN, Math.round(opts.valor * 100) / 100);
  const patch = {
    afiliado_id: opts.afiliadoId,
    valor_implantacao: valor,
    dados_vitrine: opts.vitrine || { ...VAZIA, nicho: opts.nicho },
    updated_at: new Date().toISOString(),
  };
  if (opts.id) {
    const { data, error } = await supabase
      .from("lojas_rascunho")
      .update(patch)
      .eq("id", opts.id)
      .eq("afiliado_id", opts.afiliadoId)
      .select("*")
      .single();
    if (error || !data) throw new Error(error?.message || "Não foi possível salvar o rascunho.");
    return mapRascunho(data as Record<string, unknown>);
  }
  const { data, error } = await supabase
    .from("lojas_rascunho")
    .insert({ ...patch, status: "rascunho" })
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "Não foi possível criar o rascunho.");
  return mapRascunho(data as Record<string, unknown>);
}

export async function chamarClaude(opts: {
  nicho: string;
  texto: string;
  imagens: Array<{ mediaType: string; data: string }>;
}): Promise<DadosVitrine> {
  const key = String(process.env.ANTHROPIC_API_KEY || "").trim();
  if (!key) throw new Error("ANTHROPIC_API_KEY não está configurada no servidor.");
  const content: Array<Record<string, unknown>> = [];
  for (const image of opts.imagens.slice(0, 4)) {
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: image.mediaType,
        data: image.data,
      },
    });
  }
  content.push({
    type: "text",
    text: `Nicho: ${opts.nicho || "loja local"}.
Pedido do afiliado: ${opts.texto || "Monte a vitrine a partir das imagens."}

Analise as fotos do cardápio. Extraia todos os itens, preços e categorias.
Gere descrições curtas e persuasivas em português.
Responda APENAS um JSON neste formato, sem markdown:
{"nome":"","nicho":"","headline":"","sobre":"","tema":{"primaria":"#18181B","secundaria":"#D4AF37","fundo":"#FAFAFA"},"capa":"descrição da capa 4K","categorias":[{"nome":"","produtos":[{"nome":"","preco":0,"descricao":""}]}]}`,
  });

  let lastError = "Falha ao falar com o Claude.";
  for (const model of CLAUDE_MODELS) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        messages: [{ role: "user", content }],
      }),
    });
    const raw = await res.text();
    if (!res.ok) {
      const safe = raw.replace(/sk-ant-[A-Za-z0-9_-]+/g, "[chave]").slice(0, 300);
      console.error("[Estúdio IA]", model, res.status, safe);
      lastError =
        res.status === 429
          ? "A cota do Claude do Admin estourou agora. Tente de novo em alguns minutos."
          : "O Claude não conseguiu montar a vitrine.";
      if (res.status === 404 || /not_found|model/i.test(safe)) continue;
      throw new Error(lastError);
    }
    const payload = JSON.parse(raw) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const text = (payload.content || [])
      .filter((part) => part.type === "text")
      .map((part) => part.text || "")
      .join("\n");
    return normalizarVitrine(extrairJsonObjeto(text), opts.nicho);
  }
  throw new Error(lastError);
}

export async function afiliadoDoUsuario(userId: string, email?: string) {
  const { afiliado } = await ensureAfiliadoForUser({ userId, email });
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("afiliados")
    .select("stripe_account_id")
    .eq("id", afiliado.id)
    .maybeSingle();
  return {
    id: afiliado.id,
    email: afiliado.email || email || "",
    codigo: afiliado.codigo,
    stripeAccountId: String(
      (data as { stripe_account_id?: string } | null)?.stripe_account_id || "",
    ).trim(),
  };
}

export async function guardarStripeAfiliado(
  afiliadoId: string,
  accountId: string,
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from("afiliados")
    .update({ stripe_account_id: accountId, updated_at: new Date().toISOString() })
    .eq("id", afiliadoId);
  if (error) throw new Error("Não foi possível gravar a conta Stripe do afiliado.");
}

export async function publicarRascunhoPago(opts: {
  rascunhoId: string;
  subscriptionId: string;
  customerId: string;
}): Promise<{ siteId: string; dominio: string }> {
  const rascunho = await lerRascunho(opts.rascunhoId);
  if (!rascunho) throw new Error("Rascunho não encontrado.");
  if (rascunho.site_id && rascunho.status === "ativa") {
    return { siteId: rascunho.site_id, dominio: rascunho.subdominio || rascunho.dominio_proprio };
  }
  const vitrine = rascunho.dados_vitrine;
  const nome = vitrine.nome || "Minha Loja";
  const slugBase =
    sanitizeDomainSlug(rascunho.subdominio || nome) || `loja${randomUUID().slice(0, 4)}`;
  const tipo =
    rascunho.tipo_dominio === "proprio" ? "dominio_proprio" : "subdominio_gratis";
  const dominio =
    tipo === "dominio_proprio"
      ? resolveDominioFqdn(rascunho.dominio_proprio || slugBase, "dominio_proprio")
      : resolveDominioFqdn(slugBase, "subdominio_gratis");
  const catalogo: CatalogoProduto[] = vitrine.categorias.flatMap((cat) =>
    cat.produtos.map((produto) => ({
      id: randomUUID(),
      nome: produto.nome,
      descricao: produto.descricao,
      preco: produto.preco,
      categoria: cat.nome,
      destaque: false,
    })),
  );
  const conteudo = withContentDefaults(
    {
      headline: vitrine.headline || nome,
      subheadline: vitrine.sobre,
      corPrimaria: vitrine.tema.primaria,
      corSecundaria: vitrine.tema.secundaria,
      corFundo: vitrine.tema.fundo,
      catalogo,
      categoriasOrdem: vitrine.categorias.map((cat) => cat.nome),
      chavePix: rascunho.chave_pix,
      modoPrincipal: "loja",
      tipo_dominio: tipo,
      domain_type: tipo === "subdominio_gratis" ? "free" : "paid",
      setup_fee: rascunho.valor_implantacao,
      custom_monthly_price: MENSALIDADE,
      afiliado_id: rascunho.afiliado_id,
    },
    { cidade: "Brasil" },
  );
  const supabase = getSupabaseAdmin();
  const { data: site, error } = await supabase
    .from("sites")
    .insert({
      nome_empresa: nome,
      dominio,
      slug: sanitizeDomainSlug(slugBase),
      whatsapp: rascunho.whatsapp_loja || "5500000000000",
      cidade: "Brasil",
      estilo: "Moderno Escuro",
      conteudo_json: conteudo,
      imagens_urls: [],
      status_pagamento: "pendente",
    })
    .select("id")
    .single();
  if (error || !site) throw new Error(error?.message || "Não foi possível criar a loja.");
  const siteId = String((site as { id: string }).id);
  try {
    await activateSiteAfterPayment({
      siteId,
      dominio,
      tipo_dominio: tipo,
    });
  } catch (err) {
    console.error(
      "[Estúdio IA]",
      "ativação",
      err instanceof Error ? err.message.slice(0, 200) : "falha",
    );
  }
  await supabase
    .from("lojas_rascunho")
    .update({
      status: "ativa",
      site_id: siteId,
      subdominio: tipo === "subdominio_gratis" ? dominio : rascunho.subdominio,
      dominio_proprio: tipo === "dominio_proprio" ? dominio : rascunho.dominio_proprio,
      stripe_subscription_id: opts.subscriptionId,
      stripe_customer_id: opts.customerId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", rascunho.id);
  return { siteId, dominio };
}

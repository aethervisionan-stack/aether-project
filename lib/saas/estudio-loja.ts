import { randomUUID } from "node:crypto";
import { activateSiteAfterPayment } from "@/lib/saas/activate-site";
import { ensureAfiliadoForUser } from "@/lib/saas/afiliados-server";
import type { CatalogoProduto } from "@/lib/saas/commerce";
import {
  resolveDominioFqdn,
  sanitizeDomainSlug,
} from "@/lib/saas/domain";
import { listAffiliateGeminiModels } from "@/lib/saas/hunter-gemini-models";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { withContentDefaults } from "@/lib/saas/types";

export const ESTUDIO_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
] as const;
export const CLAUDE_HAIKU = "claude-haiku-4-5-20251001";
export const CLAUDE_LIMITE_DIA = 10;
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
  cidade: string;
  headline: string;
  sobre: string;
  tema: { primaria: string; secundaria: string; fundo: string };
  capa: string;
  categorias: VitrineCategoria[];
};

export type LojaRascunho = {
  id: string;
  afiliado_id: string;
  status: "rascunho" | "pronta_para_cliente" | "ativa";
  valor_implantacao: number;
  tipo_dominio: "subdominio" | "proprio";
  subdominio: string;
  dominio_proprio: string;
  whatsapp_loja: string;
  chave_pix: string;
  stripe_subscription_id: string;
  stripe_customer_id: string;
  dados_vitrine: DadosVitrine;
  refinamentos_claude_hoje: number;
  site_id: string | null;
};

const VAZIA: DadosVitrine = {
  nome: "",
  nicho: "",
  cidade: "",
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
    cidade: String(row.cidade || "").trim().slice(0, 80),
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
  if (!match) throw new Error("A resposta não veio em JSON.");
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

export function mensagemEstudio(err: unknown): string {
  const message = err instanceof Error ? err.message : "Falha no Estúdio IA.";
  if (/lojas_rascunho|loja_claude|schema cache|stripe_account_id|refinamentos_claude/i.test(message)) {
    return "Aplique supabase/migrations/20261214_estudio_afiliado_hibrido.sql no Supabase para abrir o Estúdio IA.";
  }
  return message;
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
  const { error } = await supabase.from("loja_claude_uso").insert({ afiliado_id: afiliadoId });
  if (error) throw new Error(error.message);
}

function mapRascunho(row: Record<string, unknown>): LojaRascunho {
  const statusBruto = String(row.status || "rascunho");
  const status =
    statusBruto === "ativa"
      ? "ativa"
      : statusBruto === "pronta_para_cliente" || statusBruto === "aguardando_pagamento"
        ? "pronta_para_cliente"
        : "rascunho";
  const tipo = String(row.tipo_dominio || "subdominio");
  return {
    id: String(row.id),
    afiliado_id: String(row.afiliado_id || ""),
    status,
    valor_implantacao: Number(row.valor_implantacao) || IMPLANTACAO_PADRAO,
    tipo_dominio: tipo === "proprio" ? "proprio" : "subdominio",
    subdominio: String(row.subdominio || ""),
    dominio_proprio: String(row.dominio_proprio || ""),
    whatsapp_loja: String(row.whatsapp_loja || ""),
    chave_pix: String(row.chave_pix || ""),
    stripe_subscription_id: String(row.stripe_subscription_id || ""),
    stripe_customer_id: String(row.stripe_customer_id || ""),
    dados_vitrine: normalizarVitrine(row.dados_vitrine, ""),
    refinamentos_claude_hoje: Number(row.refinamentos_claude_hoje) || 0,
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
    const atual = await lerRascunho(opts.id);
    if (atual?.status === "ativa") {
      throw new Error("Esta loja já foi publicada.");
    }
    const { data, error } = await supabase
      .from("lojas_rascunho")
      .update({ ...patch, status: "rascunho" })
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

const VITRINE_JSON =
  '{"nome":"","nicho":"","cidade":"","headline":"","sobre":"","tema":{"primaria":"#18181B","secundaria":"#D4AF37","fundo":"#FAFAFA"},"capa":"descrição da capa 4K","categorias":[{"nome":"","produtos":[{"nome":"","preco":0,"descricao":""}]}]}';

function redactSegredo(raw: string): string {
  return raw
    .replace(/AIza[A-Za-z0-9_-]+/g, "[chave]")
    .replace(/sk-ant-[A-Za-z0-9_-]+/g, "[chave]")
    .slice(0, 300);
}

function mensagemGemini(status: number): string {
  if (status === 400) return "O Google recusou a leitura. Confira a chave no AI Studio e tente de novo.";
  if (status === 403) return "Acesso negado. Gere uma nova chave em 'Create API key in new project' no Google AI Studio.";
  if (status === 429) return "Pausa rápida para respeitar o limite gratuito do Google. Aguarde alguns segundos e tente de novo.";
  return "Falha de conexão com o Gemini. Verifique a internet e tente novamente.";
}

async function modelosGeminiDaChave(apiKey: string): Promise<string[]> {
  const listed = await listAffiliateGeminiModels(apiKey);
  if (!listed.ok) {
    if (listed.status === 0) return [...ESTUDIO_GEMINI_MODELS];
    throw new Error(`${mensagemGemini(listed.status)} Motivo: ${listed.reason}`);
  }
  const chosen = ESTUDIO_GEMINI_MODELS.filter((id) => listed.models.includes(id));
  const extra = listed.models
    .filter((id) => /flash/i.test(id) && !chosen.includes(id as (typeof ESTUDIO_GEMINI_MODELS)[number]))
    .slice(0, 2);
  const models = [...chosen, ...extra];
  if (!models.length) {
    throw new Error(
      "Esta chave não tem um modelo Gemini gratuito para ler o cardápio. Crie a chave em um projeto novo no AI Studio.",
    );
  }
  return models;
}

export async function chamarGeminiVitrine(opts: {
  apiKey: string;
  nicho: string;
  cidade: string;
  texto: string;
  atual?: DadosVitrine | null;
  imagens: Array<{ mediaType: string; data: string }>;
}): Promise<DadosVitrine> {
  const parts: Array<Record<string, unknown>> = [];
  for (const image of opts.imagens.slice(0, 4)) {
    parts.push({
      inlineData: { mimeType: image.mediaType, data: image.data },
    });
  }
  parts.push({
    text: `Nicho: ${opts.nicho || "loja local"}.
Cidade: ${opts.cidade || "Brasil"}.
Pedido do afiliado: ${opts.texto || "Monte a vitrine a partir das imagens."}
Vitrine atual (mantenha itens que o pedido não manda apagar): ${JSON.stringify(opts.atual || VAZIA)}

Leia as fotos do cardápio ou da tabela de preços. Extraia todos os itens, preços e categorias.
Descrições curtas em português. Não invente preço que não esteja na imagem ou no pedido.
Responda APENAS um JSON neste formato, sem markdown:
${VITRINE_JSON}`,
  });

  const models = await modelosGeminiDaChave(opts.apiKey);
  let lastError = "O Gemini não conseguiu ler o cardápio.";
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { maxOutputTokens: 4096 },
        }),
      });
    } catch (err) {
      console.error("[Estúdio IA]", model, err instanceof Error ? err.name : "rede");
      throw new Error("A leitura do cardápio passou do tempo. Tente de novo com menos fotos.");
    }
    const raw = await res.text();
    if (!res.ok) {
      const safe = redactSegredo(raw);
      console.error("[Estúdio IA]", model, res.status, safe);
      const modelMissing =
        res.status === 404 ||
        (res.status === 400 &&
          /not found|is not supported|unknown model|not available|does not exist|no longer available|discontinued|invalid model/i.test(
            safe,
          ) &&
          !/api key not valid/i.test(safe));
      lastError = `${mensagemGemini(res.status)} Motivo: ${safe.slice(0, 180)}`;
      if (modelMissing) continue;
      throw new Error(mensagemGemini(res.status));
    }
    const payload = JSON.parse(raw) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = (payload.candidates || [])
      .flatMap((item) => item.content?.parts || [])
      .map((part) => part.text || "")
      .join("\n");
    const vitrine = normalizarVitrine(extrairJsonObjeto(text), opts.nicho);
    if (!vitrine.cidade) vitrine.cidade = opts.cidade;
    return vitrine;
  }
  throw new Error(lastError);
}

export async function lapidarComHaiku(opts: {
  vitrine: DadosVitrine;
  cidade: string;
}): Promise<DadosVitrine> {
  const key = String(process.env.ANTHROPIC_API_KEY || "").trim();
  if (!key) throw new Error("ANTHROPIC_API_KEY não está configurada no servidor.");
  const cidade = opts.cidade || opts.vitrine.cidade || "Brasil";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    signal: AbortSignal.timeout(20000),
    body: JSON.stringify({
      model: CLAUDE_HAIKU,
      max_tokens: 4096,
      messages: [
        {
          role: "user",
          content: `Atue como copywriter e diretor de arte sênior de uma vitrine local.
Reescreva nomes e descrições dos produtos para dar água na boca e aumentar a conversão.
Padronize as categorias. Sugira uma paleta de cores harmônica nos campos de tema.
Inclua SEO local da cidade "${cidade}" no headline e no sobre, sem inventar endereço.
Mantenha os preços numéricos que já estão no JSON. Não apague itens.
JSON bruto:
${JSON.stringify(opts.vitrine)}

Responda APENAS um JSON neste formato, sem markdown:
${VITRINE_JSON}`,
        },
      ],
    }),
  });
  const raw = await res.text();
  if (!res.ok) {
    console.error("[Estúdio IA]", CLAUDE_HAIKU, res.status, redactSegredo(raw));
    if (res.status === 429) {
      throw new Error("A cota do Claude do Admin estourou agora. Tente de novo em alguns minutos.");
    }
    throw new Error("O acabamento profissional não ficou pronto. Tente de novo.");
  }
  const payload = JSON.parse(raw) as { content?: Array<{ type?: string; text?: string }> };
  const text = (payload.content || [])
    .filter((part) => part.type === "text")
    .map((part) => part.text || "")
    .join("\n");
  const vitrine = normalizarVitrine(extrairJsonObjeto(text), opts.vitrine.nicho);
  if (!vitrine.cidade) vitrine.cidade = cidade;
  return vitrine;
}

export async function publicarAcabamento(opts: {
  id: string;
  afiliadoId: string;
  vitrine: DadosVitrine;
  usadosHoje: number;
}): Promise<LojaRascunho> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("lojas_rascunho")
    .update({
      dados_vitrine: opts.vitrine,
      status: "pronta_para_cliente",
      refinamentos_claude_hoje: opts.usadosHoje,
      updated_at: new Date().toISOString(),
    })
    .eq("id", opts.id)
    .eq("afiliado_id", opts.afiliadoId)
    .select("*")
    .single();
  if (error || !data) throw new Error(error?.message || "Não foi possível salvar o acabamento.");
  return mapRascunho(data as Record<string, unknown>);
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

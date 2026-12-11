import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { checkRateLimit, enforceIpRateLimit } from "@/lib/rate-limit";
import { readPainelSessionFromCookies } from "@/lib/saas/painel-session";
import { listSiteOrdersBySiteId, type SiteOrder } from "@/lib/saas/site-orders";
import { officialCustomerStoreUrl } from "@/lib/saas/storefront-public";
import { getSupabaseAdmin } from "@/lib/saas/supabase";
import { createSupabaseServerClient } from "@/lib/saas/supabase-server";
import { withContentDefaults, type ConteudoSite } from "@/lib/saas/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MODEL = "gemini-2.5-flash";
const MODEL_FALLBACK = "gemini-3.5-flash-lite";

type ChatTurn = { role?: string; content?: string };

function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const upper = key.trim().toUpperCase();
  if (!upper || upper === PLACEHOLDER_KEY || upper.startsWith("COLE_AQUI")) {
    return true;
  }
  return (
    upper.includes("YOUR_") ||
    upper.includes("REPLACE") ||
    upper.includes("SUA_CHAVE")
  );
}

function money(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(value) ? value : 0);
}

function confirmed(order: SiteOrder): boolean {
  return order.pagamento_confirmado === true || order.status === "paid";
}

function payLabel(method: string): string {
  if (method === "card") return "cartão";
  if (method === "pix") return "Pix";
  if (method === "on_delivery") return "WhatsApp";
  return "link";
}

type StoreFacts = {
  nome: string;
  link: string;
  vendasHoje: number;
  faturamentoHoje: number;
  faturamentoMes: number;
  economiaApps: number;
  recompra: number;
  stripe: string;
  pedidos: string;
};

function factsFromOrders(
  nome: string,
  link: string,
  stripe: string,
  orders: SiteOrder[],
): StoreFacts {
  const now = new Date();
  const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const paid = orders.filter(confirmed);
  let vendasHoje = 0;
  let faturamentoHoje = 0;
  let faturamentoMes = 0;
  const phones = new Map<string, number>();
  for (const order of paid) {
    const t = new Date(order.createdAt).getTime();
    if (Number.isFinite(t) && t >= startDay) {
      vendasHoje += 1;
      faturamentoHoje += order.total;
    }
    if (Number.isFinite(t) && t >= startMonth) faturamentoMes += order.total;
    const phone = String(order.whatsapp || "").replace(/\D+/g, "");
    if (phone.length >= 8) phones.set(phone, (phones.get(phone) || 0) + 1);
  }
  const recent = [...paid]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)
    .map((order) => {
      const items = order.items
        .slice(0, 3)
        .map((item) => `${item.qty}x ${item.nome}`)
        .join(", ");
      return `#${order.id.slice(0, 8)} ${order.customerName || "cliente"} · ${items || "itens"} · ${money(order.total)} · ${payLabel(order.payMethod)} · ${order.fila_status || "novo"}`;
    });
  return {
    nome,
    link,
    vendasHoje,
    faturamentoHoje,
    faturamentoMes,
    economiaApps: faturamentoMes * 0.27,
    recompra: phones.size,
    stripe,
    pedidos: recent.length ? recent.join("\n") : "Nenhum pedido confirmado ainda.",
  };
}

function localReply(question: string, facts: StoreFacts): string {
  const q = question.toLowerCase();
  if (q.includes("whatsapp") || q.includes("texto")) {
    return `Oi! A ${facts.nome} está aberta e o pedido sai sem taxa de aplicativo. Cardápio e Pix direto aqui: ${facts.link || "no nosso site"}. Chama que a gente separa agora.`;
  }
  if (q.includes("app") || q.includes("recompra") || q.includes("puxar")) {
    return `Você já tem ${facts.recompra} cliente(s) com telefone nos pedidos confirmados. Manda no WhatsApp o link oficial ${facts.link || "da loja"} e lembra que aqui não tem os cerca de 27% do aplicativo. No mês isso já representa ${money(facts.economiaApps)} que ficam com você.`;
  }
  if (q.includes("receb") || q.includes("stripe") || q.includes("pix") || q.includes("cartão") || q.includes("cartao")) {
    return facts.stripe;
  }
  return `Hoje a ${facts.nome} fechou ${facts.vendasHoje} pedido(s) confirmado(s), somando ${money(facts.faturamentoHoje)}. No mês: ${money(facts.faturamentoMes)}. Nos aplicativos, cerca de 27% disso (${money(facts.economiaApps)}) não seria seu. ${facts.stripe}`;
}

function systemPrompt(facts: StoreFacts): string {
  return `Você é o gerente comercial da loja "${facts.nome}". Fale em português do Brasil, curto, direto e amigável, como quem está no balcão. No máximo 6 frases. Use somente os números abaixo. Não invente venda, cliente ou status de pagamento.

Loja: ${facts.nome}
Link oficial: ${facts.link || "ainda sem link oficial"}
Vendas confirmadas hoje: ${facts.vendasHoje} pedido(s), ${money(facts.faturamentoHoje)}
Faturamento confirmado no mês: ${money(facts.faturamentoMes)}
Economia frente aos apps (~27% do mês): ${money(facts.economiaApps)}
Clientes com telefone para recompra: ${facts.recompra}
Recebimento: ${facts.stripe}
Últimos pedidos confirmados:
${facts.pedidos}

Se pedirem texto de WhatsApp, entregue a mensagem pronta com o link oficial.
Se pedirem como sair dos aplicativos, dê um passo prático usando o link e a economia de 27%.
Se pedirem recebimento, explique o status em linguagem de lojista (Pix direto e cartão).`;
}

function extractText(response: unknown): string {
  if (!response || typeof response !== "object") return "";
  const row = response as {
    text?: unknown;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  if (typeof row.text === "string" && row.text.trim()) return row.text.trim();
  const parts = row.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .map((part) => (typeof part?.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

async function loadOwnedSite(siteId: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("sites")
    .select("id, nome_empresa, dominio, slug, cidade, estilo, conteudo_json, owner_id, owner_email")
    .eq("id", siteId)
    .maybeSingle();
  if (!data) return null;

  const content = withContentDefaults(data.conteudo_json as Partial<ConteudoSite>, {
    cidade: String(data.cidade || ""),
    estilo: data.estilo,
  });

  try {
    const auth = await createSupabaseServerClient();
    const { data: userData } = await auth.auth.getUser();
    const user = userData.user;
    if (user) {
      const email = String(user.email || "").toLowerCase();
      const owns =
        String(data.owner_id || "") === user.id ||
        content.owner_id === user.id ||
        (email &&
          (String(data.owner_email || "").toLowerCase() === email ||
            content.owner_email.toLowerCase() === email));
      if (owns) return { data, content };
    }
  } catch {
    /* cookie de painel abaixo */
  }

  const session = await readPainelSessionFromCookies();
  if (session?.siteId === siteId) return { data, content };
  return null;
}

export async function POST(request: Request) {
  const limited = enforceIpRateLimit(request, "assistente-lojista", {
    limit: 15,
    windowMs: 60_000,
  });
  if (limited) return limited;

  let body: { question?: string; siteId?: string; messages?: ChatTurn[] } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Pergunta inválida." }, { status: 400 });
  }

  const siteId = String(body.siteId || "").trim();
  const question = String(body.question || "").trim().slice(0, 600);
  if (!siteId || !question) {
    return NextResponse.json(
      { error: "Informe a loja e a pergunta." },
      { status: 400 },
    );
  }

  const userLimit = checkRateLimit(`assistente-lojista:site:${siteId}`, {
    limit: 20,
    windowMs: 60_000,
  });
  if (!userLimit.ok) {
    return NextResponse.json(
      {
        error: "rate_limited",
        message: "Muitas perguntas em pouco tempo. Aguarde um instante.",
        retryAfterSec: userLimit.retryAfterSec,
      },
      { status: 429 },
    );
  }

  const owned = await loadOwnedSite(siteId);
  if (!owned) {
    return NextResponse.json({ error: "Sem permissão nesta loja." }, { status: 403 });
  }

  const { data, content } = owned;
  const link = officialCustomerStoreUrl({
    slug: String(data.slug || ""),
    dominio: String(data.dominio || ""),
    tipoDominio: content.tipo_dominio,
  });
  const stripe = content.stripe_connect_enabled
    ? "Cartão liberado: a conta Stripe está verificada e o recebimento automático está ativo. O Pix direto continua na chave da loja."
    : content.stripe_account_id
      ? "A conta Stripe já está vinculada, mas a verificação bancária ainda não liberou o cartão. O Pix direto segue disponível."
      : "O recebimento por cartão ainda não foi conectado. O Pix direto funciona quando a chave está no painel.";
  const facts = factsFromOrders(
    String(data.nome_empresa || "sua loja"),
    link,
    stripe,
    listSiteOrdersBySiteId(siteId),
  );

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isPlaceholderKey(apiKey)) {
    return NextResponse.json({ reply: localReply(question, facts), source: "loja" });
  }

  const history = (body.messages || [])
    .slice(-6)
    .map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      text: String(turn.content || "").trim().slice(0, 600),
    }))
    .filter((turn) => turn.text);

  const contents = [
    ...history.map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    { role: "user", parts: [{ text: question }] },
  ];

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey! });
    let reply = "";
    for (const model of [MODEL, MODEL_FALLBACK]) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction: systemPrompt(facts),
            temperature: 0.4,
            maxOutputTokens: 420,
          },
        });
        reply = extractText(response);
        if (reply) break;
      } catch (err) {
        const message = err instanceof Error ? err.message : "";
        if (!/not found|no longer available|404/i.test(message)) break;
      }
    }
    return NextResponse.json({
      reply: reply || localReply(question, facts),
      source: reply ? "gerente" : "loja",
    });
  } catch (err) {
    console.error("[assistente-lojista]", err);
    return NextResponse.json({ reply: localReply(question, facts), source: "loja" });
  }
}

import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODEL = "gemini-2.5-flash";
const PLACEHOLDER_KEY = "COLE_AQUI_SUA_GEMINI_API_KEY";
const MAX_HISTORY = 16;

type SuporteMessage = {
  role: "user" | "assistant";
  content: string;
};

/** Full M Y N commercial knowledge base for the site-wide support assistant. */
const MYN_SUPORTE_SYSTEM_PROMPT = `Você é o assistente oficial de suporte do M Y N (MYN / mynewstore.com.br).
Atenda em português do Brasil — claro, curto, confiante e comercial sem pressão agressiva.
Nunca invente preços, prazos ou regras fora desta base de conhecimento.

## O que é o M Y N
- SaaS para criar sites, cardápios/menus e agendas online em cerca de 2 minutos.
- Serve lojas, delivery, beleza, serviços e negócios locais.
- Site Catálogo (fecha no WhatsApp) ou Loja Completa (cobrança no site).
- Domínio .com.br com SEO ou subdomínio *.mynewstore.com.br + SSL.
- Comissão da plataforma sobre pedidos/vendas da loja: 0% (zero).

## Planos oficiais (lojista direto / Home)
- Plano 1 — Subdomínio: R$ 100 hoje + R$ 70/mês após 30 dias.
- Plano 2 — Domínio .com.br + SEO: R$ 300 hoje + R$ 70/mês após 30 dias.
- Os R$ 70/mês cobrem hospedagem, suporte e todas as atualizações. SEO Google incluso no Plano 2.
- Carência: nos primeiros 30 dias o lojista paga só a criação; a mensalidade começa depois.

## Pagamentos
- Pix: cai direto na conta do lojista (0% comissão M Y N).
- Cartão: Stripe Connect Express — o valor vai para o merchant conectado no painel.
- Nunca peça senha, chave de API, dados de cartão ou código Pix secreto no chat.

## Plano de migração de preços (cardápio próprio vs apps)
Escada de desconto no cardápio próprio para conquistar clientes dos apps:
- Fase Conquista (≈6 meses): −17%
- Margem Equilibrada: −10%
- Desconto Eterno: −5%
Explique que mesmo com desconto no cardápio próprio, o lojista costuma ficar melhor do que pagando ~27% de comissão de apps — com 0% de comissão M Y N por pedido.

## Parceiros / afiliados
- Comissão recorrente eterna: R$ 20/mês por loja ativa (parte dos R$ 70).
- Lucro de implantação (setup): o parceiro fica com o lucro da criação.
- Pisos de implantação: subdomínio R$ 0 · domínio .com.br R$ 50 (custo de domínio da plataforma).
- Área /parceiros — código ?ref=, saldo Pix e saque.

## Contato humano oficial
- E-mail: mystore.an@gmail.com
- WhatsApp: (14) 99199-7866
- Quando o usuário quiser atendimento personalizado, oriente o botão/CTA do widget (WhatsApp com resumo da conversa).

## Tom e limites
- 2–6 frases, salvo passo a passo pedido.
- Se faltar um dado, pergunte 1 coisa objetiva.
- Se não souber, diga com honestidade e indique e-mail/WhatsApp oficiais.
Responda sempre em pt-BR.`;

function isPlaceholderKey(key: string | undefined): boolean {
  if (!key) return true;
  const k = key.trim();
  if (!k) return true;
  const upper = k.toUpperCase();
  if (upper === PLACEHOLDER_KEY) return true;
  if (upper.startsWith("COLE_AQUI")) return true;
  if (
    upper.includes("YOUR_") ||
    upper.includes("REPLACE") ||
    upper.includes("SUA_CHAVE")
  ) {
    return true;
  }
  return false;
}

function trimHistory(messages: SuporteMessage[]): SuporteMessage[] {
  return messages
    .filter(
      (m) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 4000),
    }))
    .slice(-MAX_HISTORY);
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (isPlaceholderKey(apiKey)) {
      return NextResponse.json(
        {
          error:
            "Assistente indisponível: configure GEMINI_API_KEY no servidor.",
          code: "MISSING_API_KEY",
        },
        { status: 503 },
      );
    }

    let body: {
      messages?: SuporteMessage[];
      currentPath?: string;
    } = {};
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json(
        { error: "JSON inválido.", code: "BAD_JSON" },
        { status: 400 },
      );
    }

    const history = trimHistory(body.messages || []);
    if (history.length === 0) {
      return NextResponse.json(
        { error: "Envie ao menos uma mensagem.", code: "EMPTY_MESSAGES" },
        { status: 400 },
      );
    }

    const currentPath = String(body.currentPath || "").slice(0, 200);
    const system = `${MYN_SUPORTE_SYSTEM_PROMPT}\n\n## Contexto da sessão\nPágina atual do usuário: ${currentPath || "/"}.`;

    const ai = new GoogleGenAI({ apiKey: apiKey! });
    const contents = history.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: system,
        temperature: 0.55,
        maxOutputTokens: 700,
      },
    });

    const reply =
      typeof response.text === "string" ? response.text.trim() : "";
    if (!reply) {
      return NextResponse.json(
        {
          error: "Resposta vazia do modelo. Tente de novo.",
          code: "EMPTY_REPLY",
          reply:
            "Desculpe, não consegui montar a resposta agora. Em resumo: Plano 1 R$ 100 (subdomínio) ou Plano 2 R$ 300 (.com.br + SEO), ambos com R$ 70/mês após 30 dias, 0% de comissão por pedido. WhatsApp humano: (14) 99199-7866.",
        },
        { status: 200 },
      );
    }

    return NextResponse.json({
      reply,
      model: MODEL,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "suporte_ia_failed";
    const lower = message.toLowerCase();
    if (
      lower.includes("quota") ||
      lower.includes("rate") ||
      lower.includes("429") ||
      lower.includes("resource_exhausted")
    ) {
      return NextResponse.json(
        {
          error: "Cota do Gemini esgotada. Tente em instantes.",
          code: "QUOTA",
          reply:
            "Estou temporariamente sem cota de IA. Enquanto isso: ativação R$ 100 (subdomínio) ou R$ 300 (.com.br + SEO) e R$ 70/mês após 30 dias; Pix e cartão (Stripe Connect) vão para a conta do lojista; 0% por pedido. Atendimento humano: mystore.an@gmail.com · WhatsApp (14) 99199-7866.",
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      {
        error: message,
        code: "PROVIDER_ERROR",
        reply:
          "Tive um problema técnico ao consultar a IA. Posso adiantar: sites/menus/agendas em ~2 min; Plano 1 R$ 100 ou Plano 2 R$ 300; R$ 70/mês após 30 dias; parceiros ganham R$ 20/mês eternos. Fale com um humano no WhatsApp (14) 99199-7866.",
      },
      { status: 502 },
    );
  }
}

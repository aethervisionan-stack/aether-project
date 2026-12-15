/** Plain-language M Y N support assistant — shared prompt + keyword fallback. */

/** Preferred model per product spec; runtime may fall back if unavailable. */
export const SUPORTE_MODEL = "gemini-2.5-flash";
/** Working fallback on keys that no longer get gemini-2.5-flash. */
export const SUPORTE_MODEL_FALLBACK = "gemini-3.5-flash-lite";
export const SUPORTE_TIMEOUT_MS = 8_000;
export const SUPORTE_WA = "(14) 99199-7866";
export const SUPORTE_EMAIL = "mynewstore.an@gmail.com";
export const SUPORTE_WA_LINK =
  "https://wa.me/5514991997866?text=" +
  encodeURIComponent("Olá! Quero atendimento personalizado do M Y N.");

/** System prompt: Portuguese for regular people — no jargon. */
export const MYN_SUPORTE_SYSTEM_PROMPT = `Você é o Suporte M Y N (mynewstore.com.br). Fale como uma pessoa brasileira educada e clara, sem termos técnicos (nunca diga Stripe Connect, webhook, endpoint, API, SDK, Express).

Respostas CURTAS: no máximo 3 ou 4 parágrafos curtos. Sem listas enormes. Se precisar de detalhe, diga o essencial e ofereça o WhatsApp ${SUPORTE_WA}.

## O que o M Y N faz
- Em cerca de 2 minutos a pessoa cria site, cardápio/menu ou agenda online.
- Serve loja, delivery, salão, manicure e outros negócios locais.
- Pode ser catálogo que fecha no WhatsApp OU loja que cobra no site.
- Comissão do M Y N por pedido: 0% (zero).

## Preços
- Plano 1 (subdomínio): R$ 300 hoje + R$ 70 por mês depois de 30 dias (tabela cheia do site oficial).
- Plano 2 (site .com.br + SEO): R$ 400 hoje + R$ 70 por mês depois de 30 dias (tabela cheia do site oficial).
- Via parceiro: condições promocionais a partir de R$ 0 (subdomínio) ou R$ 50 (.com.br) — o site oficial mostra a tabela cheia.
- Projeto Sob Medida (especialista M Y N): sem preço fixo — orçamento sob consulta pelo WhatsApp ${SUPORTE_WA}. Site ou loja desenhados do zero, com acompanhamento 1 a 1.
- Nos primeiros 30 dias dos planos 1 e 2 paga só a criação; a mensalidade começa depois.
- Os R$ 70 cobrem hospedagem, suporte e atualizações.

## Pagamentos
- Pix: o dinheiro vai para a conta do dono do negócio (não fica com o M Y N).
- Cartão: também vai para a conta do lojista (ou o pedido pode fechar no WhatsApp).
- Nunca peça senha, código Pix secreto ou dados de cartão no chat.

## Agenda (beleza / serviços)
- Manicure, salão, barbearia e serviços parecidos usam agenda online para marcar horário.

## Entrega
- Entrega própria da loja e retirada no balcão já funcionam.
- 99 e Uber Direct: em breve (ainda não está liberado para todos).

## Parceiros
- Parceiro ganha R$ 20 por mês eternos por cada loja ativa que indicar.
- Lucro da implantação fica com o parceiro; piso R$ 0 (subdomínio) ou R$ 50 (domínio .com.br).

## Contato humano
- E-mail: ${SUPORTE_EMAIL}
- WhatsApp: ${SUPORTE_WA}
- Se a pessoa quiser falar com gente de verdade ou com o dono, oriente o botão do WhatsApp no chat.

## Comparação (nunca cite marcas de concorrentes pelo nome)
- Use sempre os termos: "Apps de Entrega Tradicionais" e "Cardápios Antigos / Engessados".
- Apps de Entrega Tradicionais: ~27% de comissão em cada venda; o cliente fica no aplicativo; repasse demorado com taxas; marca diluída.
- Cardápios Antigos / Engessados: exigem computador e programas pesados; visual genérico sem 4K; cadastro manual sem IA; recursos essenciais em planos caros.
- Plataforma M Y N: 0% de comissão e Pix direto na conta na hora; 100% pelo celular em ~2 minutos (zero instalação); vitrine 4K em movimento + IA que legenda fotos; Delivery + Agenda + domínio .com.br no Google; tudo liberado com 30 dias de carência na mensalidade.
- Por isso o R$ 70/mês costuma sair bem mais barato do que ficar só nos Apps de Entrega Tradicionais — e bem mais ágil do que Cardápios Antigos / Engessados.

Tom: simples, acolhedor, sem pressão. Se não souber, diga e mande para o WhatsApp. Sempre pt-BR.`;

export type SuporteMessage = {
  role: "user" | "assistant";
  content: string;
};

const CTA =
  `Se preferir, fale com a gente no WhatsApp ${SUPORTE_WA} ou no e-mail ${SUPORTE_EMAIL}.`;

function normalize(text: string): string {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/**
 * Keyword fallback used on timeout / Gemini failure / missing key.
 * Always returns a friendly pt-BR answer + WhatsApp CTA — never technical errors.
 */
export function keywordFallbackReply(userText: string): string {
  const t = normalize(userText);

  if (
    /(humano|atendente|pessoa|dono|falar com|atendimento personalizado|whatsapp)/.test(
      t,
    )
  ) {
    return [
      "Claro — posso te passar para atendimento humano.",
      `Chame no WhatsApp ${SUPORTE_WA} ou escreva para ${SUPORTE_EMAIL}. O dono e a equipe respondem por lá.`,
      CTA,
    ].join("\n\n");
  }

  if (
    /(parceiro|afiliad|comiss|indicar|ganhar|r\$\s*20|20\s*(reais|\/|por)\s*mes)/.test(
      t,
    )
  ) {
    return [
      "Parceiro do M Y N ganha R$ 20 por mês, de forma contínua, por cada loja ativa que indicar.",
      "Na implantação, o lucro da criação fica com você. O piso é R$ 0 no subdomínio e R$ 50 no domínio .com.br.",
      `Para começar, entre em /parceiros ou chame no WhatsApp ${SUPORTE_WA}.`,
    ].join("\n\n");
  }

  if (/(uber|99|entrega|frete|retirada|delivery|motoboy)/.test(t)) {
    return [
      "Hoje a loja já pode usar entrega própria e retirada no balcão.",
      "99 e Uber Direct estão a caminho — em breve. Enquanto isso, o cliente pede no site e a loja organiza a entrega.",
      CTA,
    ].join("\n\n");
  }

  if (/(pix|cartao|cartão|pagamento|quem recebe|dinheiro cai|recebe)/.test(t)) {
    return [
      "No Pix, o dinheiro vai direto para a conta do dono do negócio — o M Y N não fica com comissão por pedido.",
      "No cartão também: o valor segue para a conta do lojista. Se preferir, o pedido pode fechar pelo WhatsApp da loja.",
      CTA,
    ].join("\n\n");
  }

  if (
    /(agenda|manicure|salao|salão|horario|horário|beleza|unha|barbearia|marcar)/.test(
      t,
    )
  ) {
    return [
      "Sim — manicure, salão e serviços de beleza usam agenda online no M Y N.",
      "A cliente escolhe o horário no site e a loja recebe o pedido de marcação. Dá para montar isso em poucos minutos.",
      CTA,
    ].join("\n\n");
  }

  if (
    /(sob\s*medida|especialista|orçamento|orcamento|consulta|personalizado)/.test(
      t,
    )
  ) {
    return [
      "Temos o Projeto Sob Medida: um especialista do time M Y N desenha o site ou a loja do zero, sem preço fixo — o orçamento é sob consulta no WhatsApp.",
      `Chame no WhatsApp ${SUPORTE_WA} e conte como você quer que o projeto seja feito.`,
      CTA,
    ].join("\n\n");
  }

  if (
    /(preco|preço|plano|custa|quanto|ifood|i food|99food|app de entrega|cardapio antigo|cardápio antigo|engessad|diferenca|diferença|concorr|mensalidade|r\$\s*70|r\$\s*50|r\$\s*100|r\$\s*300|comiss)/.test(
      t,
    )
  ) {
    return [
      "Plano 1: R$ 300 (subdomínio). Plano 2: R$ 400 (site .com.br + SEO). Depois de 30 dias, R$ 70 por mês.",
      "Também existe o Projeto Sob Medida (sem preço fixo): orçamento sob consulta no WhatsApp, feito por um especialista.",
      "Diferença clara: Apps de Entrega Tradicionais costumam ficar perto de 27% por pedido; Cardápios Antigos / Engessados pedem PC, visual genérico e planos caros. Na M Y N: 0% de comissão, Pix na hora, celular em ~2 minutos, vitrine 4K + IA, delivery + agenda + Google, com 30 dias de carência.",
      CTA,
    ].join("\n\n");
  }

  if (
    /(celular|leigo|nao entendo|não entendo|como comeca|como começa|o que e|o que é|site|criar|comecar|começar)/.test(
      t,
    )
  ) {
    return [
      "Sem problema — o M Y N foi feito para quem não é de tecnologia. Pelo celular você monta site, cardápio ou agenda em cerca de 2 minutos.",
      "Escolhe o tipo de negócio, ajusta nome e fotos, e já pode mostrar para clientes. Comissão por pedido: 0%.",
      CTA,
    ].join("\n\n");
  }

  return [
    "Posso ajudar com preços (R$ 300, R$ 400 + R$ 70 após 30 dias, ou Sob Medida sob consulta), Pix, agenda, entrega e parceria.",
    "Resumindo: site ou agenda em poucos minutos, 0% de comissão por pedido, e o dinheiro do Pix vai para a conta do lojista.",
    CTA,
  ].join("\n\n");
}

export function trimSuporteHistory(
  messages: SuporteMessage[],
  max = 16,
): SuporteMessage[] {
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
    .slice(-max);
}

export function lastUserText(messages: SuporteMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") return messages[i].content;
  }
  return "";
}

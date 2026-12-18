/** Estúdio IA & Prompts — material types + strategy cards for /parceiros. */

import {
  COMISSAO_MENSAL_RECORRENTE_CENTAVOS,
  formatBRLFromCentavos,
  PRECO_MENSAL_CENTAVOS,
} from "@/lib/saas/afiliados";

export type EstudioMaterialType =
  | "whatsapp_primeira"
  | "follow_up"
  | "objecao_ifood"
  | "tiktok_script"
  | "operacao_resgate"
  | "cartaozinho_10"
  | "objecao_preco"
  | "migrar_concorrente"
  | "atrair_parceiros_tiktok"
  | "prompt_custom";

export const ESTUDIO_MATERIAL_TYPES: {
  id: EstudioMaterialType;
  label: string;
  hint: string;
}[] = [
  {
    id: "whatsapp_primeira",
    label: "WhatsApp — 1ª mensagem",
    hint: "Abertura curta com a oferta e o link",
  },
  {
    id: "follow_up",
    label: "Follow-up 24h",
    hint: "Retomada com o link da prévia",
  },
  {
    id: "objecao_ifood",
    label: "Objeção iFood / 99Food",
    hint: "0% por pedido contra a taxa do app",
  },
  {
    id: "tiktok_script",
    label: "Roteiro TikTok / Reels",
    hint: "Fala curta com a oferta de R$ 0",
  },
  {
    id: "operacao_resgate",
    label: "Operação Resgate",
    hint: "Trazer o pedido recorrente para o site",
  },
  {
    id: "cartaozinho_10",
    label: "Cartãozinho da sacola",
    hint: "Texto curto para imprimir",
  },
  {
    id: "objecao_preco",
    label: "Objeção preço",
    hint: "R$ 0 hoje contra a tabela de R$ 300 / R$ 400",
  },
  {
    id: "migrar_concorrente",
    label: "🎯 Migrar Concorrente (Anota AI / Goomer)",
    hint: "Troca de cardápio antigo pela vitrine",
  },
  {
    id: "atrair_parceiros_tiktok",
    label: "🤝 Atrair Parceiros no TikTok",
    hint: "Convite falado com o link de parceiro",
  },
  {
    id: "prompt_custom",
    label: "Prompt livre",
    hint: "Descreva o material que precisa",
  },
];

const mensal = formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS);
const comissao = formatBRLFromCentavos(COMISSAO_MENSAL_RECORRENTE_CENTAVOS);

export const ESTUDIO_SYSTEM_INSTRUCTION = `Você escreve como uma pessoa no WhatsApp ou no TikTok: frases curtas, tom de conversa, sem lista de benefícios e sem cara de anúncio. Não invente preço. Use exatamente o link que o pedido informar.`;

export function buildEstudioPrompt(opts: {
  materialType: EstudioMaterialType;
  nomeLoja: string;
  nicho: string;
  cidade: string;
  customPrompt?: string;
  refCode?: string;
  appOrigin?: string;
}): string {
  const nome = opts.nomeLoja.trim() || "a loja";
  const nicho = opts.nicho.trim() || "negócio local";
  const cidade = opts.cidade.trim() || "sua cidade";
  const ref = opts.refCode?.trim() || "";
  const origin = (opts.appOrigin || "https://mynewstore.com.br").replace(
    /\/$/,
    "",
  );
  const linkVenda = ref
    ? `${origin}/?ref=${encodeURIComponent(ref)}`
    : `${origin}/`;
  const linkConvite = ref
    ? `${origin}/parceiros?convite=${encodeURIComponent(ref)}`
    : `${origin}/parceiros`;

  const baseFacts = `Fatos oficiais. Não invente outro preço:
- Implantação R$ 0 (Grátis) hoje, com 30 dias grátis para testar.
- No site oficial a tabela cheia é R$ 300 no subdomínio e R$ 400 no domínio .com.br.
- Depois dos 30 dias, a mensalidade é ${mensal}/mês.
- 0% de comissão por pedido. O Pix cai na conta do lojista.
- Link da oferta deste parceiro, copie exatamente: ${linkVenda}
- Link para recrutar parceiro, copie exatamente: ${linkConvite}`;

  const voz = `Escreva como gente falando, em poucas frases. Sem título, sem markdown, sem emoji em excesso. Coloque o link completo no final.`;

  if (opts.materialType === "prompt_custom") {
    const custom = (opts.customPrompt || "").trim();
    return `${baseFacts}

Loja: ${nome}
Nicho: ${nicho}
Cidade: ${cidade}

Pedido:
${custom || "Monte um texto curto para oferecer a loja."}

${voz}`;
  }

  const intents: Record<Exclude<EstudioMaterialType, "prompt_custom">, string> =
    {
      whatsapp_primeira: `Primeira mensagem de WhatsApp para o dono de "${nome}" (${nicho} em ${cidade}). Convide a ver a vitrine. Diga que hoje a implantação é R$ 0 (Grátis) e que ele testa 30 dias. Compare com a tabela cheia de R$ 300 / R$ 400. Depois, ${mensal}/mês e 0% por pedido, Pix na conta dele. Feche com ${linkVenda}. Até 70 palavras. ${voz}`,
      follow_up: `Follow-up de WhatsApp, um dia depois, para "${nome}" (${nicho} em ${cidade}). Pergunte se viu a vitrine e lembre a implantação R$ 0 (Grátis) com 30 dias para testar, contra a tabela de R$ 300 / R$ 400. Depois ${mensal}/mês e 0% por pedido. Feche com ${linkVenda}. Até 55 palavras. ${voz}`,
      objecao_ifood: `"${nome}" (${nicho} em ${cidade}) disse que já usa app de entrega. Responda que pode manter o app e ter o site próprio, onde o Pix cai na conta e não há comissão por pedido. Hoje a implantação é R$ 0 (Grátis), com 30 dias para testar, contra a tabela de R$ 300 / R$ 400. Depois, ${mensal}/mês. Feche com ${linkVenda}. Até 80 palavras. ${voz}`,
      tiktok_script: `Fala de TikTok ou Reels, 20 a 30 segundos, para donos de ${nicho} em ${cidade}. Gancho, a oferta de implantação R$ 0 (Grátis) com 30 dias para testar, a tabela cheia de R$ 300 / R$ 400, e depois ${mensal}/mês com 0% por pedido. Termine mandando chamar no WhatsApp e cite ${linkVenda}. ${voz}`,
      operacao_resgate: `Texto curto para "${nome}" (${nicho} em ${cidade}) trazer o cliente que já pede no app para o site próprio. Pix na conta, 0% por pedido, implantação R$ 0 (Grátis) hoje e 30 dias para testar. Depois ${mensal}/mês. Feche com ${linkVenda}. Até 80 palavras. ${voz}`,
      cartaozinho_10: `Texto de cartão de sacola para "${nome}" em ${cidade}. Convide a pedir pelo site, com Pix direto e sem comissão de aplicativo. Deixe um espaço para o WhatsApp e feche com ${linkVenda}. Até 45 palavras. ${voz}`,
      objecao_preco: `"${nome}" achou caro. Explique que hoje a implantação é R$ 0 (Grátis), com 30 dias para testar, enquanto a tabela do site oficial é R$ 300 ou R$ 400. A mensalidade de ${mensal} só começa depois. No site, 0% por pedido e o Pix cai na conta. Feche com ${linkVenda}. Até 70 palavras. ${voz}`,
      migrar_concorrente: `Mensagem de WhatsApp para "${nome}" (${nicho} em ${cidade}) que usa Anota AI ou Goomer. Convide a trocar o cardápio antigo por uma vitrine própria. Hoje a implantação é R$ 0 (Grátis), com 30 dias para testar, contra a tabela cheia de R$ 300 / R$ 400. Depois ${mensal}/mês, 0% por pedido e Pix na conta. Feche com ${linkVenda}. Até 80 palavras. ${voz}`,
      atrair_parceiros_tiktok: `Fala de TikTok, 20 a 30 segundos, para atrair novos parceiros em ${cidade}. Conte que cada loja ativa paga ${comissao}/mês enquanto ela renovar, e que o lojista começa com implantação R$ 0 (Grátis) e 30 dias para testar. Convide a entrar pelo link ${linkConvite}. ${voz}`,
    };

  return `${baseFacts}

${intents[opts.materialType]}`;
}

export type EstrategiaGrupo = "whatsapp" | "tiktok" | "recrutar";

export type EstrategiaCard = {
  id: string;
  titulo: string;
  resumo: string;
  texto: string;
  grupo: EstrategiaGrupo;
};

export function buildEstrategiasEstudio(refCode?: string): EstrategiaCard[] {
  const code = String(refCode || "").trim();
  const venda = code
    ? `https://mynewstore.com.br/?ref=${encodeURIComponent(code)}`
    : "https://mynewstore.com.br/";
  const convite = code
    ? `https://mynewstore.com.br/parceiros?convite=${encodeURIComponent(code)}`
    : "https://mynewstore.com.br/parceiros";

  return [
    {
      id: "meta-50-lojas",
      grupo: "whatsapp",
      titulo: "Caminho até 50 lojas",
      resumo: `${comissao} × 50 lojas`,
      texto: `50 lojas ativas fecham ${comissao} por loja, todo mês, enquanto elas renovarem.

1) Mostre a vitrine no celular.
2) Diga: hoje a implantação é R$ 0 (Grátis), com 30 dias para testar. No site oficial a tabela é R$ 300 ou R$ 400.
3) Depois dos 30 dias, a mensalidade é ${mensal}/mês e não há comissão por pedido. O Pix cai na conta do lojista.
4) Mande o link: ${venda}`,
    },
    {
      id: "recrutar-parceiros",
      grupo: "recrutar",
      titulo: "Recrutar parceiros",
      resumo: `${comissao} por loja ativa`,
      texto: `Oi! Eu monto vitrine para comércio local. O lojista começa com implantação R$ 0 (Grátis) e 30 dias para testar. No site a tabela cheia é R$ 300 ou R$ 400. Depois, ${mensal}/mês e 0% por pedido, com Pix na conta dele.

Cada loja que fica ativa paga ${comissao}/mês para quem indicou. Se quiser entrar comigo: ${convite}`,
    },
    {
      id: "hunter-alta-chance",
      grupo: "whatsapp",
      titulo: "Hunter · loja sem site",
      resumo: "Primeira mensagem",
      texto: `Oi! Passei aqui na sua cidade e montei uma vitrine da sua loja para você ver no celular.

Hoje a implantação é R$ 0 (Grátis), com 30 dias para testar. No site oficial essa ativação aparece por R$ 300 ou R$ 400. Depois dos 30 dias fica ${mensal}/mês, sem comissão por pedido, e o Pix cai na sua conta.

${venda}`,
    },
    {
      id: "whatsapp-balcao",
      grupo: "whatsapp",
      titulo: "No balcão",
      resumo: "Mostrar e enviar",
      texto: `No balcão, abra a vitrine no celular e fale:

“Em um minuto você vê a loja no ar. Hoje a implantação é R$ 0, e você testa 30 dias. No site a tabela é R$ 300 ou R$ 400. Depois, ${mensal} por mês, sem taxa por pedido, e o Pix cai na sua conta.”

Peça o WhatsApp e envie: ${venda}`,
    },
    {
      id: "objecao-preco",
      grupo: "whatsapp",
      titulo: "Quando acham caro",
      resumo: "Tabela cheia × R$ 0",
      texto: `Entendo. No site oficial a ativação está R$ 300 no subdomínio e R$ 400 no .com.br. Com este convite você começa hoje por R$ 0 (Grátis) e testa 30 dias.

A mensalidade de ${mensal} só começa depois. No seu site não tem comissão por pedido: o Pix cai na sua conta.

${venda}`,
    },
    {
      id: "followup-24h",
      grupo: "whatsapp",
      titulo: "Follow-up no dia seguinte",
      resumo: "Retomar a vitrine",
      texto: `Oi! Ontem te mandei a vitrine. Conseguiu abrir no celular?

Se quiser, eu ajusto as fotos hoje. A implantação continua R$ 0 (Grátis), com 30 dias para testar. A tabela do site é R$ 300 ou R$ 400. Depois, ${mensal}/mês e 0% por pedido.

${venda}`,
    },
    {
      id: "conteudo-organico",
      grupo: "tiktok",
      titulo: "Reels da oferta R$ 0",
      resumo: "20 a 30 segundos",
      texto: `Fala para o vídeo:

“Seu comércio ainda paga tabela cheia para ter site? No oficial está R$ 300 ou R$ 400. Com o meu link você implanta por R$ 0, testa 30 dias e só depois paga ${mensal} por mês. Sem comissão por pedido. O Pix cai na sua conta.”

Na legenda, o link: ${venda}`,
    },
    {
      id: "bola-neve-vip",
      grupo: "recrutar",
      titulo: "Indicar quem também vende",
      resumo: "Convite de parceiro",
      texto: `Todo dia: uma vitrine nova e um convite para quem também fala com comércio local.

Para o lojista: implantação R$ 0 (Grátis), 30 dias para testar, depois ${mensal}/mês e 0% por pedido. Link: ${venda}

Para quem quer ser parceiro: cada loja ativa rende ${comissao}/mês. Convite: ${convite}`,
    },
  ];
}

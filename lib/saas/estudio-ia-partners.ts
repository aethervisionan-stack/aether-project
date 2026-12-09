/** Estúdio IA & Prompts — material types + strategy cards for /parceiros. */

import {
  BONUS_INDICACAO_CENTAVOS,
  BONUS_INDICACAO_PCT,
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
  | "prompt_custom";

export const ESTUDIO_MATERIAL_TYPES: {
  id: EstudioMaterialType;
  label: string;
  hint: string;
}[] = [
  {
    id: "whatsapp_primeira",
    label: "WhatsApp — 1ª mensagem",
    hint: "Abertura curta com prévia e CTA",
  },
  {
    id: "follow_up",
    label: "Follow-up 24h",
    hint: "Retomada educada com link da prévia",
  },
  {
    id: "objecao_ifood",
    label: "Objeção iFood / 99Food",
    hint: "Economia vs ~27% + canal próprio",
  },
  {
    id: "tiktok_script",
    label: "Roteiro TikTok / Reels",
    hint: "Gancho + prova + CTA QUERO",
  },
  {
    id: "operacao_resgate",
    label: "Operação Resgate",
    hint: "Tirar pedidos do marketplace para o site",
  },
  {
    id: "cartaozinho_10",
    label: "Cartãozinho 10% OFF",
    hint: "Texto para impressão na sacola",
  },
  {
    id: "objecao_preco",
    label: "Objeção preço",
    hint: "Compare R$ 70 vs comissão de app",
  },
  {
    id: "prompt_custom",
    label: "Prompt livre",
    hint: "Descreva o material que precisa",
  },
];

const mensal = formatBRLFromCentavos(PRECO_MENSAL_CENTAVOS);
const comissao = formatBRLFromCentavos(COMISSAO_MENSAL_RECORRENTE_CENTAVOS);
const bonus = formatBRLFromCentavos(BONUS_INDICACAO_CENTAVOS);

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
  const ref = opts.refCode?.trim() || "CODIGO";
  const origin = (opts.appOrigin || "").replace(/\/$/, "");
  const previaHint = origin
    ? `${origin}/previa/SLUG?ref=${ref}`
    : `/previa/SLUG?ref=${ref}`;

  const baseFacts = `Fatos oficiais (não invente preços):
- Dia 0: só a criação do site (implantação). A mensalidade ${mensal} começa após 30 dias.
- ${mensal}/mês inclui hospedagem, suporte e TODAS as atualizações futuras do produto.
- Dual iFood/99Food: loja mantém os apps + site próprio com cardápio ~10% mais barato e cartãozinho na sacola.
- Comissão do parceiro: ${comissao}/mês ETERNA por loja ativa indicada.
- Zero comissão por pedido / 0% sobre vendas da loja.
- Pagamento Pix via Asaas (saque do parceiro).
- Link de atribuição: ?ref=${ref}
- Prévia pública: ${previaHint}`;

  if (opts.materialType === "prompt_custom") {
    const custom = (opts.customPrompt || "").trim();
    return `${baseFacts}

Loja: ${nome}
Nicho: ${nicho}
Cidade: ${cidade}

Pedido do parceiro:
${custom || "Monte um copy persuasivo para oferecer o MyNewStore."}

Responda só com o texto final pronto para copiar (sem markdown, sem título).`;
  }

  const intents: Record<Exclude<EstudioMaterialType, "prompt_custom">, string> =
    {
      whatsapp_primeira: `Escreva a PRIMEIRA mensagem de WhatsApp para o dono de "${nome}" (${nicho} em ${cidade}). Tom parceiro MyNewStore, Apple/premium, CTA para ver a prévia. Mencione: hoje só a criação do site; ${mensal}/mês após 30 dias; dual iFood + site próprio; 10% off no cardápio; cartãozinho; zero taxa por pedido e Pix. Máx. 120 palavras.`,
      follow_up: `Escreva um FOLLOW-UP educado (24h depois) para "${nome}" (${nicho}, ${cidade}) que ainda não respondeu. Relembre a prévia, reforçe carência de 30 dias (hoje só criação; ${mensal} depois), 0% por pedido e dual iFood. Máx. 90 palavras.`,
      objecao_ifood: `O dono de "${nome}" (${nicho} em ${cidade}) disse que já usa iFood/99Food. Monte a resposta que rebate com economia vs ~27% de comissão, dual (mantém apps + canal próprio WhatsApp/Pix), ${mensal}/mês só após 30 dias, 10% off no cardápio próprio, cartãozinho na sacola e zero taxa por pedido no MyNewStore. Máx. 130 palavras.`,
      tiktok_script: `Roteiro curto TikTok/Reels (gancho → problema → solução MyNewStore → CTA "QUERO"/WhatsApp) para prospectar "${nome}" ou negócios iguais (${nicho} em ${cidade}). Inclua carência 30 dias (hoje só criação), ${mensal}/mês depois, dual iFood, -10% e renda eterna do parceiro (${comissao}/loja). Formato falado, 45–60s.`,
      operacao_resgate: `Monte o script "Operação Resgate" para "${nome}" (${nicho} em ${cidade}): como tirar pedidos do iFood/99Food para o site próprio com cardápio 10% mais barato, cartãozinho, Pix Asaas e ${mensal}/mês só após 30 dias (hoje só criação). Inclua frases prontas pra WhatsApp e sacola. Máx. 160 palavras.`,
      cartaozinho_10: `Escreva o texto de CARTÃOZINHO impresso (sacola) para "${nome}" (${nicho} em ${cidade}): "Peça pelo WhatsApp e ganhe 10% OFF — mais barato que iFood/99Food". Inclua placeholders [NÚMERO] e [LINK]. Tom direto, 40–70 palavras.`,
      objecao_preco: `O dono de "${nome}" acha ${mensal}/mês caro. Explique que no dia 0 paga só a criação; a mensalidade começa após 30 dias. Compare com 1 mês de comissão de app (~27%), mostre dual iFood + -10% + cartãozinho, e ${comissao}/mês eterno pro parceiro. Máx. 110 palavras.`,
    };

  return `${baseFacts}

${intents[opts.materialType]}

Responda só com o texto final pronto para copiar (sem markdown, sem título).`;
}

export type EstrategiaCard = {
  id: string;
  titulo: string;
  resumo: string;
  texto: string;
};

export const ESTRATEGIAS_ESTUDIO: EstrategiaCard[] = [
  {
    id: "meta-50-lojas",
    titulo: "Meta Ads → 50 lojas",
    resumo: "R$ 1.000/mês eternos",
    texto: `Meta: 50 lojas ativas = R$ 1.000/mês ETERNOS (${comissao} × 50).

Playbook:
1) Criativo: “Seu comércio ainda sem site próprio?” + print de prévia.
2) Público: donos de restaurante/barbearia/clínica num raio de 25 km.
3) CTA: WhatsApp com Prévia Rápida + ?ref=SEU_CODIGO.
4) Funil: Radar/Hunter → Prévia → follow-up 24h → ativação ${mensal}/mês.

Foque em quem NÃO tem site (pin verde no Hunter). Cada ativação paga ${comissao}/mês pra sempre.`,
  },
  {
    id: "recrutar-parceiros",
    titulo: "Recrutar parceiros",
    resumo: `${BONUS_INDICACAO_PCT}% · ${bonus}`,
    texto: `Indique parceiros e ganhe ${BONUS_INDICACAO_PCT}% da comissão base = ${bonus} por ativação do indicado (1 nível).

Script:
“Tô no MyNewStore Partners: crio sites pra comércios locais com IA e recebo ${comissao}/mês eterno por loja ativa. Se entrar com meu convite, eu te ensino o Hunter + Prévia. Topa?”

Link: /parceiros?convite=SEU_CODIGO
Cookie convite_parceiro atribui o bônus automaticamente.`,
  },
  {
    id: "hunter-alta-chance",
    titulo: "Hunter · Alta Chance",
    resumo: "Pins verdes sem site",
    texto: `Abra Hunter Global → cidade/país + nicho → busque.
Priorize pins ESMERALDA (sem site próprio).

Fluxo 1 clique:
⚡ Gerar Prévia + Chamar no WhatsApp
→ link /previa/[slug]?ref=CODIGO

Pitch: “Montei uma prévia do seu negócio em 30s. Hoje só a criação; ${mensal}/mês após 30 dias, dual iFood, -10% no cardápio, cartãozinho e 0% por pedido.”`,
  },
  {
    id: "whatsapp-balcao",
    titulo: "Balcão / presencial",
    resumo: "Prévia no celular",
    texto: `No balcão: abra Prévia Rápida, digite o nome da loja e mostre no celular.

Fala:
“Em 30 segundos eu deixo o site do seu negócio no ar pra você ver. Se curtir, ativa com cartão — hoje só a criação; ${mensal}/mês depois de 30 dias, dual iFood, 10% off e cartãozinho, sem taxa por pedido.”

Feche com o link ?ref= e peça o WhatsApp pra mandar a prévia.`,
  },
  {
    id: "objecao-preco",
    titulo: "Objeção “está caro”",
    resumo: "Compare com marketplace",
    texto: `Resposta:
“Um mês de comissão do iFood/99 costuma passar de ${mensal}. no MyNewStore você mantém os apps e soma presença própria + WhatsApp/Pix com 0% por pedido. Hoje paga só a criação; a mensalidade ${mensal} começa após 30 dias e cobre hospedagem, suporte e TODAS as atualizações futuras — e eu te ajudo a montar a prévia agora.”

Ofereça subdomínio grátis no trial e mostre o simulador de economia.`,
  },
  {
    id: "followup-24h",
    titulo: "Follow-up 24h",
    resumo: "Não deixar esfriar",
    texto: `Template:
“Oi [Nome]! Ontem te mandei a prévia de [Loja]. Deu pra ver no celular? Se quiser, ajusto as cores com a logo de vocês hoje ainda. Hoje só a criação; ${mensal}/mês depois de 30 dias (hospedagem + suporte + todas as atualizações), sem taxa por pedido.”

Anexe de novo /previa/…?ref=CODIGO. Se não responder em 3 dias, mude o ângulo pra economia vs iFood + dual + cartãozinho.`,
  },
  {
    id: "conteudo-organico",
    titulo: "Reels / TikTok orgânico",
    resumo: "Gancho + QUERO",
    texto: `Roteiro 40s:
1) Gancho: “Negócio sem site em 2026?”
2) Problema: depende só de iFood/Instagram.
3) Solução: MyNewStore monta prévia em minutos · hoje só criação · ${mensal}/mês após 30 dias (hospedagem + suporte + updates) · dual iFood · -10% · cartãozinho · 0% por pedido.
4) CTA: comenta QUERO / link na bio com ?ref=.

Poste 1 Reels/dia na sua cidade + nicho. Responda QUERO com Prévia Rápida no mesmo dia.`,
  },
  {
    id: "bola-neve-vip",
    titulo: "Bola de neve VIP",
    resumo: "Ativações → ranking",
    texto: `Meta semanal: 5 prévias + 2 follow-ups + 1 indicação de parceiro.

Cada ativação:
• sobe VIP 1→7 (bônus até R$ 20k)
• gera ${comissao}/mês eterno
• alimenta o Top 10 (1º R$ 3.000)

Checklist diário: Hunter Global (pins verdes) → Prévia → WhatsApp → follow-up → convite parceiro (${bonus}).`,
  },
];

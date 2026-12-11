/**
 * Treinamento & Scripts de Venda — módulos 1–5, scripts 1–6 e vídeos (placeholder).
 * Textos oficiais MYN (https://mynewstore.com.br).
 */

export type TreinamentoModulo = {
  id: string;
  n: number;
  titulo: string;
  resumo: string;
  pontos: string[];
};

export type ScriptVendaOficial = {
  id: string;
  n: number;
  titulo: string;
  canal: string;
  texto: string;
};

export type YoutubePlaceholder = {
  id: string;
  titulo: string;
  duracao: string;
  modulo: number;
};

/** Módulos oficiais 1–5 (Operação Resgate + carreira). */
export const TREINAMENTO_MODULOS: TreinamentoModulo[] = [
  {
    id: "mod-1",
    n: 1,
    titulo: "Prospecte no iFood e no Maps",
    resumo:
      "Liste restaurantes e comércios locais. Aborde com script pronto e seu ?ref=.",
    pontos: [
      "Use Hunter Concorrência ou Hunter Global Mapa.",
      "Priorize quem não tem site próprio.",
      "Salve WhatsApp e cidade antes de mandar a prévia.",
    ],
  },
  {
    id: "mod-2",
    n: 2,
    titulo: "Mostre a Prévia Rápida",
    resumo:
      "Em segundos monte um site do nicho com mídias 4K e envie no WhatsApp.",
    pontos: [
      "Prévia Rápida: nome + nicho + cidade → link pronto.",
      "Fotos e fundo 4K entram automáticos por nicho.",
      "Sempre envie com ?ref=SEU_CODIGO.",
    ],
  },
  {
    id: "mod-3",
    n: 3,
    titulo: "Método do Cartãozinho de 10%",
    resumo:
      "Passo central: o dono mantém iFood/99 e resgata margem no canal próprio.",
    pontos: [
      "Mantenha iFood e 99Food ligados — eles trazem cliente novo.",
      "No site/WhatsApp próprio, ofereça 10% mais barato que no app.",
      "Cartãozinho impresso em TODA sacola de entrega.",
      "Cliente chama no WhatsApp → fecha com Pix (0% por pedido).",
    ],
  },
  {
    id: "mod-4",
    n: 4,
    titulo: "Feche com Prévia Detalhada + planos oficiais",
    resumo:
      "Peça a logo, mostre Vision 4K e feche nos planos R$ 100 / R$ 200.",
    pontos: [
      "Plano subdomínio: R$ 100 hoje + R$ 70/mês após 30 dias.",
      "Plano .com.br: R$ 200 hoje + R$ 70/mês após 30 dias.",
      "0% comissão da plataforma nas vendas · Pix direto · Uber ou entrega própria.",
      "IA Vision / Estúdio 4K para fotos de cardápio nítidas.",
    ],
  },
  {
    id: "mod-5",
    n: 5,
    titulo: "Bola de neve VIP + rede 10%",
    resumo:
      "Cada ativação sobe VIP e gera R$ 20/mês eternos. Indique parceiros.",
    pontos: [
      "R$ 20/mês eternos por loja ativa (depois do trial de 30 dias).",
      "Saque com trava de 7 dias (CDC Art. 49).",
      "Indique parceiros: 10% sobre o ganho líquido do indicado.",
      "Convite oficial: https://mynewstore.com.br/parceiros?ref=SEU_CODIGO",
    ],
  },
];

/**
 * Scripts oficiais 1–6 — texto exato para copiar (pt-BR simples).
 * Preços: R$ 100 / R$ 200 + R$ 70 após 30 dias · 0% taxa por pedido.
 */
export const SCRIPTS_VENDA_OFICIAIS: ScriptVendaOficial[] = [
  {
    id: "script-1",
    n: 1,
    titulo: "Script 1 — Presencial (balcão / visita)",
    canal: "Presencial",
    texto: `Olá! Sou parceiro MYN — a gente monta o site ou a loja online do seu negócio em minutos, com fotos 4K e visual profissional.

Você escolhe o visual, eu mostro a prévia agora no celular e te mando o link. Se gostar, ativa com cartão:

• Subdomínio: R$ 100 hoje
• Domínio .com.br: R$ 200 hoje
• Depois: R$ 70/mês só após 30 dias (hospedagem, suporte e todas as atualizações)

Pix direto na sua conta · 0% de comissão por pedido · entrega Uber ou a sua própria.

Quer que eu monte a prévia com o nome da sua empresa agora?`,
  },
  {
    id: "script-2",
    n: 2,
    titulo: "Script 2 — WhatsApp (primeira mensagem)",
    canal: "WhatsApp",
    texto: `Oi! Tudo bem?
Sou parceiro MYN e monto sites/lojas digitais pra negócios locais — com fotos 4K e Pix sem comissão.

Em poucos minutos crio uma prévia com o nome da sua empresa. Se curtir, ativa assim:
• R$ 100 (subdomínio) ou R$ 200 (.com.br) hoje
• R$ 70/mês só depois de 30 dias
• 0% por pedido · Pix direto · Uber ou entrega própria

Posso montar a prévia agora e te mandar o link? É só me passar:
1) Nome do negócio
2) WhatsApp de atendimento
3) Cidade`,
  },
  {
    id: "script-3",
    n: 3,
    titulo: "Script 3 — Follow-up 24h",
    canal: "WhatsApp",
    texto: `Oi [Nome]! Ontem te mandei a prévia de [Loja]. Deu pra ver no celular?

Se quiser, ajusto as cores com a logo de vocês hoje ainda. Resumo rápido:
• Hoje só a criação: R$ 100 ou R$ 200
• R$ 70/mês só após 30 dias (hospedagem + suporte + atualizações)
• 0% por pedido · Pix direto · Uber ou entrega própria

Link de novo: [LINK DA PRÉVIA]

Qualquer dúvida é só responder aqui.`,
  },
  {
    id: "script-4",
    n: 4,
    titulo: "Script 4 — Objeção Apps de Entrega Tradicionais",
    canal: "Objeção",
    texto: `Entendo — Apps de Entrega Tradicionais trazem cliente novo. A ideia não é desligar esses apps.

No MYN você mantém a captação e soma o canal próprio (site + WhatsApp + Pix):
• Nos Apps de Entrega Tradicionais a comissão costuma ficar perto de 27% por pedido
• No canal próprio MYN: 0% de comissão · Pix direto na sua conta na hora
• Diferente de Cardápios Antigos / Engessados: 100% pelo celular em 2 minutos, vitrine 4K + IA nas fotos
• Cardápio 10% mais barato + cartãozinho na sacola → o cliente pede de novo pelo seu WhatsApp

Hoje paga só a criação (R$ 100 ou R$ 200). R$ 70/mês só após 30 dias de carência. Delivery + agenda + domínio .com.br no Google.

Quer ver a conta com a prévia do seu negócio no celular?`,
  },
  {
    id: "script-5",
    n: 5,
    titulo: "Script 5 — Reels / TikTok",
    canal: "Reels / TikTok",
    texto: `Seu negócio ainda sem site ou cardápio digital?

Eu sou parceiro MYN: monto a prévia em minutos, com fotos 4K.
Ativação R$ 100 (subdomínio) ou R$ 200 (.com.br) + R$ 70/mês só depois de 30 dias.
Zero taxa por pedido. Pix direto. Entrega Uber ou própria.

Comenta “QUERO” ou chama no link da bio que eu monto a sua prévia agora e te mando no WhatsApp.`,
  },
  {
    id: "script-6",
    n: 6,
    titulo: "Script 6 — Fechamento Cartãozinho (Operação Resgate)",
    canal: "Fechamento",
    texto: `Olha só a conta: Apps de Entrega Tradicionais costumam ficar perto de 27% por pedido. Cardápios Antigos / Engessados exigem PC, visual genérico e planos caros.

No MYN você mantém a captação dos apps e soma o site próprio — hoje só a criação (R$ 100 ou R$ 200); R$ 70/mês só após 30 dias (hospedagem + suporte + atualizações), 0% de comissão, Pix na hora, vitrine 4K + IA, delivery + agenda + Google.

No cardápio próprio oferece 10% de desconto. Mesmo com o desconto, sobra cerca de +17% a mais no bolso em cada venda (27% − 10%).

Método: cartãozinho na sacola → cliente chama no WhatsApp → pedido no MYN com Pix.

Quer que eu monte a prévia e o texto do cartãozinho agora?`,
  },
];

/** Cards de vídeo YouTube (placeholder até URLs oficiais). */
export const TREINAMENTO_YOUTUBE_PLACEHOLDERS: YoutubePlaceholder[] = [
  {
    id: "yt-1",
    titulo: "Módulo 1 — Como prospectar no iFood e no Maps",
    duracao: "08:00",
    modulo: 1,
  },
  {
    id: "yt-2",
    titulo: "Módulo 2 — Prévia Rápida e mídias 4K",
    duracao: "06:30",
    modulo: 2,
  },
  {
    id: "yt-3",
    titulo: "Módulo 3 — Método do Cartãozinho de 10%",
    duracao: "10:00",
    modulo: 3,
  },
  {
    id: "yt-4",
    titulo: "Módulo 4 — Fechar nos planos R$ 100 / R$ 200",
    duracao: "07:45",
    modulo: 4,
  },
  {
    id: "yt-5",
    titulo: "Módulo 5 — VIP, saque 7 dias e rede 10%",
    duracao: "09:15",
    modulo: 5,
  },
];

/** Texto do cartãozinho impresso (sacola). */
export const CARTAOZINHO_IMPRESSO_OFICIAL = `PEÇA PELO WHATSAPP E GANHE 10% OFF
Mais barato que nos Apps de Entrega Tradicionais!

WhatsApp: [NÚMERO DA LOJA]
Site / cardápio: [LINK DA LOJA]

Pix direto · 0% de comissão · sem taxa de aplicativo.
Coloque este cartãozinho em TODA sacola.`;

/**
 * Treinamento & Scripts de Venda — módulos 1–5 e scripts 1–7.
 * Oferta oficial: subdomínio R$ 0 hoje + 30 dias grátis; .com.br a partir de R$ 50.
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

export type ChecklistAcao =
  | "perfil"
  | "concorrencia"
  | "whatsapp"
  | "previas"
  | "criar";

export type ChecklistPasso = {
  id: string;
  titulo: string;
  detalhe: string;
  acao: ChecklistAcao;
};

function linkVenda(codigo?: string) {
  const code = String(codigo || "").trim();
  return code
    ? `https://mynewstore.com.br/?ref=${encodeURIComponent(code)}`
    : "https://mynewstore.com.br/";
}

function linkConvite(codigo?: string) {
  const code = String(codigo || "").trim();
  return code
    ? `https://mynewstore.com.br/parceiros?ref=${encodeURIComponent(code)}`
    : "https://mynewstore.com.br/parceiros";
}

/** Módulos 1–5 com o código real do parceiro já no texto. */
export function buildTreinamentoModulos(codigo?: string): TreinamentoModulo[] {
  const venda = linkVenda(codigo);
  const convite = linkConvite(codigo);
  return [
    {
      id: "mod-1",
      n: 1,
      titulo: "Ache o comércio e mande a prévia",
      resumo: "Não peça cadastro. A vitrine já vai no primeiro contato.",
      pontos: [
        "Abra o Hunter e escolha um comércio da sua cidade.",
        "Priorize quem não tem site. Quem já tem sistema entra no Script 7.",
        "Salve o WhatsApp e envie a prévia no mesmo minuto.",
      ],
    },
    {
      id: "mod-2",
      n: 2,
      titulo: "A prévia sai com o seu código",
      resumo: "Nome, nicho e cidade. O link já atribui a venda a você.",
      pontos: [
        "Prévia Rápida: nome + nicho + cidade → link pronto.",
        "Fotos e fundo 4K entram sozinhos pelo nicho.",
        `Envie este link: ${venda}`,
      ],
    },
    {
      id: "mod-3",
      n: 3,
      titulo: "Canal próprio, sem taxa por pedido",
      resumo: "O lojista pode manter os apps e receber o Pix na conta dele.",
      pontos: [
        "O site próprio não cobra comissão por pedido.",
        "O Pix cai direto na conta do lojista.",
        "Quem já pede no app passa a ter um segundo caminho, o da loja.",
      ],
    },
    {
      id: "mod-4",
      n: 4,
      titulo: "Feche na oferta oficial",
      resumo:
        "Subdomínio grátis hoje. Domínio .com.br a partir de R$ 50.",
      pontos: [
        "Ativação subdomínio MYN: R$ 0,00 (Grátis) hoje + 30 dias grátis para testar + R$ 70/mês após 30 dias. 0% de comissão por pedido.",
        "Ativação domínio .com.br: a partir de R$ 50 hoje + R$ 70/mês após 30 dias.",
        "No site oficial a tabela cheia é R$ 300 no subdomínio e R$ 400 no .com.br.",
        "Vitrine 4K e Atendente IA no WhatsApp entram na mesma mensalidade.",
      ],
    },
    {
      id: "mod-5",
      n: 5,
      titulo: "Cada loja ativa paga R$ 20/mês",
      resumo: "A comissão começa depois dos 30 dias e segue enquanto a loja renovar.",
      pontos: [
        "R$ 20/mês por loja ativa, depois do período de teste.",
        "Saque com trava de 7 dias (CDC Art. 49).",
        "Indique parceiros: 10% sobre o ganho líquido do indicado.",
        `Convite: ${convite}`,
      ],
    },
  ];
}

/** Scripts 1–7 prontos para copiar ou abrir no WhatsApp. */
export function buildScriptsVenda(codigo?: string): ScriptVendaOficial[] {
  const link = linkVenda(codigo);
  return [
    {
      id: "script-1",
      n: 1,
      titulo: "Script 1 — No balcão",
      canal: "Presencial",
      texto: `Oi! Já deixei a vitrine da sua loja pronta neste celular.

No subdomínio MYN a ativação é R$ 0,00 hoje, grátis, e você testa 30 dias. Depois, R$ 70 por mês, sem comissão por pedido. O Pix cai na sua conta.

Se quiser o domínio .com.br, a ativação começa em R$ 50 hoje. A mensalidade de R$ 70 também só depois dos 30 dias.

Abre aqui: ${link}`,
    },
    {
      id: "script-2",
      n: 2,
      titulo: "Script 2 — Primeira mensagem",
      canal: "WhatsApp",
      texto: `Oi! Montei a prévia da sua loja e já te mando o link.

Hoje o subdomínio sai de graça (R$ 0,00) e você testa 30 dias. Depois é R$ 70 por mês, com 0% por pedido e Pix na sua conta. O domínio .com.br começa em R$ 50 hoje.

${link}`,
    },
    {
      id: "script-3",
      n: 3,
      titulo: "Script 3 — No dia seguinte",
      canal: "WhatsApp",
      texto: `Oi! Te mandei a prévia ontem. Conseguiu abrir no celular?

A oferta continua igual: subdomínio R$ 0,00 hoje, 30 dias grátis para testar, depois R$ 70/mês. Domínio .com.br a partir de R$ 50 hoje. Sem comissão por pedido.

${link}`,
    },
    {
      id: "script-4",
      n: 4,
      titulo: "Script 4 — Já usa app de entrega",
      canal: "WhatsApp",
      texto: `Pode continuar no app. A ideia é ter o seu site também, sem taxa por pedido.

No subdomínio a ativação é R$ 0,00 hoje, com 30 dias grátis. Depois, R$ 70/mês. O .com.br começa em R$ 50 hoje. O Pix cai na sua conta.

A prévia já está aqui: ${link}`,
    },
    {
      id: "script-5",
      n: 5,
      titulo: "Script 5 — Reels / TikTok",
      canal: "Reels / TikTok",
      texto: `Seu comércio ainda paga tabela cheia para ter site?

Com o meu link o subdomínio sai por R$ 0,00 hoje. Você testa 30 dias e só depois paga R$ 70 por mês, sem comissão por pedido. O .com.br começa em R$ 50.

Chama no WhatsApp que a prévia já vai pronta: ${link}`,
    },
    {
      id: "script-6",
      n: 6,
      titulo: "Script 6 — Fechamento",
      canal: "WhatsApp",
      texto: `No app a taxa fica em cada pedido. No seu site, 0% por pedido e o Pix cai na sua conta.

Ativação do subdomínio: R$ 0,00 hoje e 30 dias para testar. Depois, R$ 70/mês. Domínio .com.br a partir de R$ 50 hoje.

A prévia está pronta: ${link}`,
    },
    {
      id: "script-7",
      n: 7,
      titulo: "Script 7 — Migração de Sistema Atual",
      canal: "Já têm site",
      texto: `Vi que você já usa Anota AI, Goomer ou Cardápio Web. A MYN traz o cardápio inteiro em cerca de 2 minutos, com vitrine 4K e Atendente IA no WhatsApp.

A implantação do subdomínio é grátis: R$ 0,00 hoje, 30 dias para testar, depois R$ 70 por mês fixos. Sem comissão por pedido. O .com.br começa em R$ 50 hoje. Fica mais barato e mais moderno do que o sistema atual.

A prévia já está aqui: ${link}`,
    },
  ];
}

/** Cinco passos do primeiro fechamento. O estado de “feito” fica no navegador. */
export const CHECKLIST_FECHAMENTO_24H: ChecklistPasso[] = [
  {
    id: "pix",
    titulo: "Cadastre a chave Pix",
    detalhe: "Em Perfil, salve a chave para receber a comissão.",
    acao: "perfil",
  },
  {
    id: "previa",
    titulo: "Gere a primeira prévia no Hunter",
    detalhe: "Escolha um comércio da cidade e monte a vitrine agora.",
    acao: "concorrencia",
  },
  {
    id: "leads",
    titulo: "Aborde 20 leads",
    detalhe: "Mande a prévia pronta. Não peça dados antes do link.",
    acao: "whatsapp",
  },
  {
    id: "resposta",
    titulo: "Acompanhe quem abriu",
    detalhe: "Quem viu a vitrine hoje merece resposta hoje.",
    acao: "previas",
  },
  {
    id: "fechar",
    titulo: "Feche a primeira loja no mesmo dia",
    detalhe:
      "Subdomínio R$ 0,00 hoje, 30 dias grátis, depois R$ 70/mês.",
    acao: "criar",
  },
];

/** Texto do cartãozinho impresso (sacola). */
export const CARTAOZINHO_IMPRESSO_OFICIAL = `PEÇA PELO SITE E PAGUE COM PIX
Sem taxa de aplicativo.

WhatsApp: [NÚMERO DA LOJA]
Site: [LINK DA LOJA]

Pix direto na conta da loja · 0% de comissão por pedido.`;

export type CopyCampea = {
  id: string;
  titulo: string;
  selo: string;
  texto: string;
};

/** Três copys prontas, com nome do parceiro, loja e link já substituídos. */
export function buildCopysCampeas(opts: {
  nomeParceiro?: string;
  nomeLoja?: string;
  linkPrevia?: string;
  linkParceiro?: string;
}): CopyCampea[] {
  const nome = String(opts.nomeParceiro || "").trim() || "Parceiro MYN";
  const loja = String(opts.nomeLoja || "").trim() || "sua loja";
  const previa = String(opts.linkPrevia || "").trim();
  const oficial =
    String(opts.linkParceiro || "").trim() || "https://mynewstore.com.br";
  const link = previa || oficial;

  return [
    {
      id: "copy-choque-margem",
      titulo: "Copy 1 — Choque de Margem",
      selo: "iFood / 99Food",
      texto: `Oi! Aqui é ${nome}.

A cada R$ 10.000 que a ${loja} vende no iFood ou no 99Food, quase R$ 3.000 ficam com o app. Isso sai do caixa todo mês.

No painel MYN o pedido fica com você:

• 0% de comissão e Pix direto na sua conta
• Atendente IA 24h no WhatsApp
• IA Vision nas fotos do cardápio
• Esteira ao vivo e motoboy
• QR Code pronto para a sacola
• Tudo 100% pelo celular

A implantação é R$ 0 (Grátis) hoje, com 30 dias grátis para testar. Depois, R$ 70 por mês, fixos.

A prévia da ${loja} já está aqui: ${link}`,
    },
    {
      id: "copy-whatsapp-manual",
      titulo: "Copy 2 — Fuga de Clientes no WhatsApp Manual",
      selo: "Horário de pico",
      texto: `Oi! Aqui é ${nome}.

No horário de pico, a ${loja} perde venda enquanto alguém demora para mandar PDF ou foto no WhatsApp. O cliente não espera.

O pacote do painel responde no lugar:

• Cardápio digital 4K
• Atendente IA com memória dos clientes
• Pix direto, 0% por pedido
• IA Vision nas fotos
• Gestão ao vivo e QR Code na sacola

Implantação R$ 0 (Grátis) hoje e 30 dias grátis para testar.

Abre a prévia da ${loja}: ${link}`,
    },
    {
      id: "copy-migracao",
      titulo: "Copy 3 — Migração de Concorrentes",
      selo: "Anota AI / Goomer / Cardápio Web",
      texto: `Oi! Aqui é ${nome}.

Vi que a ${loja} usa Anota AI, Goomer ou Cardápio Web. Dá para sair do sistema antigo sem pagar implantação.

Na MYN a loja ganha:

• Vitrine 4K cinematográfica
• Atendente IA oficial no WhatsApp
• IA Vision nas fotos
• Pix direto, 0% por pedido, e SEO grátis no Google
• Painel 100% no celular

A migração é grátis (R$ 0) e você testa 30 dias.

A prévia da ${loja} já está aqui: ${link}`,
    },
  ];
}

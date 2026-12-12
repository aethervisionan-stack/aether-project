import { getDemoNiche } from "@/lib/saas/demo-niches";

export type FormatoEstudio = "9:16" | "1:1";

const FOTO = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2560&q=92&fm=jpg`;

const FOTOS_EXTRA: Record<string, string> = {
  barbearia: FOTO("photo-1503951914875-452162b0f3f1"),
  pix: FOTO("photo-1511707171634-5f897ff02aa9"),
};

const TITULOS: Record<string, string> = {
  hamburgueria: "HAMBURGUERIA: PARE DE PERDER 27% POR PEDIDO",
  pizzaria: "PIZZARIA: PARE DE PERDER 27% POR PEDIDO",
  marmitaria: "MARMITARIA: PARE DE PERDER 27% POR PEDIDO",
  acai: "AÇAÍ: PARE DE PERDER 27% POR PEDIDO",
  sushi: "SUSHI: PARE DE PERDER 27% POR PEDIDO",
  salao: "SALÃO: AGENDA CHEIA SEM TAXA",
  manicure: "UNHAS: AGENDA CHEIA SEM TAXA",
  bebidas: "DISK BEBIDAS SEM TAXA POR PEDIDO",
  barbearia: "BARBEARIA: AGENDA NO WHATSAPP SEM TAXA",
  pix: "PIX NA CONTA NA HORA",
  delivery: "SUA LOJA SEM TAXA POR PEDIDO",
};

export type EstudioCopy = {
  headline: string;
  subtitulo: string;
  oferta: string;
  nicho: string;
  formato: FormatoEstudio;
  foto4kUrl: string;
};

function semAcento(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function nichoDaMensagem(mensagem: string) {
  const texto = semAcento(mensagem);
  const regras: Array<[RegExp, string]> = [
    [/pizz/, "pizzaria"],
    [/hambur|burger|smash/, "hamburgueria"],
    [/marmit|quentinha/, "marmitaria"],
    [/acai/, "acai"],
    [/sushi|japones/, "sushi"],
    [/barbear|barber/, "barbearia"],
    [/unha|manicur|nail/, "manicure"],
    [/salao|cabelo|beleza/, "salao"],
    [/bebida|cervej/, "bebidas"],
    [/pix/, "pix"],
  ];
  for (const [regra, nicho] of regras) {
    if (regra.test(texto)) return nicho;
  }
  return "delivery";
}

export function foto4kDoNicho(nicho: string) {
  return (
    FOTOS_EXTRA[nicho] ||
    getDemoNiche(nicho)?.still4kUrl ||
    getDemoNiche("hamburgueria")?.still4kUrl ||
    FOTO("photo-1553979459-d2229ba7433b")
  );
}

export function copyLocalEstudio(
  mensagem: string,
  formato: FormatoEstudio,
): EstudioCopy {
  const nicho = nichoDaMensagem(mensagem);
  const preco = mensagem.match(/R\$\s*\d[\d.]*(?:,\d{2})?(?:\s+[A-Za-zÀ-ú]+){0,2}/);
  return {
    headline: TITULOS[nicho] || TITULOS.delivery,
    subtitulo: "Cardápio próprio com Pix direto. Taxa M Y N: R$ 0,00.",
    oferta: preco?.[0]?.replace(/\s+/g, " ").trim() || "0% de comissão",
    nicho,
    formato,
    foto4kUrl: foto4kDoNicho(nicho),
  };
}

export function roteiroLocal(mensagem: string) {
  const nicho = nichoDaMensagem(mensagem);
  const titulo = TITULOS[nicho] || TITULOS.delivery;
  return `GANCHO 0-3s
${titulo}

DEMONSTRAÇÃO 3-15s
Mostre o celular com a loja no ar, o pedido caindo e o Pix na conta. Pedido do afiliado: ${mensagem}

CHAMADA 15-25s
Chame para criar a loja em mynewstore.com.br. Fale 0% de comissão e Pix direto.

CENAS
1. Close no balcão do nicho ${nicho}.
2. Mockup do iPhone com o cardápio.
3. Notificação de Pix com taxa R$ 0,00.

LEGENDA
${titulo}
0% de comissão. Pix direto na conta.
mynewstore.com.br

HASHTAGS
#MYN #mynewstore #pix #semtaxa`;
}

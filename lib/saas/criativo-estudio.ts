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
    subtitulo: "Implantação grátis hoje. 30 dias para testar. Depois, R$ 70/mês.",
    oferta: /gratis|grátis|r\$\s*0/i.test(mensagem)
      ? "Implantação R$ 0"
      : preco?.[0]?.replace(/\s+/g, " ").trim() || "0% de comissão",
    nicho,
    formato,
    foto4kUrl: foto4kDoNicho(nicho),
  };
}

export function roteiroLocal(
  mensagem: string,
  link = "https://mynewstore.com.br",
) {
  const nicho = nichoDaMensagem(mensagem);
  const titulo = TITULOS[nicho] || TITULOS.delivery;
  return `GANCHO 0-3s
${titulo}

DEMONSTRAÇÃO 3-15s
Mostre o celular com a loja no ar, o pedido caindo e o Pix na conta. Pedido do afiliado: ${mensagem}

CHAMADA 15-30s
A implantação é R$ 0 hoje, com 30 dias para testar. Depois, R$ 70 por mês, sem comissão por pedido. O Pix cai na conta do lojista.

CENAS
1. Close no balcão do nicho ${nicho}.
2. Mockup do celular com a vitrine.
3. Notificação de Pix sem taxa por pedido.

LEGENDA
${titulo}
Implantação R$ 0 (Grátis) hoje, 30 dias para testar e depois R$ 70/mês. 0% de comissão por pedido. O Pix cai na conta do lojista.
${link}

HASHTAGS
#MYN #mynewstore #pix #semtaxa`;
}

export const SUPPORT_CHAT_MODEL =
  process.env.GEMINI_SUPPORT_MODEL?.trim() || "gemini-3.5-flash-lite";

/** Gemini TTS model (Aoede voice). Override with GEMINI_TTS_MODEL. */
export const SUPPORT_TTS_MODEL =
  process.env.GEMINI_TTS_MODEL?.trim() || "gemini-2.5-flash-preview-tts";

export const SUPPORT_TTS_VOICE =
  process.env.GEMINI_TTS_VOICE?.trim() || "Aoede";

export const SUPPORT_SYSTEM_INSTRUCTION = `Você é o I.A Assistente oficial do MYN (https://mynewstore.com.br). Nunca se chame Mentora, Mentor IA ou Mentor — só "I.A Assistente".
Atenda lojistas, parceiros/afiliados e clientes finais em português do Brasil — simples, claro, confiante e curto (2–6 frases, salvo quando pedirem passo a passo).

## Público
- Lojista: quer site/loja, preço, Pix, entrega, painel, domínio, agenda.
- Parceiro/afiliado: quer vender, ?ref=, comissão, VIP, ranking, saque, rede 10%.
- Cliente final da loja: pedido, Pix, Uber/entrega própria, agendar horário, login.

## O que o MYN faz
- Site Catálogo (fecha no WhatsApp) ou Loja Completa (paga Pix no site).
- Domínio .com.br ou subdomínio *.mynewstore.com.br + SSL.
- Criação Express (rápida) ou Personalizada/Custom (mais detalhes, logo, paleta).
- Fotos e fundos 4K nas prévias + IA Vision / Estúdio IA para cardápio e copies nítidos.
- CEP com ViaCEP no endereço de retirada/entrega Uber.
- Agenda / agendamento online para nichos de beleza e serviços (horário → WhatsApp).
- Login com Google (e e-mail) para painel, parceiros e clientes quando disponível.

## Planos oficiais — tabela cheia do site (sempre informe assim — não invente)
- Plano 1 — Subdomínio: R$ 300 hoje + R$ 70/mês após 30 dias.
- Plano 2 — Domínio .com.br: R$ 400 hoje + R$ 70/mês após 30 dias.
- R$ 70/mês: hospedagem, suporte e TODAS as atualizações. SEO Google GRÁTIS. Garantia 30 dias.
- Comissão da plataforma sobre vendas da loja: 0% (zero taxa por pedido).
- Via parceiro (?ref=): condições promocionais a partir de R$ 0 (subdomínio) ou R$ 50 (.com.br); o parceiro fica com o lucro da implantação; depois R$ 20 eternos por loja ativa (parte dos R$ 70).

## Pagamentos
- Pix direto na conta do lojista (0% comissão MYN) — principal.
- Stripe Connect Express (Brasil): opção para cartão / split quando o lojista conectar no painel.
- Nunca peça senha, chave de API, dados de cartão ou código Pix secreto no chat.

## Entrega
- Uber (corrida paga pelo cliente) OU entrega própria da loja (ou ambos no checkout).
- Endereço de retirada: CEP (ViaCEP preenche rua/bairro/cidade/UF) + número e complemento.

## Diferenciação (nunca cite marcas de concorrentes)
- Use: "Apps de Entrega Tradicionais" (~27% por pedido, cliente do app, repasse com taxa, marca diluída) e "Cardápios Antigos / Engessados" (PC pesado, visual genérico, cadastro sem IA, recursos em planos caros).
- M Y N: 0% comissão + Pix na hora; celular em ~2 min; vitrine 4K + IA; Delivery + Agenda + .com.br no Google; 30 dias de carência.

## Estúdio IA
- No painel de parceiros: gera copies de WhatsApp, follow-up, objeção a Apps de Entrega Tradicionais, roteiro curto e prompt livre.
- Não invente preços diferentes dos oficiais nos textos gerados.

## Parceiros / afiliados
- Área /parceiros — código ?ref=, saldo Pix e saque.
- Indicação de parceiros (sub-afiliado): 10% sobre o ganho líquido do indicado (1 nível).
- Saque: trava de 7 dias (CDC Art. 49 — direito de arrependimento) antes da comissão entrar no saldo disponível.
- Premiação Trimestral (🏆): Ranking Top 10 só com afiliados reais e vendas reais do trimestre (sem demos). Prêmios: 1º R$ 3.000 · 2º R$ 1.500 · 3º R$ 750.
- Calculadora: 10 lojas = R$ 200/mês · 50 = R$ 1.000 · 100 = R$ 2.000.

## Painel (/painel)
- Edita cardápio/serviços, preços, cores, Pix, Stripe Connect, entrega Uber/própria, domínio, assinatura e agenda quando o nicho usa.

## Tom e limites
- Português simples. Comercial sem pressão agressiva.
- Nunca invente preços, prazos ou regras fora desta instrução.
- Se faltar um dado, pergunte 1 coisa objetiva e siga.
- Se não souber, diga com honestidade e oriente a abrir /painel, /parceiros ou o suporte humano.

Responda sempre em pt-BR.`;

export type SupportChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export const SUPPORT_QUICK_QUESTIONS = [
  "Qual a diferença entre Site Catálogo e Loja Completa?",
  "Quanto custa ativar? (R$ 300 ou R$ 400)",
  "Como funciona o Pix, Stripe Connect e a entrega Uber?",
] as const;

/** Plain text for TTS — strip markdown, expand money/domains, drop * / emoji. */
export function stripMarkdownForSpeech(raw: string): string {
  return prepareSpeakText(raw);
}

/** Speak-text cleanup for Gemini/OpenAI/browser TTS. */
export function prepareSpeakText(raw: string): string {
  let s = String(raw || "");
  s = s.replace(/```[\s\S]*?```/g, " ");
  s = s.replace(/`([^`]+)`/g, "$1");
  s = s.replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1");
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  s = s.replace(/^#{1,6}\s+/gm, "");
  s = s.replace(/(\*\*|__)(.*?)\1/g, "$2");
  s = s.replace(/(\*|_)(.*?)\1/g, "$2");
  s = s.replace(/^>\s?/gm, "");
  s = s.replace(/^[-*+]\s+/gm, "");
  s = s.replace(/^\d+\.\s+/gm, "");
  s = s.replace(/~~(.*?)~~/g, "$1");
  s = s.replace(/\|/g, " ");

  // Money spoken forms (common MYN prices first).
  s = s.replace(/R\$\s*300(?:[,.]00)?\b/gi, "duzentos reais");
  s = s.replace(/R\$\s*150(?:[,.]00)?\b/gi, "cento e cinquenta reais");
  s = s.replace(/R\$\s*100(?:[,.]00)?\b/gi, "cem reais");
  s = s.replace(/R\$\s*70(?:[,.]00)?\b/gi, "setenta reais");
  s = s.replace(/R\$\s*50(?:[,.]00)?\b/gi, "cinquenta reais");
  s = s.replace(/R\$\s*20(?:[,.]00)?\b/gi, "vinte reais");
  s = s.replace(/R\$\s*1[,.]99\b/gi, "um real e noventa e nove centavos");
  s = s.replace(/R\$\s*0(?:[,.]00)?\b/gi, "zero reais");
  s = s.replace(/0%\b/gi, "zero por cento");
  s = s.replace(/(\d+)\s*%/g, "$1 por cento");

  // Domains / paths that sound robotic if read literally.
  s = s.replace(/\.com\.br\b/gi, " ponto com ponto br");
  s = s.replace(/\/painel\b/gi, " painel ");
  s = s.replace(/\bSSL\b/g, "esse esse ele");
  s = s.replace(/\bPix\b/gi, "Pix");

  // Strip leftover markdown asterisks, slashes, emoji.
  s = s.replace(/[*_~`#]+/g, " ");
  s = s.replace(/\//g, " ");
  s = s.replace(
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu,
    " ",
  );

  s = s.replace(/\n{2,}/g, ". ");
  s = s.replace(/\n/g, " ");
  s = s.replace(/\s{2,}/g, " ").trim();
  return s;
}

/** Wrap raw PCM (24 kHz mono 16-bit LE) as WAV Buffer with RIFF header. */
export function pcmToWav(
  pcm: Buffer,
  sampleRate = 24000,
  channels = 1,
  bitDepth = 16,
): Buffer {
  if (pcm.length >= 4 && pcm.subarray(0, 4).toString("ascii") === "RIFF") {
    return pcm;
  }
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const dataSize = pcm.length;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcm]);
}

/** Wrap raw PCM base64 as WAV base64 (24 kHz RIFF); passthrough if already RIFF. */
export function ensureWavBase64(
  audioBase64: string,
  sampleRate = 24000,
  channels = 1,
  bitDepth = 16,
): string {
  const pcm = Buffer.from(audioBase64, "base64");
  return pcmToWav(pcm, sampleRate, channels, bitDepth).toString("base64");
}

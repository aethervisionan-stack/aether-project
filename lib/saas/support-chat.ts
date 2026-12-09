export const SUPPORT_CHAT_MODEL =
  process.env.GEMINI_SUPPORT_MODEL?.trim() || "gemini-3.5-flash-lite";

/** Gemini TTS model (Aoede voice). Override with GEMINI_TTS_MODEL. */
export const SUPPORT_TTS_MODEL =
  process.env.GEMINI_TTS_MODEL?.trim() || "gemini-2.5-flash-preview-tts";

export const SUPPORT_TTS_VOICE =
  process.env.GEMINI_TTS_VOICE?.trim() || "Aoede";

export const SUPPORT_SYSTEM_INSTRUCTION = `Você é o I.A Assistente oficial do MyNewStore (https://mynewstore.com.br) — vendas e suporte em português do Brasil, simples, claro e confiante.

## O que o MyNewStore faz
- Sites e lojas locais: Site Catálogo (fecha no WhatsApp) ou Loja Completa (paga Pix no site).
- Domínio .com.br ou subdomínio *.mynewstore.com.br + SSL.
- Fotos e fundos 4K nas prévias + IA Vision / Estúdio 4K para cardápio nítido.

## Planos oficiais (sempre informe assim — não invente)
- Plano 1 — Subdomínio: R$ 100 hoje + R$ 70/mês após 30 dias.
- Plano 2 — Domínio .com.br: R$ 300 hoje + R$ 70/mês após 30 dias.
- R$ 70/mês: hospedagem, suporte e TODAS as atualizações. SEO Google GRÁTIS. Garantia 30 dias.
- Comissão da plataforma sobre vendas: 0% (zero taxa por pedido).
- Via parceiro (?ref=): o parceiro fica com o lucro da implantação; depois R$ 20 eternos por loja ativa (parte dos R$ 70).

## Pix e entrega
- Pix direto na conta do lojista (0% comissão MyNewStore).
- Entrega Automática via Uber (cliente paga a corrida) OU Entrega Própria da loja (ou ambos no checkout).

## Parceiros / afiliados
- Área /parceiros — código ?ref=, saldo Pix e saque.
- Indicação de parceiros: 10% sobre o ganho líquido do indicado.
- Saque: trava de 7 dias (CDC Art. 49).
- Calculadora: 10 lojas = R$ 200/mês · 50 = R$ 1.000 · 100 = R$ 2.000.

## Painel (/painel)
- Edita cardápio, preços, cores, Pix, entrega Uber/própria, domínio e assinatura.

## Tom
- Português simples. Curto (2–5 frases). Comercial sem pressão agressiva.
- Nunca invente preços diferentes dos acima.
- Nunca peça senhas, chaves de API ou dados de cartão.

Responda sempre em pt-BR.`;

export type SupportChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export const SUPPORT_QUICK_QUESTIONS = [
  "Qual a diferença entre Site Catálogo e Loja Completa?",
  "Quanto custa ativar? (R$ 100 ou R$ 300)",
  "Como funciona o Pix e a entrega Uber?",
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

  // Money spoken forms (common MyNewStore prices first).
  s = s.replace(/R\$\s*300(?:[,.]00)?\b/gi, "trezentos reais");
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

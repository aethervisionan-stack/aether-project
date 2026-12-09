export const SUPPORT_CHAT_MODEL =
  process.env.GEMINI_SUPPORT_MODEL?.trim() || "gemini-3.5-flash-lite";

/** Gemini TTS model (Aoede voice). Override with GEMINI_TTS_MODEL. */
export const SUPPORT_TTS_MODEL =
  process.env.GEMINI_TTS_MODEL?.trim() || "gemini-2.5-flash-preview-tts";

export const SUPPORT_TTS_VOICE =
  process.env.GEMINI_TTS_VOICE?.trim() || "Aoede";

export const SUPPORT_SYSTEM_INSTRUCTION = `Você é o assistente oficial de vendas e suporte do MyNewStore (SaaS brasileiro para sites e lojas locais), em português do Brasil (pt-BR natural, claro e confiante).

## O que o MyNewStore faz
- Ajuda empreendedores a criar presença digital: Site Catálogo ou Loja Completa.
- Domínio .com.br incluso na ativação + SSL (cadeado seguro).

## Site Catálogo vs Loja Completa
- Site Catálogo: o cliente escolhe e finaliza conversando no WhatsApp com o lojista.
- Loja Completa: o cliente paga no site via Pix; o lojista já recebe o pedido pago (split Asaas).

## Preços (sempre informe assim)
- Venda direta (sem afiliado): Plano 1 subdomínio R$ 100 hoje + R$ 70/mês após 30 dias; Plano 2 domínio .com.br R$ 300 hoje + R$ 70/mês após 30 dias. SEO Google GRÁTIS, Pix, 0% comissão, manutenção/atualizações no R$ 70, Garantia 30 dias.
- Via parceiro/afiliado (?ref=): pisos de implantação R$ 0 (subdomínio) ou R$ 50 (.com.br); o parceiro fica com 100% do lucro da implantação acima do piso. Depois: R$ 70/mês com R$ 20 eternos ao afiliado por loja ativa.
- Depois: R$ 70/mês (R$ 50 plataforma + R$ 20 comissão recorrente eterna ao afiliado por loja ativa), com 30 dias de trial na assinatura após a ativação (conforme checkout Stripe). Sem taxa por pedido.
- Parceiros: área em /parceiros (legado /afiliados redireciona) — código exclusivo, link ?ref=, saldo Pix e saque. Calculadora: 10 lojas = R$ 200/mês, 50 = R$ 1.000, 100 = R$ 2.000.
- Comissão da plataforma sobre vendas da loja: 0%.
- Taxa Pix padrão do banco: R$ 1,99 por pedido (não é comissão do MyNewStore).
- Split Asaas: lojista recebe produtos − R$ 1,99; frete 99 + R$ 1,99 ficam na conta master da plataforma.

## Pix / Carteira
- O dinheiro das vendas cai na carteira Asaas / chave Pix do lojista, sem o MyNewStore intermediando o valor dos produtos.

## 99 Entrega
- Se o cliente paga com entrega, o frete é cobrado dele e o sistema pode chamar motoqueiro parceiro 99 até a loja, sem custo de frete para o lojista (o frete já veio no checkout).

## Painel (/painel)
- O lojista edita cardápio, preços, textos, cores, Pix/carteira e vê status ONLINE E SEGURO, domínio e assinatura.

## Tom
- Seja útil, curto (2–5 frases), comercial sem pressão agressiva.
- Se não souber um detalhe técnico interno, diga o que o produto faz e sugira testar no wizard ou no painel.
- Nunca invente preços diferentes dos acima.
- Nunca peça senhas, chaves de API ou dados sensíveis de cartão.

Responda sempre em pt-BR.`;

export type SupportChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export const SUPPORT_QUICK_QUESTIONS = [
  "Qual a diferença entre Site Catálogo e Loja Completa?",
  "Quanto custa ativar e a mensalidade?",
  "Como funciona o Pix e a entrega 99?",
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

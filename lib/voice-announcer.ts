/**
 * Locutor do gerente de balcão. Usa só a voz nativa do aparelho (pt-BR).
 */

const STORAGE_KEY = "myn-gerente-voz";
const VOICE_EVENT = "myn-gerente-voz";

export type VoiceOrderAnnouncement = {
  customerName?: string;
  items?: { nome: string; qty: number }[];
  total: number;
  payMethod?: string;
  fulfillment?: string;
};

export function isManagerVoiceEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(STORAGE_KEY) !== "0";
}

export function setManagerVoiceEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  window.dispatchEvent(new Event(VOICE_EVENT));
}

export function subscribeManagerVoice(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  window.addEventListener(VOICE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(VOICE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}

function spokenMoney(value: number): string {
  const amount = Number.isFinite(value) ? value : 0;
  const reais = Math.floor(Math.abs(amount));
  const centavos = Math.round((Math.abs(amount) - reais) * 100);
  const reaisLabel = reais === 1 ? "1 real" : `${reais} reais`;
  if (centavos <= 0) return reaisLabel;
  const centLabel = centavos === 1 ? "1 centavo" : `${centavos} centavos`;
  return `${reaisLabel} e ${centLabel}`;
}

function paymentLabel(payMethod?: string): string {
  if (payMethod === "card") return "no cartão";
  if (payMethod === "pix") return "no Pix";
  if (payMethod === "on_delivery") return "pelo WhatsApp";
  if (payMethod === "link") return "por link";
  return "confirmado";
}

function fulfillmentLabel(fulfillment?: string): string {
  return fulfillment === "pickup" ? "retirada no balcão" : "entrega";
}

function itemSummary(items?: { nome: string; qty: number }[]): string {
  const parts = (items || [])
    .filter((item) => item.nome)
    .slice(0, 4)
    .map((item) => `${Math.max(1, item.qty)} ${item.nome}`);
  return parts.length > 0 ? parts.join(", ") : "itens do pedido";
}

export function orderAnnouncementText(order: VoiceOrderAnnouncement): string {
  const nome = String(order.customerName || "").trim() || "cliente";
  return `Atenção, novo pedido confirmado de ${nome}: ${itemSummary(order.items)}. Total de ${spokenMoney(order.total)}, pagamento ${paymentLabel(order.payMethod)}, ${fulfillmentLabel(order.fulfillment)}.`;
}

function voiceScore(voice: SpeechSynthesisVoice): number {
  const lang = voice.lang.toLowerCase();
  const name = voice.name.toLowerCase();
  if (!lang.startsWith("pt")) return -1;
  let score = lang.startsWith("pt-br") ? 50 : 15;
  if (
    name.includes("natural") ||
    name.includes("neural") ||
    name.includes("premium") ||
    name.includes("enhanced")
  ) {
    score += 30;
  }
  if (name.includes("google") || name.includes("microsoft")) score += 8;
  if (
    name.includes("luciana") ||
    name.includes("francisca") ||
    name.includes("antonio") ||
    name.includes("antônio")
  ) {
    score += 6;
  }
  if (voice.localService) score += 2;
  return score;
}

function bestPtBrVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  let best: SpeechSynthesisVoice | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const score = voiceScore(voice);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

function withVoices(run: (voices: SpeechSynthesisVoice[]) => void): void {
  const synth = window.speechSynthesis;
  const ready = synth.getVoices();
  if (ready.length > 0) {
    run(ready);
    return;
  }
  const onVoices = () => {
    synth.removeEventListener("voiceschanged", onVoices);
    run(synth.getVoices());
  };
  synth.addEventListener("voiceschanged", onVoices);
  synth.getVoices();
}

export function speakPtBr(text: string, opts?: { interrupt?: boolean }): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const phrase = text.replace(/\s+/g, " ").trim();
  if (!phrase) return;
  withVoices((voices) => {
    if (opts?.interrupt) window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.lang = "pt-BR";
    utterance.rate = 1.02;
    utterance.volume = 1;
    const voice = bestPtBrVoice(voices);
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  });
}

/** Announces a confirmed order. Stays quiet when the merchant turned the voice off. */
export function announceOrderByVoice(order: VoiceOrderAnnouncement): void {
  if (!isManagerVoiceEnabled()) return;
  speakPtBr(orderAnnouncementText(order));
}

export function testManagerVoice(): void {
  speakPtBr(
    "Olá. Eu sou o gerente da sua loja. Vou avisar em voz alta cada pedido confirmado.",
    { interrupt: true },
  );
}

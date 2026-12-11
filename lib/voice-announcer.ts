/**
 * Locutor do gerente de balcão. Usa só a voz nativa do aparelho (pt-BR).
 * Preferências ficam neste aparelho (localStorage).
 */

const ENABLED_KEY = "myn-gerente-voz";
const SETTINGS_KEY = "myn-gerente-voz-ajustes";
const VOICE_EVENT = "myn-gerente-voz";

export type VoiceRate = "normal" | "fast";

export type VoiceSettings = {
  /** Empty uses the best Portuguese voice on the device. */
  voiceURI: string;
  rate: VoiceRate;
  readExtras: boolean;
};

export type ListedVoice = {
  id: string;
  label: string;
  lang: string;
};

export type VoiceOrderAnnouncement = {
  customerName?: string;
  items?: { nome: string; qty: number }[];
  total: number;
  payMethod?: string;
  fulfillment?: string;
  notes?: string;
  address?: string;
};

const DEFAULT_SETTINGS: VoiceSettings = {
  voiceURI: "",
  rate: "normal",
  readExtras: true,
};

export function isManagerVoiceEnabled(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(ENABLED_KEY) !== "0";
}

export function setManagerVoiceEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ENABLED_KEY, enabled ? "1" : "0");
  window.dispatchEvent(new Event(VOICE_EVENT));
}

export function getVoiceSettings(): VoiceSettings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VoiceSettings>;
    return {
      voiceURI: typeof parsed.voiceURI === "string" ? parsed.voiceURI : "",
      rate: parsed.rate === "fast" ? "fast" : "normal",
      readExtras: parsed.readExtras !== false,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function setVoiceSettings(partial: Partial<VoiceSettings>): VoiceSettings {
  const next = { ...getVoiceSettings(), ...partial };
  if (typeof window === "undefined") return next;
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(VOICE_EVENT));
  return next;
}

export function subscribeManagerVoice(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === ENABLED_KEY || event.key === SETTINGS_KEY) listener();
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
  const base = `Atenção, novo pedido confirmado de ${nome}: ${itemSummary(order.items)}. Total de ${spokenMoney(order.total)}, pagamento ${paymentLabel(order.payMethod)}, ${fulfillmentLabel(order.fulfillment)}.`;
  if (!getVoiceSettings().readExtras) return base;
  const extras: string[] = [];
  const notes = String(order.notes || "").trim();
  const address = String(order.address || "").trim();
  if (notes) extras.push(`Observação: ${notes}`);
  if (address && order.fulfillment !== "pickup") {
    extras.push(`Endereço: ${address}`);
  }
  return extras.length > 0 ? `${base} ${extras.join(". ")}.` : base;
}

function voiceId(voice: SpeechSynthesisVoice): string {
  return voice.voiceURI || voice.name;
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

export function listPortugueseVoices(): ListedVoice[] {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.lang.toLowerCase().startsWith("pt"))
    .sort((a, b) => voiceScore(b) - voiceScore(a))
    .map((voice) => ({
      id: voiceId(voice),
      label: `${voice.name} · ${voice.lang}`,
      lang: voice.lang,
    }));
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  preferredId: string,
): SpeechSynthesisVoice | null {
  if (preferredId) {
    const chosen = voices.find((voice) => voiceId(voice) === preferredId);
    if (chosen) return chosen;
  }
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
  const settings = getVoiceSettings();
  withVoices((voices) => {
    if (opts?.interrupt) window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(phrase);
    const voice = pickVoice(voices, settings.voiceURI);
    utterance.lang = voice?.lang || "pt-BR";
    utterance.rate = settings.rate === "fast" ? 1.16 : 1;
    utterance.volume = 1;
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  });
}

/** Announces a confirmed order. Stays quiet when the merchant paused the voice. */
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

/** Speaks a sample order even when automatic announcements are paused. */
export function testStoreOrderVoice(order: VoiceOrderAnnouncement): void {
  speakPtBr(orderAnnouncementText(order), { interrupt: true });
}

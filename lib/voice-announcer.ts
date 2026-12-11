/**
 * Locutor do gerente de balcão. Usa só a voz nativa do aparelho (pt-BR).
 * Preferências ficam neste aparelho (localStorage).
 */

const ENABLED_KEY = "myn-gerente-voz";
const SETTINGS_KEY = "myn-gerente-voz-ajustes";
const ANNOUNCED_KEY = "myn-gerente-voz-anunciados";
const VOICE_EVENT = "myn-gerente-voz";
const QUEUE_GAP_MS = 700;
const WATCHDOG_MS = 15_000;
const BURST_MIN = 3;
const ANNOUNCED_LIMIT = 200;
const NORMAL_RATE = 1;
const FAST_RATE = 1.65;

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
  id?: string;
  /** Número curto falado no modo turbo. Sem isso, usa o começo do id. */
  orderNumber?: string;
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

let sharedAudio: AudioContext | null = null;

/** Prime speech and the audio graph inside a click, so later playback is allowed. */
export function unlockBrowserAudio(): void {
  if (typeof window === "undefined") return;
  try {
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance(""));
  } catch {
    /* o navegador recusou a fala vazia */
  }
  try {
    const Ctx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!sharedAudio || sharedAudio.state === "closed") sharedAudio = new Ctx();
    void sharedAudio.resume();
  } catch {
    /* este aparelho não abriu o contexto de áudio */
  }
}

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

function itemSummary(
  items?: { nome: string; qty: number; complementos?: { nome: string }[] }[],
): string {
  const parts = (items || [])
    .filter((item) => item.nome)
    .slice(0, 4)
    .map((item) => {
      const extras = (item.complementos || [])
        .map((row) => row.nome)
        .filter(Boolean)
        .slice(0, 3)
        .join(", ");
      const base = `${Math.max(1, item.qty)} ${item.nome}`;
      return extras ? `${base} com ${extras}` : base;
    });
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

type SpeechJob =
  | { kind: "order"; order: VoiceOrderAnnouncement; repeat?: boolean }
  | { kind: "text"; text: string };

let queue: SpeechJob[] = [];
let speaking = false;
let currentKind: SpeechJob["kind"] | null = null;
let activeToken = 0;
let gapTimer: number | null = null;
let watchdogTimer: number | null = null;
let lastOrder: VoiceOrderAnnouncement | null = null;

function cleanPhrase(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Drops markdown, hashes and raw URLs so the voice reads a spoken sentence. */
export function spokenForConversation(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/www\.\S+/gi, "")
    .replace(/[#*_`>~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

let liveSpeakToken = 0;

/** Stops the current spoken line immediately so the merchant can talk over it. */
export function interruptForLiveCall(): void {
  liveSpeakToken += 1;
  silenceSpeechQueue();
}

/** Speaks a live reply and calls back when the browser finishes or is cut off. */
export function speakConversational(text: string, onend?: () => void): void {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    onend?.();
    return;
  }
  const phrase = spokenForConversation(text);
  if (!phrase) {
    onend?.();
    return;
  }
  liveSpeakToken += 1;
  silenceSpeechQueue();
  const token = liveSpeakToken;
  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(phrase);
  const settings = getVoiceSettings();
  const voice = pickVoice(synth.getVoices(), settings.voiceURI);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang || "pt-BR";
  utterance.volume = 1;
  utterance.pitch = 1;
  utterance.rate = settings.rate === "fast" ? FAST_RATE : NORMAL_RATE;
  const finish = () => {
    if (token !== liveSpeakToken) return;
    onend?.();
  };
  utterance.onend = finish;
  utterance.onerror = finish;
  try {
    if (sharedAudio && sharedAudio.state === "suspended") void sharedAudio.resume();
  } catch {
    /* o contexto já estava ativo */
  }
  synth.speak(utterance);
}

function loadAnnouncedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ANNOUNCED_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string" && id.length > 0);
  } catch {
    return [];
  }
}

function saveAnnouncedIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  const trimmed = ids.slice(-ANNOUNCED_LIMIT);
  window.localStorage.setItem(ANNOUNCED_KEY, JSON.stringify(trimmed));
}

export function wasOrderAnnounced(id: string): boolean {
  const key = id.trim();
  if (!key) return false;
  return loadAnnouncedIds().includes(key);
}

/** Remember ids that are already on the board so a reload does not read them again. */
export function markOrdersAnnounced(ids: string[]): void {
  const incoming = ids.map((id) => id.trim()).filter(Boolean);
  if (incoming.length === 0 || typeof window === "undefined") return;
  const merged = loadAnnouncedIds();
  for (const id of incoming) {
    if (!merged.includes(id)) merged.push(id);
  }
  saveAnnouncedIds(merged);
}

function rememberAnnounced(id: string | undefined): void {
  const key = String(id || "").trim();
  if (!key) return;
  const ids = loadAnnouncedIds().filter((item) => item !== key);
  ids.push(key);
  saveAnnouncedIds(ids);
}

function spokenTicket(order: VoiceOrderAnnouncement): string {
  const explicit = String(order.orderNumber || "").trim();
  if (explicit) return explicit;
  const compact = String(order.id || "").replace(/[^a-z0-9]/gi, "");
  if (compact.length >= 4) return compact.slice(0, 4).toUpperCase();
  return compact.toUpperCase() || "novo";
}

function itemsAndExtras(order: VoiceOrderAnnouncement): string {
  const items = itemSummary(order.items);
  if (!getVoiceSettings().readExtras) return items;
  const notes = String(order.notes || "").trim();
  if (!notes) return items;
  const short = notes.length > 80 ? `${notes.slice(0, 77)}...` : notes;
  return `${items}, ${short}`;
}

function pendingOrderCount(): number {
  return queue.filter((job) => job.kind === "order").length;
}

function turboAnnouncement(order: VoiceOrderAnnouncement, pending: number): string {
  const nome = String(order.customerName || "").trim() || "cliente";
  return `Atenção, ${pending} pedidos na fila! Pedido ${spokenTicket(order)}, ${nome}: ${itemsAndExtras(order)}, ${fulfillmentLabel(order.fulfillment)}.`;
}

function jobText(job: SpeechJob): string {
  if (job.kind === "text") return job.text;
  const pending = pendingOrderCount();
  if (pending >= BURST_MIN) return turboAnnouncement(job.order, pending);
  return orderAnnouncementText(job.order);
}

function clearWatchdog(): void {
  if (watchdogTimer !== null) {
    window.clearTimeout(watchdogTimer);
    watchdogTimer = null;
  }
}

function clearGap(): void {
  if (gapTimer !== null) {
    window.clearTimeout(gapTimer);
    gapTimer = null;
  }
}

function finishUtterance(token: number): void {
  if (token !== activeToken || !speaking) return;
  speaking = false;
  currentKind = null;
  clearWatchdog();
  gapTimer = window.setTimeout(() => {
    gapTimer = null;
    pumpQueue();
  }, QUEUE_GAP_MS);
}

function pumpQueue(): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  if (speaking || gapTimer !== null || queue.length === 0) return;
  const job = queue[0];
  if (!job) return;
  const phrase = cleanPhrase(jobText(job));
  if (!phrase) {
    queue.shift();
    pumpQueue();
    return;
  }
  speaking = true;
  currentKind = job.kind;
  queue.shift();
  if (job.kind === "order") rememberAnnounced(job.order.id);
  const token = ++activeToken;
  const synth = window.speechSynthesis;
  let started = false;
  const begin = (voices: SpeechSynthesisVoice[]) => {
    if (started || token !== activeToken) return;
    started = true;
    synth.removeEventListener("voiceschanged", onVoices);
    const settings = getVoiceSettings();
    const utterance = new SpeechSynthesisUtterance(phrase);
    const voice = pickVoice(voices, settings.voiceURI);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "pt-BR";
    utterance.volume = 1;
    utterance.pitch = 1;
    utterance.rate = settings.rate === "fast" ? FAST_RATE : NORMAL_RATE;
    utterance.onend = () => finishUtterance(token);
    utterance.onerror = () => finishUtterance(token);
    clearWatchdog();
    watchdogTimer = window.setTimeout(() => {
      if (token !== activeToken) return;
      synth.cancel();
      finishUtterance(token);
    }, WATCHDOG_MS);
    synth.speak(utterance);
  };
  const onVoices = () => begin(synth.getVoices());
  const ready = synth.getVoices();
  if (ready.length > 0) {
    begin(ready);
    return;
  }
  synth.addEventListener("voiceschanged", onVoices);
  synth.getVoices();
  window.setTimeout(() => begin(synth.getVoices()), 400);
}

function enqueue(job: SpeechJob): void {
  queue.push(job);
  pumpQueue();
}

export function speakPtBr(text: string, opts?: { interrupt?: boolean }): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const phrase = cleanPhrase(text);
  if (!phrase) return;
  const ordersWaiting =
    currentKind === "order" || queue.some((job) => job.kind === "order");
  if (opts?.interrupt && !ordersWaiting) {
    activeToken += 1;
    speaking = false;
    currentKind = null;
    clearWatchdog();
    clearGap();
    window.speechSynthesis.cancel();
    queue = queue.filter((job) => job.kind === "order");
    queue.unshift({ kind: "text", text: phrase });
    pumpQueue();
    return;
  }
  enqueue({ kind: "text", text: phrase });
}

/** Announces a confirmed order. Stays quiet when the merchant paused the voice. */
export function announceOrderByVoice(order: VoiceOrderAnnouncement): void {
  if (typeof window === "undefined" || !isManagerVoiceEnabled()) return;
  const id = String(order.id || "").trim();
  if (id && wasOrderAnnounced(id)) return;
  if (
    id &&
    queue.some(
      (job) => job.kind === "order" && !job.repeat && job.order.id === id,
    )
  ) {
    return;
  }
  lastOrder = order;
  enqueue({ kind: "order", order });
}

export function repeatLastOrder(): void {
  if (!lastOrder) {
    speakPtBr("Ainda não há um pedido recente para repetir.", { interrupt: true });
    return;
  }
  queue.unshift({ kind: "order", order: lastOrder, repeat: true });
  pumpQueue();
}

/** Drops every pending line and stops the one that is playing. */
export function silenceSpeechQueue(): void {
  if (typeof window === "undefined") return;
  activeToken += 1;
  queue = [];
  speaking = false;
  currentKind = null;
  clearWatchdog();
  clearGap();
  window.speechSynthesis?.cancel();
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

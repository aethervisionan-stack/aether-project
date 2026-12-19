/**
 * Locutor do gerente de balcão. Usa só a voz nativa do aparelho (pt-BR).
 * Preferências ficam neste aparelho (localStorage).
 */

const ENABLED_KEY = "myn-gerente-voz";
const SETTINGS_KEY = "myn-gerente-voz-ajustes";
const VOICE_EVENT = "myn-gerente-voz";
const KITCHEN_AUDIO_EVENT = "myn-cozinha-audio";
const QUEUE_GAP_MS = 700;
const WATCHDOG_MS = 15_000;
const BURST_MIN = 3;
const NORMAL_RATE = 1;
const FAST_RATE = 1.65;
const KITCHEN_RATE = 1.02;
const KITCHEN_SPEAK_DELAY_MS = 600;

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
  paid?: boolean;
  isDemo?: boolean;
};

const DEFAULT_SETTINGS: VoiceSettings = {
  voiceURI: "",
  rate: "normal",
  readExtras: true,
};

let sharedAudio: AudioContext | null = null;

let kitchenAudioUnlocked = false;
let kitchenUnlockInstalled = false;

function markKitchenAudioUnlocked(): void {
  if (kitchenAudioUnlocked) return;
  kitchenAudioUnlocked = true;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(KITCHEN_AUDIO_EVENT));
  }
}

/** Prime speech and the audio graph inside a click, so later playback is allowed. */
export function unlockBrowserAudio(): void {
  if (typeof window === "undefined") return;
  try {
    window.speechSynthesis?.resume();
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
    void sharedAudio.resume().then(() => {
      if (sharedAudio?.state === "running") markKitchenAudioUnlocked();
    });
    if (sharedAudio.state === "running") markKitchenAudioUnlocked();
  } catch {
    /* este aparelho não abriu o contexto de áudio */
  }
}

export function isKitchenAudioBlocked(): boolean {
  if (typeof window === "undefined") return false;
  if (kitchenAudioUnlocked) return false;
  try {
    if (sharedAudio?.state === "running") {
      markKitchenAudioUnlocked();
      return false;
    }
  } catch {
    /* o contexto ainda não abriu */
  }
  return true;
}

export function subscribeKitchenAudio(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(KITCHEN_AUDIO_EVENT, listener);
  return () => window.removeEventListener(KITCHEN_AUDIO_EVENT, listener);
}

/** First tap, click or key unlocks kitchen audio for the rest of the session. */
export function installKitchenAudioUnlock(): () => void {
  if (typeof window === "undefined") return () => {};
  if (kitchenUnlockInstalled) return () => {};
  kitchenUnlockInstalled = true;
  const unlock = () => {
    unlockBrowserAudio();
    markKitchenAudioUnlocked();
    window.removeEventListener("click", unlock);
    window.removeEventListener("touchstart", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("click", unlock);
  window.addEventListener("touchstart", unlock);
  window.addEventListener("keydown", unlock);
  return () => {
    window.removeEventListener("click", unlock);
    window.removeEventListener("touchstart", unlock);
    window.removeEventListener("keydown", unlock);
    kitchenUnlockInstalled = false;
  };
}

function kitchenAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctx =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!sharedAudio || sharedAudio.state === "closed") sharedAudio = new Ctx();
    if (sharedAudio.state === "suspended") void sharedAudio.resume();
    return sharedAudio;
  } catch {
    return null;
  }
}

/** Short kitchen chime used before the spoken order. */
export function playKitchenSiren(): void {
  const ctx = kitchenAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.9, now);
  master.connect(ctx.destination);
  const strike = (when: number, freq: number) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.72, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.38);
    osc.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + 0.42);
  };
  strike(now, 880);
  strike(now + 0.16, 1318);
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

function paymentLabel(payMethod?: string, paid?: boolean): string {
  const method = String(payMethod || "").toLowerCase();
  if (method === "pix" && paid !== false) return "Pago no Pix";
  if (method === "card" && paid !== false) return "Pago no cartão";
  if (method === "pix") return "Pago no Pix";
  return "Cobrar na entrega";
}

function fulfillmentLabel(fulfillment?: string): string {
  return fulfillment === "pickup" ? "Retirada no balcão" : "Entrega";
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
      const base = `${Math.max(1, item.qty)}x ${item.nome}`;
      return extras ? `${base} com ${extras}` : base;
    });
  return parts.length > 0 ? parts.join(", ") : "itens do pedido";
}

function spokenOrderNumber(order: VoiceOrderAnnouncement): string {
  const explicit = String(order.orderNumber || "").trim().replace(/^#/, "");
  if (explicit) return explicit;
  const compact = String(order.id || "").replace(/[^a-z0-9]/gi, "");
  if (compact.length >= 4) return compact.slice(0, 8).toUpperCase();
  return compact.toUpperCase() || "novo";
}

export function orderAnnouncementText(order: VoiceOrderAnnouncement): string {
  const nome = String(order.customerName || "").trim() || "cliente";
  return `Novo pedido número ${spokenOrderNumber(order)}, para ${nome}. ${itemSummary(order.items)}. ${fulfillmentLabel(order.fulfillment)}. ${paymentLabel(order.payMethod, order.paid)}.`;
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
  if (name.includes("google") || name.includes("microsoft")) score += 18;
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

const sessionAnnouncedIds = new Set<string>();

export function wasOrderAnnounced(id: string): boolean {
  const key = id.trim();
  if (!key) return false;
  return sessionAnnouncedIds.has(key);
}

/** Remember ids that are already on the board so a reload does not read them again. */
export function markOrdersAnnounced(ids: string[]): void {
  for (const id of ids) {
    const key = id.trim();
    if (key) sessionAnnouncedIds.add(key);
  }
}

function rememberAnnounced(id: string | undefined): void {
  const key = String(id || "").trim();
  if (key) sessionAnnouncedIds.add(key);
}

function forgetAnnounced(id: string | undefined): void {
  const key = String(id || "").trim();
  if (key) sessionAnnouncedIds.delete(key);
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

let kitchenSpeakTimer: number | null = null;
let kitchenSpeakToken = 0;
const kitchenSpeakQueue: string[] = [];
let kitchenSpeaking = false;

function finishKitchenSpeak(token: number): void {
  if (token !== kitchenSpeakToken) return;
  kitchenSpeaking = false;
  pumpKitchenSpeakQueue();
}

function speakKitchenPhrase(phrase: string, token: number): void {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    finishKitchenSpeak(token);
    return;
  }
  const synth = window.speechSynthesis;
  try {
    synth.cancel();
    synth.resume();
  } catch {
    /* o Chrome às vezes recusa o cancelamento da fila muda */
  }
  let started = false;
  const speakNow = (voices: SpeechSynthesisVoice[]) => {
    if (started || token !== kitchenSpeakToken) return;
    started = true;
    const utterance = new SpeechSynthesisUtterance(phrase);
    const voice = pickVoice(voices, getVoiceSettings().voiceURI);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || "pt-BR";
    utterance.rate = KITCHEN_RATE;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance.onend = () => finishKitchenSpeak(token);
    utterance.onerror = () => finishKitchenSpeak(token);
    try {
      synth.speak(utterance);
    } catch {
      finishKitchenSpeak(token);
    }
  };
  const ready = synth.getVoices();
  if (ready.length > 0) {
    speakNow(ready);
    return;
  }
  const onVoices = () => {
    synth.removeEventListener("voiceschanged", onVoices);
    speakNow(synth.getVoices());
  };
  synth.addEventListener("voiceschanged", onVoices);
  synth.getVoices();
  window.setTimeout(() => {
    synth.removeEventListener("voiceschanged", onVoices);
    speakNow(synth.getVoices());
  }, 400);
}

function pumpKitchenSpeakQueue(): void {
  if (kitchenSpeaking || kitchenSpeakQueue.length === 0) return;
  const phrase = kitchenSpeakQueue.shift();
  if (!phrase) return;
  kitchenSpeaking = true;
  const token = ++kitchenSpeakToken;
  unlockBrowserAudio();
  playKitchenSiren();
  if (kitchenSpeakTimer !== null) window.clearTimeout(kitchenSpeakTimer);
  kitchenSpeakTimer = window.setTimeout(() => {
    kitchenSpeakTimer = null;
    if (token !== kitchenSpeakToken) return;
    speakKitchenPhrase(phrase, token);
  }, KITCHEN_SPEAK_DELAY_MS);
}

/**
 * Lê o pedido da cozinha em voz alta.
 * Só silencia quando o lojista desligou o locutor. Pedidos demo e de teste entram igual.
 */
export function falarPedidoCozinha(texto: string): void {
  if (typeof window === "undefined") return;
  if (!isManagerVoiceEnabled()) return;
  const phrase = cleanPhrase(texto);
  if (!phrase) return;
  kitchenSpeakQueue.push(phrase);
  pumpKitchenSpeakQueue();
}

/** Announces a confirmed order. Stays quiet when the merchant paused the voice. */
export function announceOrderByVoice(
  order: VoiceOrderAnnouncement,
  opts?: { force?: boolean },
): void {
  if (typeof window === "undefined" || !isManagerVoiceEnabled()) return;
  const id = String(order.id || "").trim();
  const demo =
    order.isDemo === true ||
    id === "DEMO-01" ||
    String(order.orderNumber || "").replace(/^#/, "") === "DEMO-01";
  if (!opts?.force && !demo && id && wasOrderAnnounced(id)) return;
  if (id) rememberAnnounced(id);
  lastOrder = order;
  falarPedidoCozinha(orderAnnouncementText(order));
}

export function repeatLastOrder(): void {
  if (!lastOrder) {
    falarPedidoCozinha("Ainda não há um pedido recente para repetir.");
    return;
  }
  falarPedidoCozinha(orderAnnouncementText(lastOrder));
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
  kitchenSpeakToken += 1;
  kitchenSpeakQueue.length = 0;
  kitchenSpeaking = false;
  if (kitchenSpeakTimer !== null) {
    window.clearTimeout(kitchenSpeakTimer);
    kitchenSpeakTimer = null;
  }
}

export function testManagerVoice(): void {
  falarPedidoCozinha(
    "Novo pedido número teste, para cliente da loja. 1x Combo Smash. Entrega. Pago no Pix.",
  );
}

/** Speaks a sample order even when automatic announcements are paused. */
export function testStoreOrderVoice(order: VoiceOrderAnnouncement): void {
  lastOrder = order;
  falarPedidoCozinha(orderAnnouncementText(order));
}

export function releaseDemoAnnouncement(id = "DEMO-01"): void {
  forgetAnnounced(id);
}

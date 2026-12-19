"use client";

import { Mic, Send, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  isManagerVoiceEnabled,
  repeatLastOrder,
  setManagerVoiceEnabled,
  interruptForLiveCall,
  silenceSpeechQueue,
  speakConversational,
  speakPtBr,
  subscribeManagerVoice,
  testManagerVoice,
  unlockBrowserAudio,
} from "@/lib/voice-announcer";

export const GERENTE_ASK_EVENT = "myn-gerente-ask";
const MIC_EVENT = "myn-gerente-mic";
const MIC_STATE_EVENT = "myn-gerente-mic-state";

type MicState = {
  listening: boolean;
  heard: string;
  busy: boolean;
  micReady: boolean;
};

export function LiveTalkButton({ size = "bar" }: { size?: "bar" | "panel" | "dock" }) {
  const [state, setState] = useState<MicState>({
    listening: false,
    heard: "",
    busy: false,
    micReady: true,
  });
  const holding = useRef(false);
  const pressAt = useRef(0);

  useEffect(() => {
    const onState = (event: Event) => {
      const detail = (event as CustomEvent<MicState>).detail;
      if (detail) setState(detail);
    };
    window.addEventListener(MIC_STATE_EVENT, onState);
    return () => window.removeEventListener(MIC_STATE_EVENT, onState);
  }, []);

  function send(action: "down" | "up") {
    if (action === "down") unlockBrowserAudio();
    window.dispatchEvent(new CustomEvent(MIC_EVENT, { detail: action }));
  }

  const tone = state.listening
    ? "bg-red-600 text-white"
    : state.busy
      ? "bg-sky-600 text-white"
      : "bg-emerald-600 text-white";
  const title = state.listening
    ? "Ouvindo você"
    : state.busy
      ? "Gerente respondendo"
      : "Falar ao vivo";
  const shortTitle = state.listening ? "Ouvindo" : state.busy ? "Responde" : "Ao vivo";
  const detail = state.listening
    ? state.heard || "Pode falar"
    : state.micReady
      ? "Toque ou segure"
      : "Digite a pergunta";

  return (
    <button
      type="button"
      onPointerDown={(event) => {
        event.preventDefault();
        holding.current = true;
        pressAt.current = Date.now();
        send("down");
      }}
      onPointerUp={() => {
        if (!holding.current) return;
        holding.current = false;
        if (Date.now() - pressAt.current > 400) send("up");
      }}
      onPointerLeave={() => {
        if (!holding.current) return;
        holding.current = false;
        if (Date.now() - pressAt.current > 400) send("up");
      }}
      aria-label={title}
      className={`inline-flex touch-none items-center font-semibold ${tone} ${
        state.listening ? "animate-pulse" : ""
      } ${
        size === "dock"
          ? "h-10 gap-1 rounded-full px-2.5 text-[12px]"
          : size === "panel"
            ? "min-h-14 w-full justify-center gap-2 rounded-2xl px-4 text-[15px] shadow-[0_10px_24px_-16px_rgba(0,0,0,0.45)]"
            : "h-11 max-w-full gap-2 rounded-full px-4 text-[13px] shadow-[0_10px_24px_-16px_rgba(0,0,0,0.45)]"
      }`}
      aria-pressed={state.listening}
    >
      <Mic className={size === "panel" ? "size-5 shrink-0" : "size-3.5 shrink-0"} aria-hidden />
      {size === "dock" ? (
        <span className="truncate leading-none">{shortTitle}</span>
      ) : (
        <span className="min-w-0 text-left">
          <span className="block truncate leading-tight">{title}</span>
          <span className={`block truncate font-medium leading-tight ${size === "panel" ? "text-[12px] text-white/85" : "text-[11px] text-white/80"}`}>
            {detail}
          </span>
        </span>
      )}
    </button>
  );
}

export function askStoreManager(question: string): void {
  if (typeof window === "undefined") return;
  const text = question.trim();
  if (!text) return;
  window.dispatchEvent(new CustomEvent(GERENTE_ASK_EVENT, { detail: text }));
}

const SHORTCUTS = [
  "Resumo das minhas vendas hoje",
  "Texto de WhatsApp para atrair pedidos agora",
  "Como puxar clientes dos apps para meu site",
  "Verificar status do meu recebimento",
] as const;

type Turn = { role: "user" | "assistant"; content: string };

type SpeechCtor = new () => {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult:
    | ((ev: {
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
      }) => void)
    | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const MIC_DENIED =
  "Toque no cadeado ou em Ajustes ao lado do endereço do site e ative Microfone → Permitir.";
const SPEECH_RMS = 0.06;
const BARGE_MS = 250;
const ENDPOINT_MS = 1200;

type LivePhase = "idle" | "listening" | "thinking" | "speaking";

type LiveBag = {
  active: boolean;
  phase: LivePhase;
  stream: MediaStream | null;
  ctx: AudioContext | null;
  analyser: AnalyserNode | null;
  time: Uint8Array;
  raf: number;
  bargeSince: number;
  heard: string;
  finalHeard: string;
  silenceTimer: number;
  rec: InstanceType<SpeechCtor> | null;
  recorder: MediaRecorder | null;
  chunks: Blob[];
  voiced: boolean;
  quietSince: number;
  useRecorder: boolean;
  flushRecorder: boolean;
  generation: number;
  lastLevelPaint: number;
};

function emptyLiveBag(): LiveBag {
  return {
    active: false,
    phase: "idle",
    stream: null,
    ctx: null,
    analyser: null,
    time: new Uint8Array(0),
    raf: 0,
    bargeSince: 0,
    heard: "",
    finalHeard: "",
    silenceTimer: 0,
    rec: null,
    recorder: null,
    chunks: [],
    voiced: false,
    quietSince: 0,
    useRecorder: false,
    flushRecorder: false,
    generation: 0,
    lastLevelPaint: 0,
  };
}

function readRms(analyser: AnalyserNode, bucket: Uint8Array): number {
  if (bucket.length === 0) return 0;
  analyser.getByteTimeDomainData(bucket as Uint8Array<ArrayBuffer>);
  let sum = 0;
  for (let i = 0; i < bucket.length; i += 1) {
    const sample = ((bucket[i] ?? 128) - 128) / 128;
    sum += sample * sample;
  }
  return Math.sqrt(sum / bucket.length);
}

function speechCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return host.SpeechRecognition || host.webkitSpeechRecognition || null;
}

function canRecordAudio(): boolean {
  return typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

function isMicDenied(error: unknown): boolean {
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: string }).name || "")
      : "";
  return name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError";
}

function recorderMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return types.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || "");
      const comma = raw.indexOf(",");
      resolve(comma >= 0 ? raw.slice(comma + 1) : raw);
    };
    reader.onerror = () => reject(reader.error || new Error("Falha ao ler o áudio"));
    reader.readAsDataURL(blob);
  });
}

export function ManagerVoiceBar() {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setEnabled(isManagerVoiceEnabled());
    return subscribeManagerVoice(() => setEnabled(isManagerVoiceEnabled()));
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-white px-3 py-2.5">
        <button
          type="button"
          onClick={() => {
            unlockBrowserAudio();
            setManagerVoiceEnabled(!enabled);
          }}
          aria-label={
            enabled ? "Som e voz do balcão ativos" : "Ativar som e voz do balcão"
          }
          className={`inline-flex h-9 items-center rounded-full px-3 text-[12px] font-semibold ${
            enabled
              ? "bg-zinc-950 text-white"
              : "border border-zinc-300 bg-white text-zinc-950"
          }`}
        >
          {enabled ? "Sirene ativa" : "Ativar sirene"}
        </button>
        <button
          type="button"
          onClick={() => {
            unlockBrowserAudio();
            testManagerVoice();
          }}
          aria-label="Testar voz agora"
          className="inline-flex h-9 items-center rounded-full border border-zinc-300 bg-white px-3 text-[12px] font-semibold text-zinc-950"
        >
          Testar voz
        </button>
        <button
          type="button"
          onClick={() => {
            unlockBrowserAudio();
            repeatLastOrder();
          }}
          aria-label="Repetir último pedido"
          className="inline-flex h-9 items-center rounded-full border border-zinc-300 bg-white px-3 text-[12px] font-semibold text-zinc-950"
        >
          Repetir último
        </button>
        <button
          type="button"
          onClick={() => silenceSpeechQueue()}
          aria-label="Silenciar fila atual"
          className="inline-flex h-9 items-center rounded-full bg-zinc-950 px-3 text-[12px] font-semibold text-white"
        >
          Silenciar
        </button>
    </div>
  );
}

export function MerchantVoiceAssistant({
  siteId,
  storeName,
  open: openProp,
  onOpenChange,
  hideLauncher = false,
}: {
  siteId: string;
  storeName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideLauncher?: boolean;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = openProp ?? internalOpen;
  function setOpen(next: boolean) {
    onOpenChange?.(next);
    if (openProp === undefined) setInternalOpen(next);
  }
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [speakReply, setSpeakReply] = useState(true);
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const [micReady, setMicReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveOn, setLiveOn] = useState(false);
  const [livePhase, setLivePhase] = useState<LivePhase>("idle");
  const [level, setLevel] = useState(0);
  const recRef = useRef<InstanceType<SpeechCtor> | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const voiceSent = useRef(false);
  const pressAt = useRef(0);
  const holdingMic = useRef(false);
  const mounted = useRef(true);
  const liveRef = useRef<LiveBag>(emptyLiveBag());
  const askLiveRef = useRef<(question: string, audioBase64?: string, mimeType?: string) => void>(() => {});
  const hangupRef = useRef<() => void>(() => {});

  async function ask(
    question: string,
    opts?: {
      speak?: boolean;
      audioBase64?: string;
      mimeType?: string;
      voice?: boolean;
      live?: boolean;
      generation?: number;
    },
  ): Promise<string | null> {
    const text = question.trim();
    const audioBase64 = opts?.audioBase64?.trim() || "";
    if ((!text && !audioBase64) || (busy && !opts?.live)) return null;
    setInput("");
    setError(null);
    const history = turns;
    const shown = text || "Mensagem de voz";
    setTurns((prev) => [...prev, { role: "user", content: shown }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ia/assistente-lojista", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          question: text,
          audioBase64: audioBase64 || undefined,
          mimeType: audioBase64 ? opts?.mimeType : undefined,
          voice: opts?.voice || undefined,
          messages: history,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        transcript?: string;
        message?: string;
        error?: string;
      };
      if (opts?.live && opts.generation !== liveRef.current.generation) return null;
      if (res.status === 429) {
        setError(data.message || "Muitas perguntas agora. Espere um instante.");
        return null;
      }
      if (!res.ok) {
        setError(data.message || data.error || "Não foi possível falar com o gerente.");
        return null;
      }
      const reply = String(data.reply || "").trim();
      if (!reply) {
        setError("O gerente não respondeu. Tente de novo.");
        return null;
      }
      if (opts?.live && opts.generation !== liveRef.current.generation) return null;
      const transcript = String(data.transcript || "").trim();
      setTurns((prev) => {
        const next = [...prev];
        if (transcript) {
          for (let i = next.length - 1; i >= 0; i -= 1) {
            if (next[i]?.role === "user") {
              next[i] = { role: "user", content: transcript };
              break;
            }
          }
        }
        next.push({ role: "assistant", content: reply });
        return next;
      });
      if (!opts?.live && (opts?.speak || speakReply)) speakPtBr(reply, { interrupt: true });
      return reply;
    } catch {
      if (opts?.live && opts.generation !== liveRef.current.generation) return null;
      setError("Sem conexão para falar com o gerente.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  function releaseStream() {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  }

  async function startRecorder() {
    if (!canRecordAudio() || typeof MediaRecorder === "undefined") {
      setListening(false);
      setError("Este navegador não liberou o microfone. Digite a pergunta abaixo.");
      return;
    }
    setListening(true);
    setError(null);
    setHeard("Gravando sua fala");
    voiceSent.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;
      const mime = recorderMime();
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      rec.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      rec.onerror = () => {
        setListening(false);
        setHeard("");
        setError("Não consegui gravar. Tente de novo ou digite a pergunta.");
        releaseStream();
      };
      rec.onstop = () => {
        mediaRecRef.current = null;
        releaseStream();
        setListening(false);
        setHeard("");
        if (!mounted.current) return;
        const blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
        if (blob.size < 200 || voiceSent.current) {
          if (blob.size < 200) setError("Não ouvi a frase. Fale de novo ou digite a pergunta.");
          return;
        }
        voiceSent.current = true;
        void blobToBase64(blob)
          .then((audioBase64) =>
            ask("", { speak: true, audioBase64, mimeType: blob.type || mime || "audio/webm" }),
          )
          .catch(() => setError("Não consegui enviar o áudio. Digite a pergunta."));
      };
      mediaRecRef.current = rec;
      rec.start();
    } catch (error) {
      setListening(false);
      setHeard("");
      releaseStream();
      setError(
        isMicDenied(error)
          ? MIC_DENIED
          : "Não consegui abrir o microfone. Digite a pergunta abaixo.",
      );
    }
  }

  function beginListen() {
    unlockBrowserAudio();
    const Ctor = speechCtor();
    if (!Ctor) {
      void startRecorder();
      return;
    }
    try {
      recRef.current?.stop();
    } catch {
      /* reconhecimento anterior já encerrou */
    }
    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.interimResults = true;
    rec.continuous = false;
    voiceSent.current = false;
    let finalSaid = "";
    let liveSaid = "";
    let denied = false;
    let handoff = false;
    rec.onresult = (event) => {
      let finalText = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const piece = String(event.results[i]?.[0]?.transcript || "");
        if (event.results[i]?.isFinal) finalText += piece;
        else interim += piece;
      }
      finalSaid = finalText.trim();
      liveSaid = `${finalText} ${interim}`.trim();
      setHeard(liveSaid);
    };
    rec.onerror = (event) => {
      const code = String(event.error || "");
      if (code === "not-allowed") {
        denied = true;
        setError(MIC_DENIED);
        setListening(false);
        return;
      }
      if (code === "no-speech" || code === "aborted") return;
      handoff = true;
    };
    rec.onend = () => {
      recRef.current = null;
      if (denied) {
        setListening(false);
        setHeard("");
        return;
      }
      if (handoff) {
        void startRecorder();
        return;
      }
      setListening(false);
      const said = (finalSaid || liveSaid).trim();
      setHeard("");
      if (!said || voiceSent.current) {
        if (!said) setError("Não ouvi a frase. Fale de novo ou digite a pergunta.");
        return;
      }
      voiceSent.current = true;
      void ask(said, { speak: true });
    };
    recRef.current = rec;
    setListening(true);
    setError(null);
    setHeard("");
    try {
      rec.start();
    } catch {
      rec.onend = null;
      rec.onerror = null;
      recRef.current = null;
      void startRecorder();
    }
  }

  function stopListen() {
    const rec = recRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        setListening(false);
      }
      return;
    }
    const media = mediaRecRef.current;
    if (media && media.state !== "inactive") {
      try {
        media.stop();
      } catch {
        setListening(false);
        releaseStream();
      }
      return;
    }
    setListening(false);
  }

  function stopLiveRecorder(flush: boolean) {
    const bag = liveRef.current;
    const rec = bag.recorder;
    if (!rec || rec.state === "inactive") {
      bag.recorder = null;
      return;
    }
    bag.flushRecorder = flush;
    try {
      rec.stop();
    } catch {
      bag.flushRecorder = false;
    }
  }

  function pauseLiveCapture() {
    const bag = liveRef.current;
    window.clearTimeout(bag.silenceTimer);
    const rec = bag.rec;
    bag.rec = null;
    if (rec) {
      rec.onend = null;
      rec.onresult = null;
      rec.onerror = null;
      try {
        rec.stop();
      } catch {
        /* reconhecimento já encerrou */
      }
    }
    stopLiveRecorder(false);
  }

  function armLiveRecorder() {
    const bag = liveRef.current;
    if (!bag.active || !bag.stream || typeof MediaRecorder === "undefined") return;
    bag.useRecorder = true;
    if (bag.recorder && bag.recorder.state === "recording") return;
    const mime = recorderMime();
    const rec = mime
      ? new MediaRecorder(bag.stream, { mimeType: mime })
      : new MediaRecorder(bag.stream);
    bag.chunks = [];
    bag.voiced = false;
    bag.quietSince = 0;
    rec.ondataavailable = (event) => {
      if (event.data.size > 0) bag.chunks.push(event.data);
    };
    rec.onstop = () => {
      const chunks = bag.chunks;
      bag.chunks = [];
      bag.recorder = null;
      if (!bag.flushRecorder) return;
      bag.flushRecorder = false;
      if (!bag.active) return;
      const blob = new Blob(chunks, { type: rec.mimeType || mime || "audio/webm" });
      if (blob.size < 800) {
        if (bag.phase === "listening") armLiveRecorder();
        else resumeLiveCapture();
        return;
      }
      void blobToBase64(blob)
        .then((audioBase64) => {
          askLiveRef.current("", audioBase64, blob.type || mime || "audio/webm");
        })
        .catch(() => {
          setError("Não consegui enviar o áudio. Fale de novo.");
          resumeLiveCapture();
        });
    };
    bag.recorder = rec;
    rec.start(250);
  }

  function armLiveRecognition() {
    const bag = liveRef.current;
    const Ctor = speechCtor();
    if (!Ctor) {
      armLiveRecorder();
      return;
    }
    const previous = bag.rec;
    bag.rec = null;
    if (previous) {
      previous.onend = null;
      previous.onresult = null;
      previous.onerror = null;
      try {
        previous.stop();
      } catch {
        /* reconhecimento já encerrou */
      }
    }
    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (event) => {
      if (!bag.active || bag.phase !== "listening") return;
      let finalText = "";
      let interim = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const piece = String(event.results[i]?.[0]?.transcript || "");
        if (event.results[i]?.isFinal) finalText += piece;
        else interim += piece;
      }
      bag.finalHeard = finalText.trim();
      bag.heard = `${finalText} ${interim}`.trim();
      setHeard(bag.heard);
      window.clearTimeout(bag.silenceTimer);
      bag.silenceTimer = window.setTimeout(() => {
        const said = (bag.finalHeard || bag.heard).trim();
        if (!bag.active || bag.phase !== "listening" || said.length < 2) return;
        bag.heard = "";
        bag.finalHeard = "";
        setHeard("");
        askLiveRef.current(said);
      }, ENDPOINT_MS);
    };
    rec.onerror = (event) => {
      const code = String(event.error || "");
      if (code === "not-allowed") {
        setError(MIC_DENIED);
        hangupLive();
        return;
      }
      if (code === "no-speech" || code === "aborted") return;
      bag.useRecorder = true;
      armLiveRecorder();
    };
    rec.onend = () => {
      if (bag.rec !== rec) return;
      bag.rec = null;
      if (bag.active && bag.phase === "listening" && !bag.useRecorder) armLiveRecognition();
    };
    bag.rec = rec;
    try {
      rec.start();
    } catch {
      bag.rec = null;
      armLiveRecorder();
    }
  }

  function resumeLiveCapture() {
    const bag = liveRef.current;
    if (!bag.active) return;
    bag.phase = "listening";
    bag.heard = "";
    bag.finalHeard = "";
    bag.bargeSince = 0;
    bag.voiced = false;
    bag.quietSince = 0;
    setLivePhase("listening");
    setListening(true);
    setHeard("");
    if (bag.useRecorder || !speechCtor()) armLiveRecorder();
    else armLiveRecognition();
  }

  function hangupLive() {
    const bag = liveRef.current;
    bag.generation += 1;
    if (!bag.active) return;
    bag.active = false;
    bag.phase = "idle";
    window.clearTimeout(bag.silenceTimer);
    if (bag.raf) cancelAnimationFrame(bag.raf);
    bag.raf = 0;
    pauseLiveCapture();
    bag.stream?.getTracks().forEach((track) => track.stop());
    bag.stream = null;
    void bag.ctx?.close().catch(() => undefined);
    bag.ctx = null;
    bag.analyser = null;
    window.speechSynthesis?.cancel();
    interruptForLiveCall();
    setLiveOn(false);
    setLivePhase("idle");
    setListening(false);
    setHeard("");
    setLevel(0);
  }

  function bargeIn() {
    const bag = liveRef.current;
    if (!bag.active) return;
    const aiTalking =
      bag.phase === "speaking" ||
      bag.phase === "thinking" ||
      Boolean(window.speechSynthesis?.speaking);
    bag.generation += 1;
    bag.bargeSince = 0;
    window.speechSynthesis?.cancel();
    interruptForLiveCall();
    if (!aiTalking) return;
    setBusy(false);
    resumeLiveCapture();
  }

  function paintLiveFrame() {
    const bag = liveRef.current;
    if (!bag.active || !bag.analyser) return;
    const rms = readRms(bag.analyser, bag.time);
    const now = performance.now();
    if (now - bag.lastLevelPaint > 50) {
      bag.lastLevelPaint = now;
      setLevel(rms);
    }
    const aiSpeaking =
      Boolean(window.speechSynthesis?.speaking) || bag.phase === "speaking";
    if (aiSpeaking && rms >= SPEECH_RMS) {
      if (!bag.bargeSince) bag.bargeSince = now;
      else if (now - bag.bargeSince >= BARGE_MS) {
        bag.bargeSince = 0;
        bargeIn();
      }
    } else {
      bag.bargeSince = 0;
    }
    if (bag.useRecorder && bag.phase === "listening" && bag.recorder?.state === "recording") {
      if (rms >= SPEECH_RMS) {
        bag.voiced = true;
        bag.quietSince = 0;
      } else if (bag.voiced) {
        if (!bag.quietSince) bag.quietSince = now;
        else if (now - bag.quietSince >= ENDPOINT_MS) {
          bag.voiced = false;
          bag.quietSince = 0;
          bag.phase = "thinking";
          setLivePhase("thinking");
          setListening(false);
          stopLiveRecorder(true);
        }
      }
    }
    bag.raf = requestAnimationFrame(() => paintLiveFrame());
  }

  async function askLive(question: string, audioBase64?: string, mimeType?: string) {
    const bag = liveRef.current;
    if (!bag.active) return;
    bag.generation += 1;
    const generation = bag.generation;
    pauseLiveCapture();
    bag.phase = "thinking";
    setLivePhase("thinking");
    setListening(false);
    setHeard("");
    const reply = await ask(question, {
      live: true,
      voice: true,
      speak: false,
      audioBase64,
      mimeType,
      generation,
    });
    if (!bag.active || bag.generation !== generation) return;
    if (!reply) {
      resumeLiveCapture();
      return;
    }
    bag.phase = "speaking";
    setLivePhase("speaking");
    speakConversational(reply, () => {
      if (!bag.active || bag.generation !== generation) return;
      resumeLiveCapture();
    });
  }
  askLiveRef.current = askLive;
  hangupRef.current = hangupLive;

  async function startLiveCall() {
    unlockBrowserAudio();
    setOpen(true);
    const bag = liveRef.current;
    if (bag.active) return;
    bag.generation += 1;
    const generation = bag.generation;
    if (listening) stopListen();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (!mounted.current || bag.generation !== generation) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const Ctx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) {
        stream.getTracks().forEach((track) => track.stop());
        setError("Este navegador não abriu o áudio da conversa.");
        return;
      }
      const ctx = new Ctx();
      await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.35;
      source.connect(analyser);
      bag.active = true;
      bag.phase = "listening";
      bag.stream = stream;
      bag.ctx = ctx;
      bag.analyser = analyser;
      bag.time = new Uint8Array(analyser.fftSize);
      bag.useRecorder = !speechCtor();
      setLiveOn(true);
      setLivePhase("listening");
      setListening(true);
      setHeard("");
      if (bag.useRecorder) armLiveRecorder();
      else armLiveRecognition();
      bag.raf = requestAnimationFrame(() => paintLiveFrame());
    } catch (error) {
      setError(
        isMicDenied(error)
          ? MIC_DENIED
          : "Não consegui abrir o microfone. Digite a pergunta abaixo.",
      );
    }
  }

  function pressMic() {
    unlockBrowserAudio();
    if (liveRef.current.active) {
      bargeIn();
      return;
    }
    if (listening) {
      holdingMic.current = false;
      stopListen();
      return;
    }
    holdingMic.current = true;
    pressAt.current = Date.now();
    beginListen();
  }

  function releaseMic() {
    if (!holdingMic.current) return;
    const held = Date.now() - pressAt.current;
    holdingMic.current = false;
    if (held > 400) stopListen();
  }

  const pressRef = useRef(pressMic);
  const releaseRef = useRef(releaseMic);
  pressRef.current = pressMic;
  releaseRef.current = releaseMic;

  useEffect(() => {
    setMicReady(Boolean(speechCtor()) || canRecordAudio());
  }, []);

  useEffect(() => {
    if (!open) hangupRef.current();
  }, [open]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      hangupRef.current();
      try {
        recRef.current?.stop();
      } catch {
        /* reconhecimento já encerrou */
      }
      try {
        if (mediaRecRef.current && mediaRecRef.current.state !== "inactive") {
          mediaRecRef.current.stop();
        }
      } catch {
        /* gravador já encerrou */
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(MIC_STATE_EVENT, {
        detail: { listening, heard, busy, micReady },
      }),
    );
  }, [listening, heard, busy, micReady]);

  useEffect(() => {
    const onMic = (event: Event) => {
      const action = String((event as CustomEvent<string>).detail || "");
      setOpen(true);
      if (action === "down") pressRef.current();
      if (action === "up") releaseRef.current();
    };
    window.addEventListener(MIC_EVENT, onMic);
    return () => window.removeEventListener(MIC_EVENT, onMic);
  }, []);

  const askRef = useRef(ask);
  askRef.current = ask;

  useEffect(() => {
    const onAsk = (event: Event) => {
      const question = String((event as CustomEvent<string>).detail || "").trim();
      if (!question) return;
      setOpen(true);
      void askRef.current(question);
    };
    window.addEventListener(GERENTE_ASK_EVENT, onAsk);
    return () => window.removeEventListener(GERENTE_ASK_EVENT, onAsk);
  }, []);

  return (
    <>
      {open ? (
        <section className={`fixed right-3 z-[46] flex w-[min(100vw-1.5rem,22rem)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-zinc-950/80 text-white shadow-[0_20px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl bottom-[calc(11.25rem+env(safe-area-inset-bottom))] lg:bottom-24 lg:right-5 ${liveOn ? "max-h-[min(72vh,38rem)]" : "max-h-[min(46vh,26rem)]"}`}>
          <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70">
                Balcão
              </p>
              <h2 className="text-[15px] font-semibold">Gerente IA da Loja</h2>
              <p className="mt-0.5 truncate text-[12px] text-white/70">{storeName}</p>
              <p className="mt-1 text-[11px] font-medium text-emerald-200/90">
                Dados ao vivo da sua loja
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex size-9 items-center justify-center rounded-full border border-white/15 text-white"
              aria-label="Fechar gerente"
            >
              <X className="size-4" />
            </button>
          </header>
          <div className="flex gap-1.5 overflow-x-auto px-3 py-2">
            {SHORTCUTS.map((label) => (
              <button
                key={label}
                type="button"
                disabled={busy}
                onClick={() => void ask(label)}
                className="shrink-0 rounded-full border border-white/15 bg-white/10 px-2.5 py-1.5 text-left text-[11px] font-semibold leading-snug text-white disabled:opacity-50"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="min-h-32 flex-1 space-y-2 overflow-y-auto px-3 py-2">
            {turns.length === 0 ? (
              <p className="text-[13px] leading-relaxed text-white/75">
                Pode falar ou digitar. Eu uso as vendas, o Pix e o link desta loja.
              </p>
            ) : (
              turns.map((turn, index) => (
                <p
                  key={`${turn.role}-${index}`}
                  className={`rounded-2xl px-3 py-2 text-[13px] leading-relaxed ${
                    turn.role === "user"
                      ? "ml-6 bg-white text-zinc-950"
                      : "mr-4 bg-white/10 text-white"
                  }`}
                >
                  {turn.content}
                </p>
              ))
            )}
            {error ? <p className="text-[12px] text-amber-200">{error}</p> : null}
            {liveOn && livePhase === "listening" ? (
              <p className="text-[13px] font-medium text-emerald-200">
                Ouvindo você... {heard}
              </p>
            ) : listening ? (
              <p className="text-[13px] font-medium text-emerald-200">
                Ouvindo você... {heard || "fale a pergunta"}
              </p>
            ) : null}
          </div>
          <div className="px-3 pb-2">
            {liveOn ? (
              <div className="flex flex-col items-center gap-2 py-1">
                <div
                  className={`size-16 rounded-full ${
                    livePhase === "speaking"
                      ? "animate-pulse bg-indigo-500 shadow-[0_0_28px_rgba(99,102,241,0.75)]"
                      : "bg-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.65)]"
                  }`}
                  style={{
                    transform: `scale(${(1 + Math.min(level / SPEECH_RMS, 1) * 0.42).toFixed(3)})`,
                  }}
                  aria-hidden
                />
                <p className="text-center text-[13px] font-semibold text-white">
                  {livePhase === "speaking"
                    ? "Gerente falando"
                    : livePhase === "thinking"
                      ? "Pensando..."
                      : "Ouvindo você..."}
                </p>
                <div className="grid w-full grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={bargeIn}
                    className="min-h-11 rounded-full bg-white px-3 text-[13px] font-semibold text-zinc-950"
                  >
                    Interromper
                  </button>
                  <button
                    type="button"
                    onClick={hangupLive}
                    className="min-h-11 rounded-full bg-red-600 px-3 text-[13px] font-semibold text-white"
                  >
                    Encerrar Conversa
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void startLiveCall()}
                className="flex min-h-14 w-full items-center justify-center rounded-2xl bg-emerald-600 px-4 text-[15px] font-semibold text-white"
              >
                Conversa Ao Vivo (Mãos Livres)
              </button>
            )}
            <div className="mt-2">
              <LiveTalkButton size="panel" />
            </div>
            <p className="mt-1 text-center text-[11px] text-white/55">
              {liveOn
                ? "Fale quando quiser. Se começar a falar por cima, a IA para na hora."
                : micReady
                  ? "Verde para falar. Fica vermelho enquanto ouve e azul enquanto responde."
                  : "Este navegador não liberou o microfone. Digite a pergunta abaixo."}
            </p>
          </div>
          <label className="flex items-center gap-2 px-3 pb-2 text-[12px] text-white/80">
            <input
              type="checkbox"
              checked={speakReply}
              onChange={(event) => setSpeakReply(event.target.checked)}
            />
            Ler resposta em voz alta
          </label>
          <form
            className="flex items-center gap-2 border-t border-white/10 p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void ask(input);
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={listening ? "Ouvindo…" : "Pergunte ao gerente"}
              className="h-11 min-w-0 flex-1 rounded-full border border-white/15 bg-white/10 px-3 text-[13px] text-white outline-none placeholder:text-white/45"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-zinc-950 disabled:opacity-40"
              aria-label="Enviar"
            >
              <Send className="size-4" />
            </button>
          </form>
        </section>
      ) : null}
      {hideLauncher ? null : (
        <button
          type="button"
          onClick={() => {
            unlockBrowserAudio();
            setOpen(!open);
          }}
          className="fixed bottom-5 right-5 z-[45] inline-flex h-14 items-center gap-2 rounded-full border border-white/20 bg-zinc-950/80 px-5 text-[14px] font-semibold text-white shadow-[0_16px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        >
          <Volume2 className="size-4" aria-hidden />
          Gerente IA da Loja
        </button>
      )}
    </>
  );
}

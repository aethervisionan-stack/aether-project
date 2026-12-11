"use client";

import { Mic, Send, Volume2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  isManagerVoiceEnabled,
  repeatLastOrder,
  setManagerVoiceEnabled,
  silenceSpeechQueue,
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

export function LiveTalkButton({ size = "bar" }: { size?: "bar" | "panel" }) {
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
      className={`inline-flex touch-none items-center gap-2 font-semibold shadow-[0_10px_24px_-16px_rgba(0,0,0,0.45)] ${tone} ${
        state.listening ? "animate-pulse" : ""
      } ${
        size === "panel"
          ? "min-h-14 w-full justify-center rounded-2xl px-4 text-[15px]"
          : "h-11 max-w-full rounded-full px-4 text-[13px]"
      }`}
      aria-pressed={state.listening}
    >
      <Mic className={size === "panel" ? "size-5 shrink-0" : "size-4 shrink-0"} aria-hidden />
      <span className="min-w-0 text-left">
        <span className="block truncate leading-tight">{title}</span>
        <span className={`block truncate font-medium leading-tight ${size === "panel" ? "text-[12px] text-white/85" : "text-[11px] text-white/80"}`}>
          {detail}
        </span>
      </span>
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
  "📊 Resumo das minhas vendas hoje",
  "📲 Texto de WhatsApp para atrair pedidos agora",
  "🔁 Como puxar clientes dos apps para meu site",
  "💳 Verificar status do meu recebimento",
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
    <div className="border-b border-zinc-200 bg-white/90">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-2 px-4 py-2.5 lg:px-6">
        <LiveTalkButton />
        <button
          type="button"
          onClick={() => {
            unlockBrowserAudio();
            setManagerVoiceEnabled(!enabled);
          }}
          className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-semibold ${
            enabled
              ? "bg-zinc-950 text-white"
              : "border border-zinc-300 bg-white text-zinc-950"
          }`}
        >
          {enabled
            ? "🔊 Som & Voz do Balcão ativos"
            : "🔊 Ativar Som & Voz do Balcão"}
        </button>
        <button
          type="button"
          onClick={() => testManagerVoice()}
          className="inline-flex h-11 items-center rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950"
        >
          Testar Voz Agora
        </button>
        <button
          type="button"
          onClick={() => repeatLastOrder()}
          className="inline-flex h-11 items-center rounded-full border border-zinc-300 bg-white px-4 text-[13px] font-semibold text-zinc-950"
        >
          🔁 Repetir Último Pedido
        </button>
        <button
          type="button"
          onClick={() => silenceSpeechQueue()}
          className="inline-flex h-11 items-center rounded-full border border-zinc-950 bg-zinc-950 px-4 text-[13px] font-semibold text-white"
        >
          🔇 Silenciar Fila Atual
        </button>
      </div>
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
  const recRef = useRef<InstanceType<SpeechCtor> | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const voiceSent = useRef(false);
  const pressAt = useRef(0);
  const holdingMic = useRef(false);
  const mounted = useRef(true);

  async function ask(
    question: string,
    opts?: { speak?: boolean; audioBase64?: string; mimeType?: string },
  ) {
    const text = question.trim();
    const audioBase64 = opts?.audioBase64?.trim() || "";
    if ((!text && !audioBase64) || busy) return;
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
          messages: history,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        transcript?: string;
        message?: string;
        error?: string;
      };
      if (res.status === 429) {
        setError(data.message || "Muitas perguntas agora. Espere um instante.");
        return;
      }
      if (!res.ok) {
        setError(data.message || data.error || "Não foi possível falar com o gerente.");
        return;
      }
      const reply = String(data.reply || "").trim();
      if (!reply) {
        setError("O gerente não respondeu. Tente de novo.");
        return;
      }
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
      if (opts?.speak || speakReply) speakPtBr(reply, { interrupt: true });
    } catch {
      setError("Sem conexão para falar com o gerente.");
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

  function pressMic() {
    unlockBrowserAudio();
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
    mounted.current = true;
    return () => {
      mounted.current = false;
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
        <section className="fixed right-3 z-[46] flex max-h-[min(46vh,26rem)] w-[min(100vw-1.5rem,22rem)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-zinc-950/80 text-white shadow-[0_20px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl bottom-[calc(14rem+env(safe-area-inset-bottom))] lg:bottom-[18rem] lg:right-6">
          <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/70">
                Balcão
              </p>
              <h2 className="text-[15px] font-semibold">Gerente IA da Loja</h2>
              <p className="mt-0.5 truncate text-[12px] text-white/70">{storeName}</p>
              <p className="mt-1 text-[11px] font-medium text-emerald-200/90">
                🟢 Dados ao vivo da sua loja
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
            {listening ? (
              <p className="text-[13px] font-medium text-emerald-200">
                Ouvindo você... {heard || "fale a pergunta"}
              </p>
            ) : null}
          </div>
          <div className="px-3 pb-2">
            <LiveTalkButton size="panel" />
            <p className="mt-1 text-center text-[11px] text-white/55">
              {micReady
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

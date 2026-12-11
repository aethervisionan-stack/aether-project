"use client";

import { Loader2, MessageCircle, Pause, Send, Volume2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  SUPPORT_QUICK_QUESTIONS,
  prepareSpeakText,
  stripMarkdownForSpeech,
  type SupportChatMessage,
} from "@/lib/saas/support-chat";

export { stripMarkdownForSpeech, prepareSpeakText };

const AUDIO_UNAVAILABLE = "Áudio temporariamente indisponível";

/** v2 — force-refresh welcome after Mentora → I.A Assistente rename. */
const STORAGE_KEY = "vitrine_ia_assistente_support_v2";
const STOREFRONT_EVENT = "vitrine:storefront-status";
const AUTO_READ_KEY = "vitrine_support_chat_auto_read";

type StoredState = {
  messages: SupportChatMessage[];
  open?: boolean;
};

const WELCOME =
  "Olá! Sou o I.A Assistente. Posso explicar Site vs Loja, planos (R$ 300 / R$ 400 + R$ 70 após 30 dias), Express/Personalizada, Pix/Stripe Connect, Uber/entrega própria, CEP, agenda, Estúdio IA e login Google.";

function loadStored(): SupportChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredState;
    if (!Array.isArray(parsed.messages)) return [];
    return parsed.messages
      .filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string",
      )
      .slice(-24);
  } catch {
    return [];
  }
}

function saveStored(messages: SupportChatMessage[]) {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ messages } satisfies StoredState),
    );
  } catch {
    /* ignore quota */
  }
}

function pathAllowsChat(pathname: string, hideActiveStorefront: boolean): boolean {
  // /parceiros (and legacy /afiliados) use I.A Assistente (MentorIAPartnersWidget).
  if (pathname.startsWith("/parceiros") || pathname.startsWith("/afiliados"))
    return false;
  if (pathname === "/" || pathname.startsWith("/painel")) return true;
  if (pathname.startsWith("/preview/")) return !hideActiveStorefront;
  return false;
}

/**
 * Only Online / Google pt-BR natural voices — never robotic desktop Maria/Daniel.
 */
export function pickPtBrSupportVoice(
  voices: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  const isAllowed = (v: SpeechSynthesisVoice): boolean => {
    const name = v.name.toLowerCase();
    const lang = (v.lang || "").toLowerCase();
    if (!lang.startsWith("pt")) return false;
    // Hard-reject classic robotic OS voices.
    if (/\b(maria|daniel)\b/.test(name) && !/(online|google|natural)/.test(name)) {
      return false;
    }
    if (/\bmicrosoft\b/.test(name) && !/(online|natural)/.test(name)) {
      return false;
    }
    // Allow only Online / Google quality (never desktop Maria/Daniel).
    return /(online|google)/.test(name);
  };

  const rank = (v: SpeechSynthesisVoice): number => {
    if (!isAllowed(v)) return 0;
    const name = v.name.toLowerCase();
    if (/\bara\b/.test(name)) return 400;
    if (/google/.test(name) && /natural|online/.test(name)) return 300;
    if (/online/.test(name)) return 250;
    if (/google/.test(name)) return 200;
    return 100;
  };

  const sorted = [...voices].sort((a, b) => rank(b) - rank(a));
  const best = sorted[0];
  return best && rank(best) > 0 ? best : null;
}

function cancelBrowserSpeech() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
}

/** Online/Google pt-BR only. Returns false if no suitable voice. */
function speakBrowserFallback(
  text: string,
  voice: SpeechSynthesisVoice | null,
  onEnd?: () => void,
): boolean {
  if (!voice || typeof window === "undefined" || !window.speechSynthesis) {
    onEnd?.();
    return false;
  }
  const plain = prepareSpeakText(text);
  if (!plain) {
    onEnd?.();
    return false;
  }
  cancelBrowserSpeech();
  const utter = new SpeechSynthesisUtterance(plain);
  utter.lang = voice.lang || "pt-BR";
  utter.voice = voice;
  utter.rate = 1;
  utter.pitch = 1;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
  return true;
}

function b64ToAudioUrl(b64: string, mimeType = "audio/wav"): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function SupportChatWidget() {
  const pathname = usePathname() || "/";
  const [hideActiveStorefront, setHideActiveStorefront] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [autoRead, setAutoRead] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [loadingIndex, setLoadingIndex] = useState<number | null>(null);
  const [audioErrorIndex, setAudioErrorIndex] = useState<number | null>(null);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const autoReadRef = useRef(false);
  const lastAutoSpokenRef = useRef<string | null>(null);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const playGenRef = useRef(0);

  useEffect(() => {
    setMessages(loadStored());
    try {
      setAutoRead(sessionStorage.getItem(AUTO_READ_KEY) === "1");
    } catch {
      setAutoRead(false);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    autoReadRef.current = autoRead;
    try {
      sessionStorage.setItem(AUTO_READ_KEY, autoRead ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [autoRead]);

  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    const refresh = () => {
      const picked = pickPtBrSupportVoice(window.speechSynthesis.getVoices());
      setVoice(picked);
      voiceRef.current = picked;
    };

    refresh();
    window.speechSynthesis.addEventListener("voiceschanged", refresh);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", refresh);
      playGenRef.current += 1;
      cancelBrowserSpeech();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    function onStatus(e: Event) {
      const detail = (e as CustomEvent<{ ativo?: boolean }>).detail;
      setHideActiveStorefront(Boolean(detail?.ativo));
    }
    window.addEventListener(STOREFRONT_EVENT, onStatus as EventListener);
    return () =>
      window.removeEventListener(STOREFRONT_EVENT, onStatus as EventListener);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveStored(messages);
  }, [messages, hydrated]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    inputRef.current?.focus();
  }, [open, messages, typing]);

  const stopSpeaking = useCallback(() => {
    playGenRef.current += 1;
    cancelBrowserSpeech();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setSpeakingIndex(null);
    setLoadingIndex(null);
  }, []);

  const markUnavailable = useCallback((index: number) => {
    setSpeakingIndex(null);
    setLoadingIndex(null);
    setAudioErrorIndex(index);
  }, []);

  const tryOnlineFallback = useCallback(
    (index: number, content: string, gen: number) => {
      const ok = speakBrowserFallback(content, voiceRef.current, () => {
        if (gen !== playGenRef.current) return;
        setSpeakingIndex((cur) => (cur === index ? null : cur));
      });
      if (ok) {
        setAudioErrorIndex(null);
        setSpeakingIndex(index);
        setLoadingIndex(null);
      } else {
        markUnavailable(index);
      }
    },
    [markUnavailable],
  );

  const closeChat = useCallback(() => {
    stopSpeaking();
    setOpen(false);
  }, [stopSpeaking]);

  useEffect(() => {
    if (!open) stopSpeaking();
  }, [open, stopSpeaking]);

  const playServerAudio = useCallback(
    (index: number, audioBase64: string, mimeType: string, gen: number, content: string) => {
      if (gen !== playGenRef.current) return;
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      const url = b64ToAudioUrl(audioBase64, mimeType || "audio/wav");
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      setAudioErrorIndex(null);
      setLoadingIndex(null);
      setSpeakingIndex(index);
      audio.onended = () => {
        if (gen !== playGenRef.current) return;
        setSpeakingIndex((cur) => (cur === index ? null : cur));
        if (audioUrlRef.current === url) {
          URL.revokeObjectURL(url);
          audioUrlRef.current = null;
        }
        audioRef.current = null;
      };
      audio.onerror = () => {
        if (gen !== playGenRef.current) return;
        tryOnlineFallback(index, content, gen);
      };
      void audio.play().catch(() => {
        if (gen !== playGenRef.current) return;
        tryOnlineFallback(index, content, gen);
      });
    },
    [tryOnlineFallback],
  );

  const speakMessage = useCallback(
    async (index: number, content: string) => {
      const gen = ++playGenRef.current;
      cancelBrowserSpeech();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setSpeakingIndex(null);
      setAudioErrorIndex(null);
      setLoadingIndex(index);

      try {
        const res = await fetch("/api/support-tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: content }),
        });
        const data = (await res.json()) as {
          fallback?: boolean;
          audioBase64?: string;
          mimeType?: string;
        };
        if (gen !== playGenRef.current) return;

        if (
          !data.fallback &&
          typeof data.audioBase64 === "string" &&
          data.audioBase64.length > 0
        ) {
          playServerAudio(
            index,
            data.audioBase64,
            data.mimeType || "audio/wav",
            gen,
            content,
          );
          return;
        }

        // Only Online/Google pt-BR — never Maria/Daniel robotic voices.
        tryOnlineFallback(index, content, gen);
      } catch {
        if (gen !== playGenRef.current) return;
        tryOnlineFallback(index, content, gen);
      }
    },
    [playServerAudio, tryOnlineFallback],
  );

  // Auto-read newest assistant reply when enabled (off by default).
  useEffect(() => {
    if (!autoRead || !open || typing) return;
    const lastIdx = messages.length - 1;
    if (lastIdx < 0) return;
    const last = messages[lastIdx];
    if (last.role !== "assistant") return;
    const key = `${lastIdx}:${last.content}`;
    if (lastAutoSpokenRef.current === key) return;
    lastAutoSpokenRef.current = key;
    void speakMessage(lastIdx, last.content);
  }, [messages, autoRead, open, typing, speakMessage]);

  const visible = pathAllowsChat(pathname, hideActiveStorefront);

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || typing) return;
      const nextMessages: SupportChatMessage[] = [
        ...messages,
        { role: "user", content },
      ];
      setMessages(nextMessages);
      setInput("");
      setTyping(true);
      try {
        const res = await fetch("/api/support-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: nextMessages,
            currentPath: pathname,
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          error?: string;
        };
        const reply =
          (typeof data.reply === "string" && data.reply.trim()) ||
          data.error ||
          "Não consegui responder agora. Tente de novo em instantes.";
        setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "Falha de rede ao falar com o assistente. Verifique a conexão e tente novamente.",
          },
        ]);
      } finally {
        setTyping(false);
      }
    },
    [messages, pathname, typing],
  );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  if (!visible || !hydrated) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[90] flex flex-col items-end gap-3">
      {open && (
        <div
          className="pointer-events-auto flex w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0B1220] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.75)]"
          role="dialog"
          aria-label="I.A Assistente"
        >
          <header className="flex items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-r from-blue-600/30 to-emerald-500/20 px-4 py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">I.A Assistente</p>
              <p className="text-[11px] text-slate-300">Vendas & suporte · pt-BR</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-slate-300">
                <input
                  type="checkbox"
                  checked={autoRead}
                  onChange={(e) => setAutoRead(e.target.checked)}
                  className="size-3.5 rounded border-white/20 bg-white/10 accent-blue-500"
                />
                Auto-ler
              </label>
              <button
                type="button"
                aria-label="Fechar chat"
                onClick={closeChat}
                className="rounded-full border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/10"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>

          <div
            ref={listRef}
            className="flex max-h-[min(24rem,55vh)] flex-col gap-2.5 overflow-y-auto px-3 py-3"
          >
            <div className="rounded-2xl border border-blue-400/20 bg-blue-500/10 px-3 py-2 text-[12px] leading-relaxed text-slate-100">
              {WELCOME}
            </div>

            {messages.length === 0 && (
              <div className="flex flex-col gap-1.5">
                {SUPPORT_QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={typing}
                    onClick={() => void send(q)}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-left text-[11px] font-medium text-slate-200 transition hover:border-blue-400/40 hover:bg-blue-500/10 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={`${m.role}-${i}-${m.content.slice(0, 12)}`}
                className={`max-w-[92%] rounded-2xl px-3 py-2 text-[12px] leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "ml-auto bg-blue-600 text-white"
                    : "mr-auto border border-white/10 bg-white/[0.05] text-slate-100"
                }`}
              >
                <div>{m.content}</div>
                {m.role === "assistant" && (
                  <div className="mt-1.5 flex flex-col gap-1 border-t border-white/10 pt-1.5">
                    <div className="flex items-center gap-2">
                      {loadingIndex === i ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                          <Loader2 className="size-3 animate-spin" />
                          Carregando…
                        </span>
                      ) : speakingIndex === i ? (
                        <button
                          type="button"
                          onClick={stopSpeaking}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:bg-white/10"
                        >
                          <Pause className="size-3" />
                          Parar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void speakMessage(i, m.content)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-slate-200 hover:bg-white/10"
                        >
                          <Volume2 className="size-3" />
                          Escutar
                        </button>
                      )}
                    </div>
                    {audioErrorIndex === i && (
                      <p className="text-[10px] text-amber-300/90">{AUDIO_UNAVAILABLE}</p>
                    )}
                  </div>
                )}
              </div>
            ))}

            {typing && (
              <div className="mr-auto inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] text-slate-300">
                <Loader2 className="size-3.5 animate-spin text-blue-300" />
                Digitando…
              </div>
            )}
          </div>

          <form
            onSubmit={onSubmit}
            className="flex items-center gap-2 border-t border-white/10 px-3 py-2.5"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Escreva sua dúvida…"
              disabled={typing}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-400/50"
            />
            <button
              type="submit"
              disabled={typing || !input.trim()}
              aria-label="Enviar"
              className="inline-flex size-10 items-center justify-center rounded-xl bg-blue-500 text-white transition hover:bg-blue-400 disabled:opacity-40"
            >
              <Send className="size-4" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        aria-label={open ? "Fechar I.A Assistente" : "Abrir I.A Assistente"}
        onClick={() => {
          if (open) {
            closeChat();
          } else {
            setOpen(true);
          }
        }}
        className="pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full bg-blue-500 px-4 text-sm font-bold text-white shadow-[0_0_32px_-8px_rgba(37,99,235,0.95)] transition hover:bg-blue-400"
      >
        <MessageCircle className="size-5" />
        <span className="hidden sm:inline">I.A Assistente</span>
      </button>
    </div>
  );
}

/** Call from PreviewClient when payment status is known. */
export function publishStorefrontSupportVisibility(ativo: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(STOREFRONT_EVENT, { detail: { ativo } }),
  );
}

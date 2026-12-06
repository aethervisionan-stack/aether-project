"use client";

import { Loader2, Minimize2, Send, Sparkles } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { vt } from "@/components/saas/VitrineShell";
import {
  MENTOR_IA_QUICK_BUTTONS,
  type MentorIAMessage,
} from "@/lib/saas/mentor-ia-partners";

const STORAGE_KEY = "vitrine_mentor_ia_partners_v1";
const WELCOME =
  "Olá! Sou o Mentor IA Partners. Posso montar copies de WhatsApp, rebater iFood, comparar Prévia Rápida vs Detalhada e traçar um plano para subir de VIP.";

type StoredState = {
  messages: MentorIAMessage[];
};

function loadStored(): MentorIAMessage[] {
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

function saveStored(messages: MentorIAMessage[]) {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ messages } satisfies StoredState),
    );
  } catch {
    /* ignore */
  }
}

export function MentorIAPartnersWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<MentorIAMessage[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = loadStored();
    setMessages(
      stored.length > 0
        ? stored
        : [{ role: "assistant", content: WELCOME }],
    );
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveStored(messages);
  }, [messages, hydrated]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [open, messages, typing]);

  async function ask(text: string) {
    const content = text.trim();
    if (!content || typing) return;
    const userMsg: MentorIAMessage = { role: "user", content };
    const next: MentorIAMessage[] = [...messages, userMsg].slice(-24);
    setMessages(next);
    setInput("");
    setTyping(true);
    try {
      const res = await fetch("/api/afiliados/mentor-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = (await res.json()) as {
        reply?: string;
        error?: string;
      };
      const reply =
        (typeof data.reply === "string" && data.reply.trim()) ||
        data.error ||
        "Não foi possível responder agora.";
      const assistantMsg: MentorIAMessage = {
        role: "assistant",
        content: reply,
      };
      setMessages((prev) => [...prev, assistantMsg].slice(-24));
    } catch {
      const errMsg: MentorIAMessage = {
        role: "assistant",
        content:
          "Falha de rede. Tente de novo — ou use Prévia Rápida + Radar enquanto isso.",
      };
      setMessages((prev) => [...prev, errMsg].slice(-24));
    } finally {
      setTyping(false);
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void ask(input);
    }
  };

  if (!hydrated) return null;

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-40 flex flex-col items-end gap-3 sm:bottom-8 sm:right-8">
      {open ? (
        <div
          className="pointer-events-auto flex h-[540px] w-[410px] max-w-[92vw] flex-col overflow-hidden rounded-3xl border border-zinc-200/90 bg-white/95 shadow-[0_20px_50px_rgba(0,0,0,0.12)] backdrop-blur-xl"
          role="dialog"
          aria-label="Mentor IA Partners"
        >
          <header className="flex shrink-0 items-start justify-between gap-2 border-b border-zinc-100/90 px-4 py-3.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-[#18181B] text-white">
                  <Sparkles className="size-3.5" strokeWidth={1.75} />
                </span>
                <h2 className="text-[15px] font-semibold tracking-tight text-zinc-900">
                  Mentor IA Partners
                </h2>
              </div>
              <p className="mt-1 text-[12px] leading-snug text-zinc-500">
                Scripts, objeções, VIP e ferramentas
              </p>
            </div>
            <button
              type="button"
              aria-label="Minimizar Mentor IA"
              onClick={() => setOpen(false)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <Minimize2 className="size-4" strokeWidth={1.75} />
            </button>
          </header>

          <div
            ref={listRef}
            className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3"
          >
            {messages.map((m, i) => (
              <div
                key={`${m.role}-${i}`}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#18181B] text-white"
                      : "bg-[#F5F5F7] text-zinc-700"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.content}</p>
                </div>
              </div>
            ))}
            {typing ? (
              <div className="flex items-center gap-2 px-1 text-[12px] text-zinc-500">
                <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />
                Mentor pensando…
              </div>
            ) : null}
          </div>

          <div className="shrink-0 space-y-2.5 border-t border-zinc-100/90 px-3 py-3">
            <div className="flex flex-wrap gap-1.5">
              {MENTOR_IA_QUICK_BUTTONS.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  disabled={typing}
                  onClick={() => void ask(q.prompt)}
                  className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 disabled:opacity-40"
                >
                  {q.label}
                </button>
              ))}
            </div>
            <form onSubmit={onSubmit} className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value.slice(0, 2000))}
                onKeyDown={onKeyDown}
                rows={2}
                placeholder="Pergunte ao Mentor…"
                className={`${vt.input} min-h-[40px] flex-1 resize-none py-2 text-[13px]`}
                disabled={typing}
              />
              <button
                type="submit"
                disabled={typing || input.trim().length === 0}
                aria-label="Enviar"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-white disabled:opacity-40"
              >
                {typing ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Send className="size-4" strokeWidth={1.5} />
                )}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <button
          type="button"
          aria-label="Abrir Mentor IA Partners"
          onClick={() => setOpen(true)}
          className="pointer-events-auto inline-flex h-11 items-center gap-2.5 rounded-full border border-zinc-700/80 bg-zinc-900 px-4 text-white shadow-xl"
        >
          <Sparkles className="size-4" strokeWidth={1.75} aria-hidden />
          <span className="text-[13px] font-semibold tracking-tight">
            Mentor IA Partners
          </span>
        </button>
      )}
    </div>
  );
}

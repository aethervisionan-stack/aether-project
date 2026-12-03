"use client";

import { Loader2, MessageCircle, Send, X } from "lucide-react";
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
  type SupportChatMessage,
} from "@/lib/saas/support-chat";

const STORAGE_KEY = "vitrine_support_chat_v1";
const STOREFRONT_EVENT = "vitrine:storefront-status";

type StoredState = {
  messages: SupportChatMessage[];
  open?: boolean;
};

const WELCOME =
  "Olá! Sou o assistente da Vitrine. Posso explicar Site vs Loja, preços (R$ 150 + R$ 50/mês), Pix sem comissão e entrega 99.";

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
  if (pathname === "/" || pathname.startsWith("/painel")) return true;
  if (pathname.startsWith("/preview/")) return !hideActiveStorefront;
  return false;
}

export function SupportChatWidget() {
  const pathname = usePathname() || "/";
  const [hideActiveStorefront, setHideActiveStorefront] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMessages(loadStored());
    setHydrated(true);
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
          aria-label="Assistente Vitrine"
        >
          <header className="flex items-center justify-between gap-2 border-b border-white/10 bg-gradient-to-r from-blue-600/30 to-emerald-500/20 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-white">Assistente Vitrine</p>
              <p className="text-[11px] text-slate-300">Vendas & suporte · pt-BR</p>
            </div>
            <button
              type="button"
              aria-label="Fechar chat"
              onClick={() => setOpen(false)}
              className="rounded-full border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/10"
            >
              <X className="size-4" />
            </button>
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
                {m.content}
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
        aria-label={open ? "Fechar assistente" : "Abrir assistente Vitrine"}
        onClick={() => setOpen((v) => !v)}
        className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-blue-500 px-4 py-3 text-sm font-bold text-white shadow-[0_0_32px_-8px_rgba(37,99,235,0.95)] transition hover:bg-blue-400"
      >
        <MessageCircle className="size-5" />
        <span className="hidden sm:inline">Ajuda</span>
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

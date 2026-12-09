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

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const STORAGE_KEY = "myn_support_bot_v1";
const STOREFRONT_EVENT = "vitrine:storefront-status";
const WA_NUMBER = "5514991997866";

const QUICK_TOPICS = [
  {
    id: "criar",
    label: "Criar site / agenda",
    prompt:
      "Como crio um site, cardápio ou agenda online em cerca de 2 minutos no M Y N?",
  },
  {
    id: "planos",
    label: "Planos · 30 dias 0%",
    prompt:
      "Quais são os planos oficiais (R$ 100 e R$ 300), a carência de 30 dias e a comissão 0% por pedido?",
  },
  {
    id: "pix",
    label: "Pix na conta",
    prompt:
      "Como funciona o Pix direto na conta do lojista e o cartão via Stripe Connect?",
  },
  {
    id: "parceiro",
    label: "Ser parceiro",
    prompt:
      "Como funciona ser parceiro? Comissão R$ 20/mês eterna e pisos de implantação R$ 0 / R$ 50.",
  },
] as const;

const WELCOME =
  "Olá! Sou o Suporte M Y N. Posso explicar sites/menus/agendas em ~2 min, planos (R$ 100 / R$ 300 + R$ 70 após 30 dias), Pix + cartão Stripe Connect, 0% por pedido e parceria.";

type StoredState = {
  messages: ChatMessage[];
};

function loadStored(): ChatMessage[] {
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

function saveStored(messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ messages } satisfies StoredState),
    );
  } catch {
    /* ignore quota */
  }
}

function pathAllowsChat(
  pathname: string,
  hideActiveStorefront: boolean,
): boolean {
  // Active paid storefronts keep the widget off so it does not fight checkout UX.
  if (pathname.startsWith("/preview/")) return !hideActiveStorefront;
  if (pathname.startsWith("/loja/")) return false;
  return true;
}

function buildWhatsAppUrl(messages: ChatMessage[]): string {
  const lines: string[] = [
    "Olá! Quero atendimento personalizado do M Y N.",
    "",
    "Resumo da conversa com o Suporte M Y N:",
  ];
  const recent = messages.slice(-10);
  if (recent.length === 0) {
    lines.push("(ainda sem mensagens — abri o chat e pedi atendimento humano)");
  } else {
    for (const m of recent) {
      const who = m.role === "user" ? "Eu" : "Assistente";
      const text = m.content.replace(/\s+/g, " ").trim().slice(0, 280);
      lines.push(`• ${who}: ${text}`);
    }
  }
  lines.push("", "E-mail oficial: mystore.an@gmail.com");
  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${WA_NUMBER}?text=${text}`;
}

/** Call from PreviewClient when payment status is known. */
export function publishStorefrontSupportVisibility(ativo: boolean) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(STOREFRONT_EVENT, { detail: { ativo } }),
  );
}

export function SupportBotWidget() {
  const pathname = usePathname() || "/";
  const onPartners =
    pathname.startsWith("/parceiros") || pathname.startsWith("/afiliados");
  const [hideActiveStorefront, setHideActiveStorefront] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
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
    if (!hydrated) return;
    saveStored(messages);
  }, [messages, hydrated]);

  useEffect(() => {
    function onStorefront(e: Event) {
      const detail = (e as CustomEvent<{ ativo?: boolean }>).detail;
      setHideActiveStorefront(Boolean(detail?.ativo));
    }
    window.addEventListener(STOREFRONT_EVENT, onStorefront);
    return () => window.removeEventListener(STOREFRONT_EVENT, onStorefront);
  }, []);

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
      const nextMessages: ChatMessage[] = [
        ...messages,
        { role: "user", content },
      ];
      setMessages(nextMessages);
      setInput("");
      setTyping(true);
      try {
        const res = await fetch("/api/ia/suporte", {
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
          "Não consegui responder agora. Tente de novo ou fale no WhatsApp (14) 99199-7866.";
        setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "Falha de rede. Verifique a conexão ou fale com atendimento: WhatsApp (14) 99199-7866 · mystore.an@gmail.com.",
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

  // On partners pages the affiliate Mentor/live chat sits bottom-right —
  // park support bottom-left so both stay usable.
  const dockClass = onPartners
    ? "fixed bottom-5 left-5 z-[90] flex flex-col items-start gap-3"
    : "fixed bottom-5 right-5 z-[90] flex flex-col items-end gap-3";

  const waUrl = buildWhatsAppUrl(messages);

  return (
    <div className={`pointer-events-none ${dockClass}`}>
      {open && (
        <div
          className="pointer-events-auto flex w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[22px] border border-white/12 bg-[#0C0C0E]/96 shadow-[0_18px_48px_-20px_rgba(0,0,0,0.55)] backdrop-blur-xl"
          role="dialog"
          aria-label="Suporte M Y N"
        >
          <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-wide text-white">
                Suporte M Y N
              </p>
              <p className="text-[11px] text-white/45">
                Sites · menus · agendas · pt-BR
              </p>
            </div>
            <button
              type="button"
              aria-label="Fechar suporte"
              onClick={() => setOpen(false)}
              className="rounded-full border border-white/12 bg-white/[0.04] p-1.5 text-white/70 transition hover:bg-white/[0.08] hover:text-white"
            >
              <X className="size-4" strokeWidth={1.75} />
            </button>
          </header>

          <div
            ref={listRef}
            className="flex max-h-[min(24rem,55vh)] flex-col gap-2.5 overflow-y-auto px-3 py-3"
          >
            <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-3 py-2 text-[12px] leading-relaxed text-white/80">
              {WELCOME}
            </div>

            {messages.length === 0 && (
              <div className="flex flex-col gap-1.5">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    disabled={typing}
                    onClick={() => void send(topic.prompt)}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-[11px] font-medium text-white/75 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={`${m.role}-${i}-${m.content.slice(0, 12)}`}
                className={`max-w-[92%] rounded-2xl px-3 py-2 text-[12px] leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "ml-auto bg-white text-[#0C0C0E]"
                    : "mr-auto border border-white/10 bg-white/[0.05] text-white/90"
                }`}
              >
                {m.content}
              </div>
            ))}

            {typing && (
              <div className="mr-auto inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] text-white/55">
                <Loader2 className="size-3.5 animate-spin" />
                Digitando…
              </div>
            )}
          </div>

          <div className="border-t border-white/10 px-3 pt-2.5">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] px-3 py-2.5 text-center text-[11px] font-semibold leading-snug text-white/90 transition hover:bg-white/[0.1]"
            >
              Quero falar com atendimento personalizado
            </a>
          </div>

          <form
            onSubmit={onSubmit}
            className="flex items-center gap-2 px-3 py-2.5"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Pergunta livre…"
              disabled={typing}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-white outline-none placeholder:text-white/35 focus:border-white/25"
            />
            <button
              type="submit"
              disabled={typing || !input.trim()}
              aria-label="Enviar"
              className="inline-flex size-10 items-center justify-center rounded-xl bg-white text-[#0C0C0E] transition hover:bg-white/90 disabled:opacity-40"
            >
              <Send className="size-4" strokeWidth={1.75} />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        aria-label={open ? "Fechar Suporte M Y N" : "Abrir Suporte M Y N"}
        onClick={() => setOpen((v) => !v)}
        className="pointer-events-auto inline-flex h-11 items-center gap-2 rounded-full border border-white/12 bg-[#0C0C0E]/92 px-4 text-sm font-semibold text-white shadow-[0_10px_28px_-12px_rgba(0,0,0,0.55)] backdrop-blur-md transition hover:bg-[#161618]"
      >
        <MessageCircle className="size-5" strokeWidth={1.75} />
        <span className="hidden sm:inline">Suporte M Y N</span>
      </button>
    </div>
  );
}

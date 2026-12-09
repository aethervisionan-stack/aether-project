"use client";

import { Loader2, Send, X } from "lucide-react";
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

const STORAGE_KEY = "myn_support_bot_v2";
const STOREFRONT_EVENT = "vitrine:storefront-status";
const WA_NUMBER = "5514991997866";
const FAB_LABEL = "💬 Dúvidas? Suporte M Y N";

const QUICK_TOPICS = [
  {
    id: "criar",
    label: "Criar site ou agenda",
    prompt:
      "Sou leigo e uso o celular. Como começo a criar um site, cardápio ou agenda no M Y N?",
  },
  {
    id: "planos",
    label: "Planos e preços",
    prompt:
      "Quanto custa? Compara com iFood e explica os R$ 70 por mês depois de 30 dias.",
  },
  {
    id: "pix",
    label: "Pix — quem recebe?",
    prompt: "No Pix, quem recebe o dinheiro? O M Y N fica com alguma comissão?",
  },
  {
    id: "entrega",
    label: "Entrega, 99 e Uber",
    prompt:
      "Como funciona entrega própria, retirada e o que já tem de 99 e Uber?",
  },
  {
    id: "parceiro",
    label: "Ser parceiro (R$ 20)",
    prompt:
      "Quero ser afiliado/parceiro. Como funciona o R$ 20 por mês e o lucro da implantação?",
  },
] as const;

const WELCOME =
  "Olá! Sou o Suporte M Y N. Posso explicar de forma simples: criar site/agenda, preços, Pix, entrega e parceria. Se quiser pessoa de verdade, use o botão do WhatsApp.";

const NETWORK_FALLBACK =
  "Não consegui responder agora. Pode tentar de novo ou falar no WhatsApp (14) 99199-7866 · mystore.an@gmail.com.";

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
  if (pathname.startsWith("/preview/")) return !hideActiveStorefront;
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
  const onLoja = pathname.startsWith("/loja/");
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

  // On storefronts: keep the FAB but never cover cart/order (bottom-right).
  // Closed pill sits mid-left; open panel docks bottom-left above the fold.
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
            contextPath: pathname,
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          error?: string;
        };
        const reply =
          (typeof data.reply === "string" && data.reply.trim()) ||
          NETWORK_FALLBACK;
        setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
      } catch {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: NETWORK_FALLBACK },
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

  // Partners: left (affiliate widgets own the right).
  // Loja: left + higher so cart/order CTA on the right stays free.
  // Default: bottom-right.
  let dockClass =
    "fixed bottom-5 right-5 z-[90] flex flex-col items-end gap-3";
  if (onPartners) {
    dockClass =
      "fixed bottom-5 left-5 z-[90] flex flex-col items-start gap-3";
  } else if (onLoja) {
    dockClass =
      "fixed bottom-28 left-4 z-[55] flex flex-col items-start gap-3 sm:bottom-24 sm:left-5";
  }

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
                Respostas simples · pt-BR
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
            className="flex max-h-[min(24rem,50vh)] flex-col gap-2.5 overflow-y-auto px-3 py-3"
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
              <div
                className="mr-auto inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] text-white/55"
                aria-live="polite"
                aria-label="Assistente digitando"
              >
                <Loader2 className="size-3.5 animate-spin" />
                Digitando…
                <span className="inline-flex gap-0.5 pl-1" aria-hidden>
                  <span className="size-1 animate-pulse rounded-full bg-white/50" />
                  <span className="size-1 animate-pulse rounded-full bg-white/50 [animation-delay:150ms]" />
                  <span className="size-1 animate-pulse rounded-full bg-white/50 [animation-delay:300ms]" />
                </span>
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
        aria-label={open ? "Fechar Suporte M Y N" : FAB_LABEL}
        onClick={() => setOpen((v) => !v)}
        className={`pointer-events-auto inline-flex h-11 max-w-[min(100vw-2rem,20rem)] items-center gap-2 rounded-full border border-white/12 bg-[#0C0C0E]/92 px-3.5 text-[12px] font-semibold text-white shadow-[0_10px_28px_-12px_rgba(0,0,0,0.55)] backdrop-blur-md transition hover:bg-[#161618] sm:text-[13px] ${
          onLoja ? "px-3 text-[11px] sm:text-[12px]" : ""
        }`}
      >
        <span className="truncate">{open ? "Fechar suporte" : FAB_LABEL}</span>
      </button>
    </div>
  );
}

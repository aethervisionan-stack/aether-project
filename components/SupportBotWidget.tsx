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
  type PointerEvent as ReactPointerEvent,
} from "react";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

const STORAGE_KEY = "myn_support_bot_v2";
const POS_KEY = "myn_support_fab_pos_v1";
const HIDDEN_KEY = "myn_support_fab_hidden_v1";
const STOREFRONT_EVENT = "vitrine:storefront-status";
const WA_NUMBER = "5514991997866";
const FAB_SIZE = 52;
const EDGE_PAD = 12;
const DRAG_THRESHOLD = 8;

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
  "Não consegui responder agora. Pode tentar de novo ou falar no WhatsApp (14) 99199-7866 · mynewstore.an@gmail.com.";

type StoredState = {
  messages: ChatMessage[];
};

type FabPos = { x: number; y: number };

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

/** Keeps the support icon above the painel menu and the edit/gerente dock. */
function bottomReserve(pathname: string): number {
  if (typeof window === "undefined") return EDGE_PAD;
  if (!pathname.startsWith("/painel")) return EDGE_PAD;
  return window.innerWidth < 1024 ? 240 : 168;
}

function defaultPos(pathname = ""): FabPos {
  if (typeof window === "undefined") return { x: 20, y: 20 };
  return {
    x: Math.max(EDGE_PAD, window.innerWidth - FAB_SIZE - EDGE_PAD),
    y: Math.max(
      EDGE_PAD,
      window.innerHeight - FAB_SIZE - bottomReserve(pathname),
    ),
  };
}

function clampPos(pos: FabPos, pathname = ""): FabPos {
  if (typeof window === "undefined") return pos;
  const maxX = Math.max(EDGE_PAD, window.innerWidth - FAB_SIZE - EDGE_PAD);
  let maxY = Math.max(EDGE_PAD, window.innerHeight - FAB_SIZE - EDGE_PAD);
  if (pathname.startsWith("/painel")) {
    const mobile = window.innerWidth < 1024;
    const overDock = mobile || pos.x > window.innerWidth - 280;
    if (overDock) {
      maxY = Math.max(
        EDGE_PAD,
        window.innerHeight - FAB_SIZE - bottomReserve(pathname),
      );
    }
  }
  return {
    x: Math.min(maxX, Math.max(EDGE_PAD, pos.x)),
    y: Math.min(maxY, Math.max(EDGE_PAD, pos.y)),
  };
}

function loadPos(pathname = ""): FabPos {
  if (typeof window === "undefined") return { x: 20, y: 20 };
  try {
    const raw = localStorage.getItem(POS_KEY);
    if (!raw) return defaultPos(pathname);
    const parsed = JSON.parse(raw) as FabPos;
    if (
      typeof parsed?.x === "number" &&
      typeof parsed?.y === "number" &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y)
    ) {
      return clampPos(parsed, pathname);
    }
  } catch {
    /* ignore */
  }
  return defaultPos(pathname);
}

function savePos(pos: FabPos, pathname = "") {
  try {
    localStorage.setItem(POS_KEY, JSON.stringify(clampPos(pos, pathname)));
  } catch {
    /* ignore */
  }
}

function loadHidden(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

function saveHidden(hidden: boolean) {
  try {
    if (hidden) localStorage.setItem(HIDDEN_KEY, "1");
    else localStorage.removeItem(HIDDEN_KEY);
  } catch {
    /* ignore */
  }
}

function pathAllowsChat(
  pathname: string,
  hideActiveStorefront: boolean,
): boolean {
  const onStorefront =
    pathname.startsWith("/preview/") ||
    pathname.startsWith("/previa/") ||
    pathname.startsWith("/loja/") ||
    pathname.startsWith("/site/");
  if (onStorefront && hideActiveStorefront) return false;
  // The client area has its own edit and store-manager buttons above the menu.
  if (pathname.startsWith("/painel")) return false;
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
  lines.push("", "E-mail oficial: mynewstore.an@gmail.com");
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
  const [hideActiveStorefront, setHideActiveStorefront] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [pos, setPos] = useState<FabPos>({ x: 20, y: 20 });
  const [dragging, setDragging] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    setMessages(loadStored());
    setPos(loadPos(pathname));
    setHidden(loadHidden());
    setHydrated(true);
  }, [pathname]);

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
    function onResize() {
      setPos((p) => clampPos(p, pathname));
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [pathname]);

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

  function onFabPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  }

  function onFabPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    drag.moved = true;
    setPos(
      clampPos(
        {
          x: drag.originX + dx,
          y: drag.originY + dy,
        },
        pathname,
      ),
    );
  }

  function onFabPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const wasDrag = drag.moved;
    dragRef.current = null;
    setDragging(false);
    if (wasDrag) {
      setPos((p) => {
        const next = clampPos(p, pathname);
        savePos(next, pathname);
        return next;
      });
      return;
    }
    setOpen((v) => !v);
  }

  function dismissFab() {
    setOpen(false);
    setHidden(true);
    saveHidden(true);
  }

  function restoreFab() {
    setHidden(false);
    saveHidden(false);
    setPos(defaultPos(pathname));
    savePos(defaultPos(pathname), pathname);
  }

  if (!visible || !hydrated) return null;

  if (hidden) {
    return (
      <button
        type="button"
        onClick={restoreFab}
        className="pointer-events-auto fixed bottom-3 left-3 z-[90] rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-[10px] font-medium text-white/70 backdrop-blur-md hover:bg-black/70 hover:text-white"
        aria-label="Mostrar suporte M Y N"
      >
        Suporte
      </button>
    );
  }

  const waUrl = buildWhatsAppUrl(messages);
  const vw = typeof window !== "undefined" ? window.innerWidth : 400;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const panelWidth = Math.min(352, vw - 24);
  const panelLeft = Math.min(
    Math.max(EDGE_PAD, pos.x + FAB_SIZE - panelWidth),
    Math.max(EDGE_PAD, vw - 24 - Math.min(320, panelWidth)),
  );
  const spaceAbove = pos.y;
  const spaceBelow = vh - pos.y - FAB_SIZE;
  const openUp = spaceAbove > spaceBelow;
  const panelStyle = openUp
    ? {
        left: panelLeft,
        bottom: Math.max(EDGE_PAD, vh - pos.y + 10),
      }
    : {
        left: panelLeft,
        top: Math.min(vh - 80, pos.y + FAB_SIZE + 10),
      };

  return (
    <div className="pointer-events-none fixed inset-0 z-[90]">
      {open ? (
        <div
          className="pointer-events-auto absolute flex max-h-[90dvh] w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[22px] border border-white/12 bg-[#0C0C0E]/96 shadow-[0_18px_48px_-20px_rgba(0,0,0,0.55)] backdrop-blur-xl"
          style={panelStyle}
          role="dialog"
          aria-label="Suporte M Y N"
        >
          <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[13px] font-semibold tracking-wide text-white">
                Suporte M Y N
              </p>
              <p className="text-[11px] text-white/45">
                Arraste o ícone para reposicionar · pt-BR
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Remover botão de suporte"
                onClick={dismissFab}
                className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-white/70 transition hover:bg-white/[0.08] hover:text-white"
              >
                Remover
              </button>
              <button
                type="button"
                aria-label="Fechar suporte"
                onClick={() => setOpen(false)}
                className="rounded-full border border-white/12 bg-white/[0.04] p-1.5 text-white/70 transition hover:bg-white/[0.08] hover:text-white"
              >
                <X className="size-4" strokeWidth={1.75} />
              </button>
            </div>
          </header>

          <div
            ref={listRef}
            className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3 py-3"
          >
            <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-3 py-2 text-[12px] leading-relaxed text-white/80">
              {WELCOME}
            </div>

            {messages.length === 0 ? (
              <div className="flex flex-col gap-1.5">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    disabled={typing}
                    onClick={() => void send(topic.prompt)}
                    className="flex min-h-11 items-center rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2 text-left text-[13px] font-medium text-white/75 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white disabled:opacity-50"
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            ) : null}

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

            {typing ? (
              <div
                className="mr-auto inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11px] text-white/55"
                aria-live="polite"
                aria-label="Assistente digitando"
              >
                <Loader2 className="size-3.5 animate-spin" />
                Digitando…
              </div>
            ) : null}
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
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-base text-white outline-none placeholder:text-white/35 focus:border-white/25"
            />
            <button
              type="submit"
              disabled={typing || !input.trim()}
              aria-label="Enviar"
              className="inline-flex size-11 items-center justify-center rounded-xl bg-white text-[#0C0C0E] transition hover:bg-white/90 disabled:opacity-40"
            >
              <Send className="size-4" strokeWidth={1.75} />
            </button>
          </form>
        </div>
      ) : null}

      <button
        type="button"
        aria-label={
          open
            ? "Fechar Suporte M Y N"
            : "Abrir Suporte M Y N — arraste para mover"
        }
        aria-expanded={open}
        onPointerDown={onFabPointerDown}
        onPointerMove={onFabPointerMove}
        onPointerUp={onFabPointerUp}
        onPointerCancel={onFabPointerUp}
        className={`pointer-events-auto absolute inline-flex size-[52px] touch-none items-center justify-center rounded-full border border-white/15 bg-[#0C0C0E]/92 text-white shadow-[0_10px_28px_-12px_rgba(0,0,0,0.55)] backdrop-blur-md transition hover:bg-[#161618] ${
          dragging ? "cursor-grabbing scale-105" : "cursor-grab"
        }`}
        style={{ left: pos.x, top: pos.y }}
      >
        {open ? (
          <X className="size-5" strokeWidth={1.75} aria-hidden />
        ) : (
          <MessageCircle className="size-5" strokeWidth={1.75} aria-hidden />
        )}
      </button>
    </div>
  );
}

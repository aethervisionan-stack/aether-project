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
} from "@/lib/voice-announcer";

export const GERENTE_ASK_EVENT = "myn-gerente-ask";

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
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
};

function speechCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const host = window as Window & {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return host.SpeechRecognition || host.webkitSpeechRecognition || null;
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
        <button
          type="button"
          onClick={() => setManagerVoiceEnabled(!enabled)}
          className={`inline-flex h-11 items-center rounded-full px-4 text-[13px] font-semibold ${
            enabled
              ? "bg-zinc-950 text-white"
              : "border border-zinc-300 bg-white text-zinc-950"
          }`}
        >
          {enabled
            ? "🔊 Voz do Gerente Ativa / Mudar"
            : "🔇 Voz do Gerente Desligada / Mudar"}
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
  const [error, setError] = useState<string | null>(null);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setInput("");
    setError(null);
    const history = turns;
    setTurns((prev) => [...prev, { role: "user", content: text }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ia/assistente-lojista", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          question: text,
          messages: history,
        }),
      });
      const data = (await res.json()) as { reply?: string; message?: string; error?: string };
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
      setTurns((prev) => [...prev, { role: "assistant", content: reply }]);
      if (speakReply) speakPtBr(reply, { interrupt: true });
    } catch {
      setError("Sem conexão para falar com o gerente.");
    } finally {
      setBusy(false);
    }
  }

  function listen() {
    const Ctor = speechCtor();
    if (!Ctor) {
      setError("Este aparelho não liberou o microfone do navegador.");
      return;
    }
    const rec = new Ctor();
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.onresult = (event) => {
      const said = String(event.results?.[0]?.[0]?.transcript || "").trim();
      if (said) setInput(said);
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    setListening(true);
    setError(null);
    try {
      rec.start();
    } catch {
      setListening(false);
      setError("Não consegui abrir o microfone.");
    }
  }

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
        <section className="fixed right-3 z-[46] flex max-h-[min(52vh,28rem)] w-[min(100vw-1.5rem,22rem)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-zinc-950/80 text-white shadow-[0_20px_60px_-24px_rgba(0,0,0,0.85)] backdrop-blur-xl bottom-[calc(9rem+env(safe-area-inset-bottom))] lg:bottom-44 lg:right-6">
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
            <button
              type="button"
              onClick={listen}
              className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/15 ${
                listening ? "bg-red-500 text-white" : "bg-white/10 text-white"
              }`}
              aria-label="Falar a pergunta"
            >
              <Mic className="size-4" />
            </button>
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
          onClick={() => setOpen(!open)}
          className="fixed bottom-5 right-5 z-[45] inline-flex h-14 items-center gap-2 rounded-full border border-white/20 bg-zinc-950/80 px-5 text-[14px] font-semibold text-white shadow-[0_16px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        >
          <Volume2 className="size-4" aria-hidden />
          Gerente IA da Loja
        </button>
      )}
    </>
  );
}

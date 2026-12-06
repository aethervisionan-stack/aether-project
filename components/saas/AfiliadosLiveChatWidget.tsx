"use client";

import { Loader2, MessageCircle, Minimize2, Send, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { vt } from "@/components/saas/VitrineShell";
import { iniciaisNome, type VipNivelId } from "@/lib/saas/afiliados";

export type ChatMensagem = {
  id: string;
  user_id: string;
  afiliado_codigo: string;
  autor_nome: string;
  nivel_vip: VipNivelId | number;
  mensagem: string;
  destaque_venda: boolean;
  created_at: string;
  avatar_url?: string;
  nome?: string;
  sobrenome?: string;
  vendas_ativadas?: number;
};

type Props = {
  afiliadoCodigo: string;
  autorNome: string;
};

const POLL_MS = 8_000;
const MAX_CHARS = 400;
const SEEN_KEY = "afiliados_live_chat_seen_id";

const inputApple = vt.input;

function formatChatTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) {
      return d.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function readSeenId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function writeSeenId(id: string) {
  try {
    sessionStorage.setItem(SEEN_KEY, id);
  } catch {
    /* ignore */
  }
}

function VipBadge({ nivel }: { nivel: number }) {
  const n = Math.min(7, Math.max(1, Math.round(nivel) || 1));
  return (
    <span className="inline-flex items-center rounded-full bg-[#18181B] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white">
      VIP {n}
    </span>
  );
}

function AvatarBubble({
  nome,
  avatarUrl,
  onOpen,
}: {
  nome: string;
  avatarUrl?: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Ver perfil de ${nome}`}
      className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-700 ring-1 ring-zinc-200/80 transition hover:ring-zinc-400"
    >
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt="" className="size-full object-cover" />
      ) : (
        iniciaisNome(nome)
      )}
    </button>
  );
}

function MiniProfileCard({
  m,
  onClose,
}: {
  m: ChatMensagem;
  onClose: () => void;
}) {
  const nome = m.autor_nome || "Parceiro";
  const vendas = Math.max(0, Math.round(Number(m.vendas_ativadas) || 0));
  return (
    <div className="absolute left-3 right-3 top-14 z-10 rounded-2xl border border-zinc-200/90 bg-white/95 p-4 shadow-[0_16px_40px_rgba(0,0,0,0.12)] backdrop-blur-xl">
      <div className="flex items-start gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-100 text-[13px] font-semibold text-zinc-700">
          {m.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={m.avatar_url} alt="" className="size-full object-cover" />
          ) : (
            iniciaisNome(nome)
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-[15px] font-semibold tracking-tight text-zinc-900">
              {nome}
            </p>
            <VipBadge nivel={Number(m.nivel_vip)} />
          </div>
          <p className="mt-1 font-mono text-[11px] text-zinc-500">
            {m.afiliado_codigo || "—"}
          </p>
          <p className="mt-2 text-[13px] text-zinc-600">
            <span className="tabular-nums font-semibold text-zinc-900">
              {vendas}
            </span>{" "}
            vendas ativadas
          </p>
        </div>
        <button
          type="button"
          aria-label="Fechar perfil"
          onClick={onClose}
          className="inline-flex size-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900"
        >
          <X className="size-3.5" strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

function MessageBubble({
  m,
  onOpenProfile,
}: {
  m: ChatMensagem;
  onOpenProfile: (m: ChatMensagem) => void;
}) {
  const highlight = m.destaque_venda;
  const vendas = Math.max(0, Math.round(Number(m.vendas_ativadas) || 0));
  return (
    <li
      className={`flex gap-2.5 rounded-2xl px-1 py-1.5 ${
        highlight
          ? "border border-amber-300/70 bg-gradient-to-br from-amber-50/80 via-white to-emerald-50/60"
          : ""
      }`}
    >
      <AvatarBubble
        nome={m.autor_nome}
        avatarUrl={m.avatar_url}
        onOpen={() => onOpenProfile(m)}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenProfile(m)}
            className="text-[13px] font-semibold tracking-tight text-zinc-900 transition hover:underline"
          >
            {m.autor_nome}
          </button>
          <VipBadge nivel={Number(m.nivel_vip)} />
          <span className="text-[10px] tabular-nums text-zinc-400">
            {vendas} vendas
          </span>
          {highlight ? (
            <span className="text-[10px] font-medium text-amber-700/90">
              Venda Fechada
            </span>
          ) : null}
          <span className="text-[11px] tabular-nums text-zinc-400">
            {formatChatTime(m.created_at)}
          </span>
        </div>
        <div
          className={`mt-1 inline-block max-w-full rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed text-zinc-700 ${
            highlight
              ? "border border-emerald-200/80 bg-white/90"
              : "bg-[#F5F5F7]"
          }`}
        >
          <p className="whitespace-pre-wrap break-words">{m.mensagem}</p>
        </div>
      </div>
    </li>
  );
}

export function AfiliadosLiveChatWidget({
  afiliadoCodigo,
  autorNome,
}: Props) {
  const [open, setOpen] = useState(false);
  const [mensagens, setMensagens] = useState<ChatMensagem[]>([]);
  const [draft, setDraft] = useState("");
  const [destaqueVenda, setDestaqueVenda] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [seenId, setSeenId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [profileMsg, setProfileMsg] = useState<ChatMensagem | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const stickBottom = useRef(true);
  const openRef = useRef(false);

  useEffect(() => {
    setSeenId(readSeenId());
    setHydrated(true);
  }, []);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const scrollToBottom = useCallback((force = false) => {
    const el = feedRef.current;
    if (!el) return;
    if (force || stickBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const markSeen = useCallback((list: ChatMensagem[]) => {
    const last = list[list.length - 1];
    if (!last) return;
    writeSeenId(last.id);
    setSeenId(last.id);
  }, []);

  const loadMensagens = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setLoading(true);
    try {
      const res = await fetch("/api/afiliados/chat");
      const data = (await res.json()) as {
        mensagens?: ChatMensagem[];
        tableReady?: boolean;
        warning?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Falha ao carregar o chat.");
        return;
      }
      setError(null);
      setWarning(data.warning || null);
      const list = Array.isArray(data.mensagens) ? data.mensagens : [];
      setMensagens(list);
      if (openRef.current) {
        markSeen(list);
      }
    } catch {
      setError("Falha ao carregar o chat.");
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, [markSeen]);

  useEffect(() => {
    void loadMensagens();
    const id = window.setInterval(() => void loadMensagens({ silent: true }), POLL_MS);
    return () => window.clearInterval(id);
  }, [loadMensagens]);

  useEffect(() => {
    if (open) {
      markSeen(mensagens);
      scrollToBottom(true);
    } else {
      setProfileMsg(null);
    }
  }, [open, mensagens, markSeen, scrollToBottom]);

  const onFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickBottom.current = dist < 48;
  };

  const newCount = (() => {
    if (open || mensagens.length === 0) return 0;
    if (!seenId) return mensagens.length;
    const idx = mensagens.findIndex((m) => m.id === seenId);
    if (idx < 0) return mensagens.length;
    return Math.max(0, mensagens.length - idx - 1);
  })();

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/afiliados/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          afiliado_codigo: afiliadoCodigo,
          autor_nome: autorNome,
          mensagem: text,
          destaque_venda: destaqueVenda,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        mensagem?: ChatMensagem;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || "Falha ao enviar.");
        return;
      }
      setDraft("");
      setDestaqueVenda(false);
      if (data.mensagem) {
        stickBottom.current = true;
        setMensagens((prev) => {
          const next = prev.some((m) => m.id === data.mensagem!.id)
            ? prev
            : [...prev, data.mensagem!].slice(-60);
          markSeen(next);
          return next;
        });
      } else {
        await loadMensagens({ silent: true });
      }
    } catch {
      setError("Falha ao enviar.");
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  if (!hydrated) return null;

  return (
    <div className="pointer-events-none fixed bottom-6 left-6 z-40 flex flex-col items-start gap-3 sm:bottom-8 sm:left-8">
      {open ? (
        <div
          className="pointer-events-auto relative flex h-[540px] w-[410px] max-w-[92vw] flex-col overflow-hidden rounded-3xl border border-zinc-200/90 bg-white/95 shadow-[0_20px_50px_rgba(0,0,0,0.12)] backdrop-blur-xl"
          role="dialog"
          aria-label="Comunidade ao Vivo"
        >
          <header className="flex shrink-0 items-start justify-between gap-2 border-b border-zinc-100/90 px-4 py-3.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[15px] font-semibold tracking-tight text-zinc-900">
                  Comunidade ao Vivo
                </h2>
                <span className="relative flex size-1.5" aria-hidden>
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/70 opacity-70" />
                  <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                </span>
              </div>
              <p className="mt-0.5 text-[12px] leading-snug text-zinc-500">
                Tire dúvidas com parceiros online
              </p>
            </div>
            <button
              type="button"
              aria-label="Minimizar chat"
              onClick={() => setOpen(false)}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900"
            >
              <Minimize2 className="size-4" strokeWidth={1.75} />
            </button>
          </header>

          {profileMsg ? (
            <MiniProfileCard m={profileMsg} onClose={() => setProfileMsg(null)} />
          ) : null}

          <div
            ref={feedRef}
            onScroll={onFeedScroll}
            className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3"
          >
            {loading && mensagens.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-16 text-zinc-500">
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                Carregando conversas…
              </div>
            ) : mensagens.length === 0 ? (
              <div className="px-2 py-14 text-center text-[13px] text-zinc-500">
                {warning ||
                  "Nenhuma mensagem ainda. Compartilhe uma dica ou uma venda fechada."}
              </div>
            ) : (
              <ul className="space-y-1">
                {mensagens.map((m) => (
                  <MessageBubble
                    key={m.id}
                    m={m}
                    onOpenProfile={setProfileMsg}
                  />
                ))}
              </ul>
            )}
          </div>

          <form
            onSubmit={onSubmit}
            className="shrink-0 space-y-2.5 border-t border-zinc-100/90 px-3 py-3"
          >
            {error ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
                {error}
              </p>
            ) : null}

            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-zinc-600">
              <input
                type="checkbox"
                checked={destaqueVenda}
                onChange={(e) => setDestaqueVenda(e.target.checked)}
                className="size-3.5 rounded border-zinc-300 accent-[#18181B]"
              />
              <span>🎉 Compartilhar Venda Fechada</span>
            </label>

            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, MAX_CHARS))}
                onKeyDown={onKeyDown}
                rows={2}
                maxLength={MAX_CHARS}
                placeholder="Escreva uma dica, script ou celebração…"
                className={`${inputApple} min-h-[40px] flex-1 resize-none py-2 text-[13px]`}
                disabled={sending}
              />
              <button
                type="submit"
                disabled={sending || draft.trim().length === 0}
                aria-label="Enviar"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-white disabled:opacity-40"
              >
                {sending ? (
                  <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Send className="size-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
            <p className="text-[10px] tabular-nums text-zinc-400">
              Enter envia · {draft.length}/{MAX_CHARS}
            </p>
          </form>
        </div>
      ) : (
        <button
          type="button"
          aria-label="Abrir Chat Parceiros ao Vivo"
          onClick={() => setOpen(true)}
          className="pointer-events-auto relative inline-flex h-11 items-center gap-2.5 rounded-full border border-zinc-700/80 bg-zinc-900 px-4 text-white shadow-xl"
        >
          <span className="relative inline-flex">
            <MessageCircle className="size-4" strokeWidth={1.75} aria-hidden />
            <span className="absolute -right-0.5 -top-0.5 flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/80 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
          </span>
          <span className="text-[13px] font-semibold tracking-tight">
            Chat Parceiros ao Vivo
          </span>
          {newCount > 0 ? (
            <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
              {newCount > 99 ? "99+" : newCount}
            </span>
          ) : null}
        </button>
      )}
    </div>
  );
}

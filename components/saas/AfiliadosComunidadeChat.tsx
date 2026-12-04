"use client";

import { Loader2, Radio, Send } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { vt } from "@/components/saas/VitrineShell";
import type { VipNivelId } from "@/lib/saas/afiliados";

export type ChatMensagem = {
  id: string;
  user_id: string;
  afiliado_codigo: string;
  autor_nome: string;
  nivel_vip: VipNivelId | number;
  mensagem: string;
  destaque_venda: boolean;
  created_at: string;
};

type Props = {
  afiliadoCodigo: string;
  autorNome: string;
  compact?: boolean;
  onOpenFull?: () => void;
};

const POLL_MS = 8_000;
const MAX_CHARS = 400;

const card = vt.cardFlush;
const titleTight = "tracking-tight text-zinc-900";
const inputApple = vt.input;

function initials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "P";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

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

function LiveDot({ label = "Ao vivo" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
      <span className="relative flex size-1.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400/70 opacity-70" />
        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
      </span>
      {label}
    </span>
  );
}

function VipBadge({ nivel }: { nivel: number }) {
  const n = Math.min(7, Math.max(1, Math.round(nivel) || 1));
  return (
    <span className="inline-flex items-center rounded-full bg-[#18181B] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white">
      VIP {n}
    </span>
  );
}

function MessageBubble({ m }: { m: ChatMensagem }) {
  const highlight = m.destaque_venda;
  return (
    <li
      className={`flex gap-2.5 rounded-2xl px-1 py-1.5 ${
        highlight
          ? "border border-amber-300/70 bg-gradient-to-br from-amber-50/80 via-white to-emerald-50/60"
          : ""
      }`}
    >
      <div
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-700"
        aria-hidden
      >
        {initials(m.autor_nome)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`text-[13px] font-semibold ${titleTight}`}>
            {m.autor_nome}
          </span>
          <VipBadge nivel={Number(m.nivel_vip)} />
          {highlight ? (
            <span className="text-[10px] font-medium text-amber-700/90">
              Venda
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

export function AfiliadosComunidadePreview({
  onOpenFull,
}: {
  onOpenFull: () => void;
}) {
  const [preview, setPreview] = useState<ChatMensagem[]>([]);
  const [ready, setReady] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/afiliados/chat");
        const data = (await res.json()) as {
          mensagens?: ChatMensagem[];
          tableReady?: boolean;
        };
        if (cancelled) return;
        setReady(data.tableReady !== false);
        const list = Array.isArray(data.mensagens) ? data.mensagens : [];
        setPreview(list.slice(-3));
      } catch {
        if (!cancelled) setPreview([]);
      }
    };
    void load();
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  return (
    <div className={`${card} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-2 text-[12px] font-medium text-zinc-500">
            <Radio className="size-3.5" strokeWidth={1.5} aria-hidden />
            Comunidade
            <LiveDot />
          </p>
          <h3 className={`mt-1.5 text-[16px] font-semibold ${titleTight}`}>
            Networking ao vivo
          </h3>
          <p className="mt-1 text-[13px] leading-relaxed text-zinc-500">
            Dicas, scripts e celebração de ativações com outros parceiros.
          </p>
        </div>
      </div>

      {preview.length > 0 ? (
        <ul className="mt-4 space-y-2 border-t border-black/[0.04] pt-3">
          {preview.map((m) => (
            <li key={m.id} className="flex items-start gap-2 text-[12px]">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[9px] font-semibold text-zinc-600">
                {initials(m.autor_nome)}
              </span>
              <p className="min-w-0 flex-1 truncate text-zinc-600">
                <span className="font-medium text-zinc-900">{m.autor_nome}</span>
                {" · "}
                {m.mensagem}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-[13px] text-zinc-500">
          {ready
            ? "Seja o primeiro a compartilhar uma dica."
            : "Chat em preparação — migration pendente no Supabase."}
        </p>
      )}

      <button
        type="button"
        onClick={onOpenFull}
        className={`mt-4 w-full ${vt.btnDark}`}
      >
        Abrir Comunidade
      </button>
    </div>
  );
}

export function AfiliadosComunidadeChat({
  afiliadoCodigo,
  autorNome,
}: Props) {
  const [mensagens, setMensagens] = useState<ChatMensagem[]>([]);
  const [draft, setDraft] = useState("");
  const [destaqueVenda, setDestaqueVenda] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const stickBottom = useRef(true);

  const scrollToBottom = useCallback((force = false) => {
    const el = feedRef.current;
    if (!el) return;
    if (force || stickBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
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
      setMensagens(Array.isArray(data.mensagens) ? data.mensagens : []);
    } catch {
      setError("Falha ao carregar o chat.");
    } finally {
      if (!opts?.silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMensagens();
    const id = window.setInterval(() => void loadMensagens({ silent: true }), POLL_MS);
    return () => window.clearInterval(id);
  }, [loadMensagens]);

  useEffect(() => {
    scrollToBottom();
  }, [mensagens, scrollToBottom]);

  const onFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickBottom.current = dist < 48;
  };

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
          if (prev.some((m) => m.id === data.mensagem!.id)) return prev;
          return [...prev, data.mensagem!].slice(-60);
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

  return (
    <section className="space-y-4">
      <div className={`${card} overflow-hidden`}>
        <div className="border-b border-black/[0.06] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`text-[17px] font-semibold ${titleTight}`}>
              Comunidade Vitrine Partners
            </h2>
            <LiveDot />
          </div>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-zinc-500">
            Troque dicas de abordagem, scripts e celebre suas ativações
          </p>
        </div>

        <div
          ref={feedRef}
          onScroll={onFeedScroll}
          className="max-h-[min(52vh,420px)] min-h-[220px] space-y-1 overflow-y-auto px-3 py-3 sm:px-4"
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
                <MessageBubble key={m.id} m={m} />
              ))}
            </ul>
          )}
        </div>

        <form
          onSubmit={onSubmit}
          className="space-y-3 border-t border-black/[0.06] px-4 py-4 sm:px-5"
        >
          {error ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700">
              {error}
            </p>
          ) : null}

          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-zinc-600">
            <input
              type="checkbox"
              checked={destaqueVenda}
              onChange={(e) => setDestaqueVenda(e.target.checked)}
              className="size-4 rounded border-zinc-300 accent-[#18181B]"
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
              className={`${inputApple} min-h-[44px] flex-1 resize-none py-2.5`}
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || draft.trim().length === 0}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#18181B] px-4 text-[13px] font-medium text-white disabled:opacity-40"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <Send className="size-4" strokeWidth={1.5} />
              )}
              Enviar
            </button>
          </div>
          <p className="text-[11px] tabular-nums text-zinc-400">
            Enter envia · {draft.length}/{MAX_CHARS}
          </p>
        </form>
      </div>
    </section>
  );
}

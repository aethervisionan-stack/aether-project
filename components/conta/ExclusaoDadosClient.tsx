"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { beginGoogleLoginForEdit } from "@/lib/saas/google-edit-auth";
import { CONFIRMACAO_EXCLUSAO, linkWhatsappFundador } from "@/lib/saas/excluir-conta";
import { createSupabaseBrowserClient } from "@/lib/saas/supabase-browser";

type Loja = { id: string; nome: string };

export function ExclusaoDadosClient() {
  const [email, setEmail] = useState("");
  const [lojas, setLojas] = useState<Loja[]>([]);
  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [done, setDone] = useState("");

  const load = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) {
      setAuthed(false);
      setEmail("");
      setLojas([]);
      return;
    }
    setAuthed(true);
    setEmail(String(user.email || ""));
    const response = await fetch("/api/conta/excluir", { cache: "no-store" });
    const json = (await response.json().catch(() => ({}))) as {
      email?: string;
      lojas?: Loja[];
      error?: string;
    };
    if (!response.ok) {
      setNotice(json.error || "Não foi possível carregar suas lojas.");
      return;
    }
    setEmail(json.email || String(user.email || ""));
    setLojas(Array.isArray(json.lojas) ? json.lojas : []);
    setNotice("");
  }, []);

  useEffect(() => {
    let cancel = false;
    void load().finally(() => {
      if (!cancel) setReady(true);
    });
    const supabase = createSupabaseBrowserClient();
    const { data } = supabase.auth.onAuthStateChange(() => {
      void load();
    });
    return () => {
      cancel = true;
      data.subscription.unsubscribe();
    };
  }, [load]);

  const whatsapp = useMemo(
    () =>
      linkWhatsappFundador({
        email,
        lojas: lojas.map((loja) => loja.nome),
        motivo,
      }),
    [email, lojas, motivo],
  );

  async function entrar() {
    setBusy(true);
    setNotice("");
    try {
      await beginGoogleLoginForEdit({ returnPath: "/exclusao-de-dados" });
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Não foi possível abrir o Google.",
      );
      setBusy(false);
    }
  }

  async function excluir() {
    if (confirmacao.trim() !== CONFIRMACAO_EXCLUSAO) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/conta/excluir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacao: confirmacao.trim() }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        mensagem?: string;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(json.error || "Não foi possível excluir a conta.");
      }
      try {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.signOut();
      } catch {
        /* a sessão no servidor já foi encerrada */
      }
      setDone(
        json.mensagem ||
          "Exclusão concluída. Sua conta, suas lojas e seus dados foram removidos.",
      );
      setAuthed(false);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Não foi possível excluir a conta.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return <p className="text-sm text-white/60">Verificando sua conta…</p>;
  }

  if (done) {
    return (
      <div className="rounded-3xl border border-[#10B981]/40 bg-[#10B981]/10 p-4 sm:p-6">
        <p className="text-[15px] font-semibold leading-relaxed text-white">{done}</p>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => void entrar()}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-white px-4 text-center text-[15px] font-semibold text-zinc-950 disabled:opacity-60"
        >
          {busy ? "Abrindo o Google…" : "Continuar com o Google"}
        </button>
        {notice ? <p className="text-[13px] leading-relaxed text-amber-200">{notice}</p> : null}
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
        <p className="text-[12px] font-medium text-white/50">Conta verificada</p>
        <p className="mt-1 break-all text-[15px] font-semibold text-white">{email}</p>
        <p className="mt-3 text-[13px] font-medium text-white/70">Lojas desta conta</p>
        {lojas.length === 0 ? (
          <p className="mt-1 text-[13px] leading-relaxed text-white/55">
            Nenhuma loja vinculada a este e-mail. A exclusão ainda remove o login e o perfil de parceiro, se existir.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {lojas.map((loja) => (
              <li
                key={loja.id}
                className="break-words rounded-2xl bg-black/30 px-3 py-2 text-[14px] text-white"
              >
                {loja.nome}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-3xl border border-[#10B981]/50 bg-[#10B981]/10 p-4 sm:p-5">
        <h2 className="text-[18px] font-semibold leading-snug text-white">
          Antes de excluir, podemos resolver isso com você?
        </h2>
        <p className="mt-2 text-[14px] leading-relaxed text-white/80">
          Se você teve qualquer dificuldade técnica, dúvida na configuração ou quer negociar uma condição especial para não fechar sua vitrine, fale diretamente com o fundador agora mesmo.
        </p>
        <label className="mt-4 block text-[13px] font-medium text-white/70">
          Motivo ou feedback (opcional)
          <textarea
            value={motivo}
            onChange={(event) => setMotivo(event.target.value.slice(0, 500))}
            rows={3}
            className="mt-2 w-full resize-y rounded-2xl border border-white/15 bg-zinc-950 px-3 py-2 text-[14px] text-white outline-none"
            placeholder="Conte o que aconteceu, se quiser."
          />
        </label>
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-[#10B981] px-4 text-center text-[15px] font-semibold leading-tight text-zinc-950"
        >
          📲 Falar no WhatsApp com o Fundador Antes de Excluir
        </a>
      </div>

      <div className="rounded-3xl border border-red-500/25 bg-black/20 p-4 sm:p-5">
        <p className="text-[13px] font-medium text-white/55">Zona de exclusão permanente</p>
        <p className="mt-2 text-[13px] leading-relaxed text-white/60">
          Isso apaga a loja, o cardápio, os pedidos, a conexão do WhatsApp e o perfil de parceiro. Não dá para desfazer.
        </p>
        <label className="mt-4 block text-[13px] font-medium text-white/70">
          Digite EXCLUIR para confirmar
          <input
            value={confirmacao}
            onChange={(event) => setConfirmacao(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="mt-2 w-full rounded-2xl border border-white/15 bg-zinc-950 px-3 py-3 text-[15px] tracking-wide text-white outline-none"
          />
        </label>
        <button
          type="button"
          disabled={busy || confirmacao.trim() !== CONFIRMACAO_EXCLUSAO}
          onClick={() => void excluir()}
          className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-red-600 px-4 text-center text-[14px] font-semibold leading-tight text-white disabled:opacity-40"
        >
          {busy ? "Excluindo…" : "🗑️ Excluir Minha Loja e Todos os Meus Dados Permanentemente"}
        </button>
        {notice ? <p className="mt-3 text-[13px] leading-relaxed text-amber-200">{notice}</p> : null}
      </div>
    </div>
  );
}

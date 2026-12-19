"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { sanitizeDomainSlug } from "@/lib/saas/domain";

const SESSION_KEY = "myn-entregador-sessao";
const STORE_KEY = "myn-entregador-loja";

async function clearDriverBrowserSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(STORE_KEY);
  } catch {
    /* o formulário de entrada segue disponível */
  }
  try {
    await fetch("/api/entregadores/logout", {
      method: "POST",
      credentials: "include",
    });
  } catch {
    /* o cookie antigo expira no próximo login */
  }
}

export function EntregadorEntryClient({ initialLoja }: { initialLoja: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<"entrar" | "cadastro">("entrar");
  const [slug, setSlug] = useState(initialLoja);
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [pin, setPin] = useState("");
  const [pix, setPix] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    const wanted = sanitizeDomainSlug(initialLoja);
    if (!wanted) return;
    setSlug(wanted);
    setTab("entrar");
    let savedStore = "";
    let savedSession = "";
    try {
      savedStore = sanitizeDomainSlug(
        window.localStorage.getItem(STORE_KEY) || "",
      );
      savedSession = window.localStorage.getItem(SESSION_KEY) || "";
    } catch {
      savedStore = "";
      savedSession = "";
    }
    if ((savedStore || savedSession) && savedStore !== wanted) {
      void clearDriverBrowserSession();
    }
  }, [initialLoja]);

  async function enter() {
    const store = sanitizeDomainSlug(slug);
    const code = pin.replace(/\D+/g, "").slice(0, 6);
    if (!store || code.length < 4) {
      setError("Informe o código da loja e o PIN.");
      return;
    }
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch("/api/entregadores/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ slug: store, whatsapp, pin: code }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        session?: string;
        slug?: string;
      };
      if (!res.ok || !data.ok || !data.session) {
        throw new Error(data.error || "Não foi possível entrar.");
      }
      window.localStorage.setItem(SESSION_KEY, data.session);
      window.localStorage.setItem(STORE_KEY, data.slug || store);
      router.push(`/entregador/${data.slug || store}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao entrar.");
      setBusy(false);
    }
  }

  async function register() {
    const store = sanitizeDomainSlug(slug);
    const code = pin.replace(/\D+/g, "").slice(0, 6);
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch("/api/entregadores/cadastro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: store,
          nome,
          whatsapp,
          pin: code,
          pix,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; storeName?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Não foi possível cadastrar.");
      }
      setOk(
        `Cadastro enviado para ${data.storeName || "a loja"}. Aguarde o lojista aprovar o vínculo.`,
      );
      setTab("entrar");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no cadastro.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center bg-zinc-950 px-4 py-8 text-white">
      <p className="text-[13px] font-semibold uppercase tracking-wide text-zinc-400">
        Portal do Entregador
      </p>
      <h1 className="mt-2 text-[1.6rem] font-semibold leading-tight">
        Entregas da loja no celular
      </h1>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setTab("entrar")}
          className={`min-h-12 rounded-2xl px-2 text-[13px] font-semibold ${
            tab === "entrar" ? "bg-white text-zinc-950" : "bg-zinc-900 text-white"
          }`}
        >
          Já tenho cadastro (Entrar)
        </button>
        <button
          type="button"
          onClick={() => setTab("cadastro")}
          className={`min-h-12 rounded-2xl px-2 text-[13px] font-semibold ${
            tab === "cadastro" ? "bg-white text-zinc-950" : "bg-zinc-900 text-white"
          }`}
        >
          Cadastrar como Entregador
        </button>
      </div>

      {tab === "cadastro" ? (
        <label className="mt-5 block text-[13px] font-semibold text-zinc-200">
          Nome completo
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="mt-1 min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-[16px] font-semibold text-white"
          />
        </label>
      ) : null}

      <label className="mt-3 block text-[13px] font-semibold text-zinc-200">
        {tab === "entrar" ? "WhatsApp (opcional)" : "WhatsApp"}
        <input
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          inputMode="tel"
          className="mt-1 min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-[16px] font-semibold text-white"
        />
      </label>
      {tab === "entrar" ? (
        <p className="mt-2 text-[12px] font-medium leading-relaxed text-zinc-400">
          Para entrar com o PIN geral da loja, informe só o código da loja e o PIN de 4 dígitos.
        </p>
      ) : null}
      <label className="mt-3 block text-[13px] font-semibold text-zinc-200">
        PIN / senha de 4 a 6 dígitos
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D+/g, "").slice(0, 6))}
          inputMode="numeric"
          className="mt-1 min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-center text-[24px] font-semibold tracking-[0.3em] text-white"
        />
      </label>
      {tab === "cadastro" ? (
        <label className="mt-3 block text-[13px] font-semibold text-zinc-200">
          Chave Pix
          <input
            value={pix}
            onChange={(e) => setPix(e.target.value)}
            className="mt-1 min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-[16px] font-semibold text-white"
          />
        </label>
      ) : null}
      <label className="mt-3 block text-[13px] font-semibold text-zinc-200">
        Código / slug da loja
        <input
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="ex.: pizzariadojoao"
          className="mt-1 min-h-14 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 text-[16px] font-semibold text-white"
        />
      </label>
      <button
        type="button"
        disabled={busy}
        onClick={() => void (tab === "entrar" ? enter() : register())}
        className="mt-4 inline-flex min-h-14 items-center justify-center rounded-2xl bg-white text-[16px] font-semibold text-zinc-950 disabled:opacity-40"
      >
        {busy ? "Aguarde…" : tab === "entrar" ? "Entrar" : "Enviar cadastro"}
      </button>
      {ok ? <p className="mt-3 text-[14px] font-semibold text-emerald-300">{ok}</p> : null}
      {error ? <p className="mt-3 text-[14px] font-semibold text-amber-300">{error}</p> : null}
    </main>
  );
}

"use client";

import { ExternalLink, KeyRound, Loader2, Radar, Settings, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

export type HunterProspectMode = "radar" | "hunter" | "config";

type LojaGlobalCard = {
  id: string;
  nome: string;
  url: string;
  plataforma: string;
  nicho: string;
  cidade: string;
  analise_ia: string;
};

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-semibold";

export function HunterModeSwitch(props: {
  mode: HunterProspectMode;
  onChange: (mode: HunterProspectMode) => void;
}) {
  const items: { id: HunterProspectMode; label: string }[] = [
    { id: "radar", label: "Radar Global" },
    { id: "hunter", label: "Modo Hunter" },
    { id: "config", label: "Configurações de IA" },
  ];
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => props.onChange(item.id)}
          className={`${btn} w-full sm:w-auto ${
            props.mode === item.id
              ? "bg-zinc-950 text-white"
              : "border border-zinc-300 bg-white text-zinc-950"
          }`}
        >
          {item.id === "radar" ? (
            <Radar className="size-4" strokeWidth={1.5} aria-hidden />
          ) : null}
          {item.id === "hunter" ? (
            <KeyRound className="size-4" strokeWidth={1.5} aria-hidden />
          ) : null}
          {item.id === "config" ? (
            <Settings className="size-4" strokeWidth={1.5} aria-hidden />
          ) : null}
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function RadarGlobalPanel(props: {
  nicho: string;
  onGoHunter: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [lojas, setLojas] = useState<LojaGlobalCard[]>([]);
  const [esgotado, setEsgotado] = useState(false);
  const [vazio, setVazio] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [rodou, setRodou] = useState(false);

  async function scan() {
    setLoading(true);
    setAviso(null);
    setEsgotado(false);
    setVazio(false);
    try {
      const res = await fetch("/api/afiliados/radar-global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nicho: props.nicho.trim() || undefined }),
      });
      const data = (await res.json()) as {
        lojas?: LojaGlobalCard[];
        esgotado?: boolean;
        vazio?: boolean;
        warning?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setAviso(data.error || "Não foi possível consultar o Radar Global.");
        return;
      }
      setLojas(data.lojas || []);
      setEsgotado(Boolean(data.esgotado));
      setVazio(Boolean(data.vazio));
      setAviso(data.warning || null);
      setRodou(true);
    } catch {
      setAviso("Não foi possível consultar o Radar Global.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-emerald-700">
          Custo zero de API
        </p>
        <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-zinc-950">
          Radar Global
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-zinc-600">
          Lojas já analisadas e guardadas no banco compartilhado. O Scan Rápido
          entrega um lote novo, sem chamar o Gemini.
        </p>
        <button
          type="button"
          onClick={() => void scan()}
          disabled={loading}
          className={`${btn} mt-4 bg-zinc-950 text-white hover:bg-black disabled:opacity-60`}
        >
          {loading ? (
            <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
          ) : (
            <Radar className="size-4" strokeWidth={1.5} aria-hidden />
          )}
          Scan Rápido
        </button>
        {aviso ? (
          <p className="mt-3 text-[13px] text-amber-800">{aviso}</p>
        ) : null}
      </div>

      {rodou && esgotado ? (
        <div className="rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-6 text-center">
          <p className="text-[16px] font-semibold text-zinc-950">
            Você explorou todo o Radar Global
          </p>
          <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-zinc-600">
            Não há lojas novas neste banco compartilhado. Use o Modo Hunter para
            buscas exclusivas em tempo real, com a sua chave do Google.
          </p>
          <button
            type="button"
            onClick={props.onGoHunter}
            className={`${btn} mt-4 bg-zinc-950 text-white`}
          >
            Abrir Modo Hunter
          </button>
        </div>
      ) : null}

      {rodou && vazio && !esgotado ? (
        <div className="rounded-2xl border border-zinc-200 bg-[#F5F5F7] p-6 text-center">
          <p className="text-[16px] font-semibold text-zinc-950">
            O Radar Global ainda não tem lojas neste filtro
          </p>
          <p className="mx-auto mt-2 max-w-md text-[14px] leading-relaxed text-zinc-600">
            Quando o admin concluir um scan validado, elas aparecem aqui. Enquanto
            isso, o Modo Hunter faz a busca ao vivo.
          </p>
          <button
            type="button"
            onClick={props.onGoHunter}
            className={`${btn} mt-4 bg-zinc-950 text-white`}
          >
            Abrir Modo Hunter
          </button>
        </div>
      ) : null}

      {lojas.length > 0 ? (
        <ul className="space-y-3">
          {lojas.map((loja) => (
            <li
              key={loja.id}
              className="rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[15px] font-semibold text-zinc-950">{loja.nome}</p>
                {loja.plataforma ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                    {loja.plataforma}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[12px] text-zinc-500">
                {[loja.cidade, loja.nicho].filter(Boolean).join(" · ")}
              </p>
              {loja.analise_ia ? (
                <p className="mt-2 text-[13px] leading-relaxed text-zinc-700">
                  {loja.analise_ia}
                </p>
              ) : null}
              <a
                href={loja.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-11 items-center text-[13px] font-semibold text-zinc-950 underline"
              >
                Abrir loja
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function HunterKeySettings(props: { destaque?: boolean }) {
  const [mascara, setMascara] = useState<string | null>(null);
  const [ativa, setAtiva] = useState(false);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    void fetch("/api/afiliados/gemini-key")
      .then((res) => res.json())
      .then((data: { ativa?: boolean; mascara?: string | null }) => {
        if (cancel) return;
        setAtiva(Boolean(data.ativa));
        setMascara(data.mascara || null);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);

  async function salvar() {
    setLoading(true);
    setErro(null);
    setOk(null);
    try {
      const res = await fetch("/api/afiliados/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: draft }),
      });
      const data = (await res.json()) as {
        error?: string;
        ativa?: boolean;
        mascara?: string | null;
      };
      if (!res.ok) {
        setErro(data.error || "Não foi possível salvar a chave.");
        return;
      }
      setAtiva(Boolean(data.ativa));
      setMascara(data.mascara || null);
      setDraft("");
      setOk("Conexão confirmada. O Modo Hunter já pode usar a sua chave.");
    } catch {
      setErro("Não foi possível testar a conexão agora.");
    } finally {
      setLoading(false);
    }
  }

  async function remover() {
    setLoading(true);
    setErro(null);
    setOk(null);
    try {
      const res = await fetch("/api/afiliados/gemini-key", { method: "DELETE" });
      if (!res.ok) {
        setErro("Não foi possível remover a chave.");
        return;
      }
      setAtiva(false);
      setMascara(null);
      setOk("Chave removida deste perfil.");
    } catch {
      setErro("Não foi possível remover a chave.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-8">
      {props.destaque ? (
        <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] font-medium leading-relaxed text-amber-950">
          O Modo Hunter precisa da sua chave gratuita do Google. Siga os passos
          abaixo e volte para a caça ao vivo.
        </p>
      ) : null}
      <h2 className="text-[22px] font-semibold tracking-tight text-zinc-950">
        Ative o Modo Hunter Ilimitado (100% Gratuito)
      </h2>
      <ol className="mt-5 space-y-4 text-[14px] leading-relaxed text-zinc-700">
        <li>
          <span className="font-semibold text-zinc-950">Passo 1.</span> Acesse o
          Google AI Studio e faça login com sua conta Gmail.
          <div className="mt-2">
            <a
              href="https://google.com"
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} border border-zinc-300 bg-white text-zinc-950`}
            >
              <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden />
              Abrir Google AI Studio
            </a>
          </div>
        </li>
        <li>
          <span className="font-semibold text-zinc-950">Passo 2.</span> Clique no
          botão <strong>Create API key</strong> e selecione{" "}
          <strong>Create API key in new project</strong>.
        </li>
        <li>
          <span className="font-semibold text-zinc-950">Passo 3.</span> Copie o
          código gerado (que começa com <strong>AIza...</strong>).
        </li>
        <li>
          <span className="font-semibold text-zinc-950">Passo 4.</span> Cole a
          chave no campo abaixo e clique em <strong>Testar Conexão e Salvar</strong>.
        </li>
      </ol>

      {ativa && mascara ? (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[14px] text-zinc-950">{mascara}</p>
            <span className="mt-2 inline-flex rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white">
              Chave Ativa
            </span>
          </div>
          <button
            type="button"
            onClick={() => void remover()}
            disabled={loading}
            className={`${btn} border border-zinc-300 bg-white text-zinc-950`}
          >
            <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
            Remover
          </button>
        </div>
      ) : null}

      <label className="mt-6 block text-[13px] font-medium text-zinc-700">
        Chave da API
        <input
          type="password"
          autoComplete="off"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="AIza..."
          className="mt-1.5 min-h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 text-base text-zinc-950 outline-none focus:border-zinc-950"
        />
      </label>
      <button
        type="button"
        onClick={() => void salvar()}
        disabled={loading || draft.trim().length < 20}
        className={`${btn} mt-3 bg-zinc-950 text-white disabled:opacity-50`}
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
        ) : null}
        Testar Conexão e Salvar
      </button>
      {erro ? <p className="mt-3 text-[13px] text-red-700">{erro}</p> : null}
      {ok ? <p className="mt-3 text-[13px] text-emerald-800">{ok}</p> : null}
      <p className="mt-4 text-[12px] leading-relaxed text-zinc-500">
        A chave fica criptografada no servidor. Depois de salva, esta tela só
        mostra o código mascarado.
      </p>
    </div>
  );
}

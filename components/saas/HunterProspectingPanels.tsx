"use client";

import {
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Radar,
  Settings,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  PaginacaoNacional,
  type PaginacaoNacionalDados,
} from "@/components/saas/PaginacaoNacional";
import { ehConsultaBrasil, UFS_FILTRO } from "@/lib/saas/estado-loja";
import { normalizarUrlConcorrente } from "@/lib/saas/hunter-concorrencia";
import { parseNichoPreviaId } from "@/lib/saas/previas";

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

const NICHOS_SCAN = [
  "Todos",
  "Hamburgueria",
  "Pizzaria",
  "Açaí",
  "Sushi",
  "Marmitaria",
  "Salão & Beleza",
  "Barbearia",
  "Disk Bebidas",
];

export function RadarGlobalPanel(props: {
  nicho: string;
  onGoHunter: () => void;
}) {
  const [nichoFiltro, setNichoFiltro] = useState("Todos");
  const [cidadeFiltro, setCidadeFiltro] = useState("");
  const [estadoUf, setEstadoUf] = useState("");
  const [paginacao, setPaginacao] = useState<PaginacaoNacionalDados | null>(null);
  const [loading, setLoading] = useState(false);
  const [lojas, setLojas] = useState<LojaGlobalCard[]>([]);
  const [esgotado, setEsgotado] = useState(false);
  const [vazio, setVazio] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [rodou, setRodou] = useState(false);
  const [mostrar, setMostrar] = useState(50);

  async function scan(pagina = 1) {
    setLoading(true);
    setAviso(null);
    setEsgotado(false);
    setVazio(false);
    try {
      const res = await fetch("/api/afiliados/radar-global", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nicho: nichoFiltro,
          cidade: cidadeFiltro.trim() || undefined,
          estado: estadoUf || undefined,
          pagina,
        }),
      });
      const data = (await res.json()) as {
        lojas?: LojaGlobalCard[];
        esgotado?: boolean;
        vazio?: boolean;
        warning?: string | null;
        error?: string;
        nacional?: boolean;
        paginacao?: PaginacaoNacionalDados | null;
      };
      if (!res.ok) {
        setAviso(data.error || "Não foi possível consultar o Radar Global.");
        return;
      }
      const recebidas = data.lojas || [];
      setLojas(recebidas);
      setMostrar(recebidas.length > 50 ? 50 : recebidas.length);
      setPaginacao(data.paginacao || null);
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

  async function clonarLojaRadar(loja: LojaGlobalCard) {
    setAviso(null);
    try {
      const res = await fetch("/api/afiliados/previas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomeEmpresa: loja.nome,
          nichoId: parseNichoPreviaId(loja.nicho),
          cidade: loja.cidade,
        }),
      });
      const data = (await res.json()) as { error?: string; previa?: { link_previa?: string } };
      if (!res.ok) throw new Error(data.error || "Falha ao clonar.");
      setAviso(
        data.previa?.link_previa
          ? `Clonar / Fila Turbo · prévia pronta em ${data.previa.link_previa}`
          : "Clonar / Fila Turbo · prévia criada.",
      );
    } catch (err) {
      setAviso(err instanceof Error ? err.message : "Falha ao clonar a loja.");
    }
  }

  const lojasVisiveis = paginacao
    ? lojas
    : lojas.length > 50
      ? lojas.slice(0, Math.max(50, mostrar))
      : lojas;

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
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-[13px] text-zinc-500">
            Nicho
            <select
              value={nichoFiltro}
              onChange={(e) => setNichoFiltro(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-950"
            >
              {NICHOS_SCAN.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
              {props.nicho &&
              !NICHOS_SCAN.some(
                (item) => item.toLowerCase() === props.nicho.trim().toLowerCase(),
              ) ? (
                <option value={props.nicho}>{props.nicho}</option>
              ) : null}
            </select>
          </label>
          <label className="block text-[13px] text-zinc-500">
            Cidade
            <input
              value={cidadeFiltro}
              onChange={(e) => setCidadeFiltro(e.target.value)}
              placeholder="Brasil (todas) ou uma cidade"
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-950"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setCidadeFiltro("Brasil");
              setEstadoUf("");
            }}
            className={`${btn} ${
              ehConsultaBrasil(cidadeFiltro, "BR")
                ? "bg-emerald-700 text-white"
                : "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200"
            }`}
          >
            🇧🇷 Brasil (Todas)
          </button>
        </div>
        {ehConsultaBrasil(cidadeFiltro, "BR") ? (
          <label className="mt-3 block max-w-xs text-[13px] text-zinc-500">
            Estado (UF)
            <select
              value={estadoUf}
              onChange={(e) => setEstadoUf(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[14px] text-zinc-950"
            >
              <option value="">Todos</option>
              {UFS_FILTRO.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
          </label>
        ) : null}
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
        <div className="space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {paginacao && paginacao.total > 0 ? (
              <PaginacaoNacional
                dados={paginacao}
                lugar={estadoUf ? `Brasil (${estadoUf})` : "Brasil"}
                loading={loading}
                onPagina={(pagina) => void scan(pagina)}
              />
            ) : (
            <p className="text-[14px] font-semibold text-zinc-950">
              Exibindo {lojasVisiveis.length} de {lojas.length} lojas encontradas
            </p>
            )}
            {!paginacao && lojas.length > 50 && lojasVisiveis.length < lojas.length ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMostrar((atual) => Math.min(lojas.length, Math.max(50, atual) + 30))}
                  className={`${btn} bg-white text-zinc-950 ring-1 ring-zinc-200`}
                >
                  Carregar mais 30 lojas
                </button>
                <button
                  type="button"
                  onClick={() => setMostrar(lojas.length)}
                  className={`${btn} bg-white text-zinc-950 ring-1 ring-zinc-200`}
                >
                  Mostrar todas
                </button>
              </div>
            ) : null}
          </div>
        <ul className="space-y-3">
          {lojasVisiveis.map((loja) => (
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
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <a
                  href={normalizarUrlConcorrente(loja.url, loja.nome, loja.cidade, loja.plataforma)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btn} bg-zinc-950 text-white`}
                >
                  Ver Loja no App
                </a>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(`${loja.nome} ${loja.cidade} whatsapp`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btn} bg-white text-zinc-950 ring-1 ring-zinc-200`}
                >
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const texto = loja.analise_ia || `${loja.nome} em ${loja.cidade}`;
                    void navigator.clipboard.writeText(texto);
                    setAviso("Abordagem copiada.");
                  }}
                  className={`${btn} bg-white text-zinc-950 ring-1 ring-zinc-200`}
                >
                  Copiar Abordagem
                </button>
                <button
                  type="button"
                  onClick={() => void clonarLojaRadar(loja)}
                  className={`${btn} bg-white text-zinc-950 ring-1 ring-zinc-200`}
                >
                  Clonar / Fila Turbo
                </button>
              </div>
            </li>
          ))}
        </ul>
        </div>
      ) : null}
    </div>
  );
}

function sanitizeGeminiKey(value: string): string {
  return value.replace(/\s+/g, "");
}

function GoogleBadge(props: { children: string }) {
  return (
    <span className="mx-0.5 inline-flex items-center rounded-md bg-zinc-950 px-1.5 py-0.5 align-middle text-[12px] font-semibold text-white">
      {props.children}
    </span>
  );
}

export function HunterKeySettings(props: { destaque?: boolean }) {
  const [mascara, setMascara] = useState<string | null>(null);
  const [ativa, setAtiva] = useState(false);
  const [draft, setDraft] = useState("");
  const [revelar, setRevelar] = useState(false);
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

  function aplicarChave(value: string) {
    setDraft(sanitizeGeminiKey(value));
    setErro(null);
  }

  async function colar() {
    try {
      const text = await navigator.clipboard.readText();
      aplicarChave(text);
    } catch {
      /* o navegador bloqueou a leitura da área de transferência */
    }
  }

  async function salvar() {
    const apiKey = sanitizeGeminiKey(draft);
    setDraft(apiKey);
    setOk(null);
    if (!apiKey) {
      setErro("Por favor, cole sua chave da API antes de salvar.");
      return;
    }
    if (apiKey.length < 20) {
      setErro(
        "Formato inválido. Verifique se você copiou o código completo da chave no Google AI Studio.",
      );
      return;
    }
    setLoading(true);
    setErro(null);
    try {
      const res = await fetch("/api/afiliados/gemini-key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        ativa?: boolean;
        mascara?: string | null;
      };
      if (!res.ok) {
        setErro(
          data.error ||
            "Falha de conexão com os servidores do Google. Verifique sua internet e tente novamente.",
        );
        return;
      }
      setAtiva(Boolean(data.ativa));
      setMascara(data.mascara || null);
      setDraft("");
      setRevelar(false);
      setOk(
        data.message ||
          "Conexão confirmada! Seu Modo Hunter Ilimitado está ativado.",
      );
    } catch {
      setErro(
        "Falha de conexão com os servidores do Google. Verifique sua internet e tente novamente.",
      );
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
      setOk("Chave removida. Cole uma nova para trocar.");
    } catch {
      setErro("Não foi possível remover a chave.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-8">
      {ativa ? (
        <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white">
              Modo Hunter Ativo
            </span>
            {mascara ? (
              <p className="mt-2 font-mono text-[14px] tracking-wide text-zinc-950">
                {mascara}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void remover()}
            disabled={loading}
            className={`${btn} w-full border border-zinc-300 bg-white text-zinc-950 sm:w-auto`}
          >
            <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
            Remover / Trocar chave
          </button>
        </div>
      ) : null}

      {props.destaque && !ativa ? (
        <p className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-[13px] font-medium leading-relaxed text-amber-950">
          O Modo Hunter precisa da sua chave gratuita do Google. Siga os passos
          abaixo e volte para a caça ao vivo.
        </p>
      ) : null}

      <h2 className="text-[22px] font-semibold tracking-tight text-zinc-950">
        Ative o Modo Hunter Ilimitado (100% Gratuito)
      </h2>
      <p className="mt-2 text-[14px] font-medium text-emerald-800">
        Não precisa cadastrar cartão de crédito. Leva menos de 1 minuto.
      </p>

      <ol className="mt-5 space-y-4 text-[14px] leading-relaxed text-zinc-700">
        <li>
          <span className="font-semibold text-zinc-950">Passo 1 — Acesse a página oficial:</span>{" "}
          Clique no botão <GoogleBadge>Abrir Google AI Studio</GoogleBadge> abaixo
          e faça login com sua conta <strong>Gmail</strong> normal.
          <div className="mt-2">
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} w-full border border-zinc-300 bg-white text-zinc-950 sm:w-auto`}
            >
              Abrir Google AI Studio
              <ExternalLink className="size-3.5" strokeWidth={1.5} aria-hidden />
            </a>
          </div>
        </li>
        <li>
          <span className="font-semibold text-zinc-950">
            Passo 2 — Aceite os termos (apenas no 1º acesso):
          </span>{" "}
          Se aparecer uma tela de boas-vindas (<em>Terms of Service</em>), marque a
          caixa de aceite e clique em <GoogleBadge>Continue</GoogleBadge> (ou{" "}
          <GoogleBadge>I accept</GoogleBadge>).
        </li>
        <li>
          <span className="font-semibold text-zinc-950">Passo 3 — Crie sua chave:</span>{" "}
          Na tela seguinte, clique no botão azul <GoogleBadge>Create API key</GoogleBadge>.
          Se abrir uma janela pedindo um projeto, clique em{" "}
          <GoogleBadge>Create API key in new project</GoogleBadge> (ou selecione um
          existente).
        </li>
        <li>
          <span className="font-semibold text-zinc-950">Passo 4 — Copie o código:</span>{" "}
          Aguarde gerar o código da sua chave (geralmente começa com AIza...) e clique
          no botão <GoogleBadge>Copy</GoogleBadge> ao lado dele.
        </li>
        <li>
          <span className="font-semibold text-zinc-950">Passo 5 — Ative aqui:</span>{" "}
          Volte para esta aba, cole o código no campo <strong>Chave da API</strong> abaixo
          e clique em <GoogleBadge>Testar Conexão e Salvar</GoogleBadge>.
        </li>
      </ol>

      <label className="mt-6 block text-[13px] font-medium text-zinc-700" htmlFor="gemini-api-key">
        Chave da API
      </label>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <input
            id="gemini-api-key"
            type={revelar ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            value={draft}
            onChange={(event) => aplicarChave(event.target.value)}
            onPaste={(event) => {
              event.preventDefault();
              aplicarChave(event.clipboardData.getData("text"));
            }}
            placeholder="Cole aqui sua chave da API do Google AI Studio"
            className="min-h-11 w-full rounded-2xl border border-zinc-300 bg-white px-3 pr-12 text-base text-zinc-950 outline-none focus:border-zinc-950"
          />
          <button
            type="button"
            onClick={() => setRevelar((atual) => !atual)}
            className="absolute inset-y-1 right-1 inline-flex size-11 items-center justify-center rounded-xl text-zinc-600"
            aria-label={revelar ? "Ocultar chave" : "Mostrar chave"}
          >
            {revelar ? (
              <EyeOff className="size-4" strokeWidth={1.5} aria-hidden />
            ) : (
              <Eye className="size-4" strokeWidth={1.5} aria-hidden />
            )}
          </button>
        </div>
        <button
          type="button"
          onClick={() => void colar()}
          className={`${btn} w-full border border-zinc-300 bg-white text-zinc-950 sm:w-auto`}
        >
          <ClipboardPaste className="size-4" strokeWidth={1.5} aria-hidden />
          Colar
        </button>
      </div>

      <button
        type="button"
        onClick={() => void salvar()}
        disabled={loading}
        className={`${btn} mt-3 w-full bg-zinc-950 text-white disabled:opacity-60 sm:w-auto`}
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
        ) : null}
        {loading ? "Testando conexão com o Google..." : "Testar Conexão e Salvar"}
      </button>
      {erro ? (
        <p role="alert" className="mt-3 text-[13px] leading-relaxed text-red-700">
          {erro}
        </p>
      ) : null}
      {ok ? (
        <p
          role="status"
          className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-[13px] font-medium leading-relaxed text-emerald-900"
        >
          {ok}
        </p>
      ) : null}
      <p className="mt-4 text-[12px] leading-relaxed text-zinc-500">
        A chave fica criptografada no servidor. Depois de salva, esta tela mostra
        só os 4 últimos caracteres.
      </p>
    </div>
  );
}

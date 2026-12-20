"use client";

import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { UFS_FILTRO } from "@/lib/saas/estado-loja";

const HUNTER_DB_TETO = 100_000;

export type HunterLeadSalvo = {
  id: string;
  url: string;
  nome: string;
  cidade: string;
  uf: string;
  nicho: string;
  concorrente: string;
  whatsapp: string;
  chance_migracao: number;
  economia_estimada: number;
  abordada: boolean;
  created_at: string;
};

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-semibold";
const input =
  "h-11 w-full rounded-xl border border-zinc-200 bg-white px-3 text-[13px] text-zinc-900 outline-none focus:border-zinc-400";

const CONCORRENTES = [
  "Todos",
  "Anota AI",
  "Goomer",
  "Cardápio Web",
  "MenuDino",
  "OlaClick",
  "iFood",
] as const;

export function HunterDatabasePanel(props: {
  onTotal: (total: number) => void;
  onPreview: (lead: HunterLeadSalvo) => void;
  onCopy: (lead: HunterLeadSalvo) => void;
  previewBusyUrl?: string | null;
  copiedUrl?: string | null;
}) {
  const [q, setQ] = useState("");
  const [cidade, setCidade] = useState("");
  const [uf, setUf] = useState("");
  const [concorrente, setConcorrente] = useState("Todos");
  const [abordada, setAbordada] = useState<"todas" | "nao" | "sim">("todas");
  const [somenteWhatsapp, setSomenteWhatsapp] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [leads, setLeads] = useState<HunterLeadSalvo[]>([]);
  const [totalSalvas, setTotalSalvas] = useState(0);
  const [totalFiltrado, setTotalFiltrado] = useState(0);
  const [totalComWhatsapp, setTotalComWhatsapp] = useState(0);
  const [loading, setLoading] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [marcando, setMarcando] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setLoading(true);
    setAviso(null);
    try {
      const params = new URLSearchParams({
        q,
        cidade,
        uf,
        concorrente: concorrente === "Todos" ? "" : concorrente,
        abordada,
        whatsapp: somenteWhatsapp ? "1" : "",
        limit: "50",
        offset: String(pagina * 50),
      });
      const res = await fetch(`/api/hunter/banco?${params.toString()}`);
      const data = (await res.json()) as {
        error?: string;
        warning?: string | null;
        totalSalvas?: number;
        totalFiltrado?: number;
        totalComWhatsapp?: number;
        leads?: HunterLeadSalvo[];
      };
      if (!res.ok) {
        setAviso(data.error || "Não foi possível ler o Banco de Dados do Modo Hunter.");
        return;
      }
      const total = Number(data.totalSalvas || 0);
      setTotalSalvas(total);
      setTotalFiltrado(Number(data.totalFiltrado || 0));
      setTotalComWhatsapp(Number(data.totalComWhatsapp || 0));
      setLeads(data.leads || []);
      props.onTotal(total);
      if (data.warning) setAviso(data.warning);
    } catch {
      setAviso("Não foi possível ler o Banco de Dados do Modo Hunter.");
    } finally {
      setLoading(false);
    }
  }, [abordada, cidade, concorrente, pagina, props.onTotal, q, somenteWhatsapp, uf]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void carregar();
    }, 220);
    return () => window.clearTimeout(timer);
  }, [carregar]);

  async function marcar(lead: HunterLeadSalvo) {
    setMarcando(lead.url);
    try {
      const res = await fetch("/api/hunter/banco", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: lead.url, abordada: !lead.abordada }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setAviso(data.error || "Não foi possível marcar a loja.");
        return;
      }
      setLeads((atual) =>
        atual.map((item) =>
          item.url === lead.url ? { ...item, abordada: !lead.abordada } : item,
        ),
      );
    } finally {
      setMarcando(null);
    }
  }

  const progresso = Math.min(100, (totalSalvas / HUNTER_DB_TETO) * 100);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
        <p className="text-[15px] font-semibold text-zinc-900">
          {totalSalvas.toLocaleString("pt-BR")} / 100.000 lojas concorrentes salvas
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${progresso}%` }}
          />
        </div>
        <p className="mt-2 text-[12px] text-zinc-500">
          Consulta gratuita no banco. Estes filtros não gastam créditos da busca ao vivo.
        </p>
        <p className="mt-2 text-[13px] font-medium text-emerald-800">
          {totalComWhatsapp.toLocaleString("pt-BR")} lojas com WhatsApp prontas para disparo
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <label className="block text-[12px] text-zinc-500">
          Nome/URL
          <input
            value={q}
            onChange={(e) => {
              setPagina(0);
              setQ(e.target.value);
            }}
            placeholder="Pizzaria, menudino.com…"
            className={`mt-1 ${input}`}
          />
        </label>
        <label className="block text-[12px] text-zinc-500">
          Cidade
          <input
            value={cidade}
            onChange={(e) => {
              setPagina(0);
              setCidade(e.target.value);
            }}
            placeholder="Bauru"
            className={`mt-1 ${input}`}
          />
        </label>
        <label className="block text-[12px] text-zinc-500">
          UF
          <select
            value={uf}
            onChange={(e) => {
              setPagina(0);
              setUf(e.target.value);
            }}
            className={`mt-1 ${input}`}
          >
            <option value="">Todas</option>
            {UFS_FILTRO.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-[12px] text-zinc-500">
          Concorrente
          <select
            value={concorrente}
            onChange={(e) => {
              setPagina(0);
              setConcorrente(e.target.value);
            }}
            className={`mt-1 ${input}`}
          >
            {CONCORRENTES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-[12px] text-zinc-500">
          Status
          <select
            value={abordada}
            onChange={(e) => {
              setPagina(0);
              setAbordada(e.target.value as "todas" | "nao" | "sim");
            }}
            className={`mt-1 ${input}`}
          >
            <option value="todas">Todas</option>
            <option value="nao">Não Abordadas</option>
            <option value="sim">Já Abordadas</option>
          </select>
        </label>
      </div>

      <label className="flex min-h-11 items-center gap-2 text-[13px] font-medium text-zinc-800">
        <input
          type="checkbox"
          checked={somenteWhatsapp}
          onChange={(e) => {
            setPagina(0);
            setSomenteWhatsapp(e.target.checked);
          }}
          className="size-4 rounded border-zinc-300"
        />
        Somente Lojas com WhatsApp/Telefone
      </label>

      {aviso ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-[13px] text-amber-900">{aviso}</p>
      ) : null}

      {loading ? (
        <div className="flex min-h-[160px] items-center justify-center gap-2 text-[13px] text-zinc-500">
          <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
          Lendo o Banco de Dados do Modo Hunter…
        </div>
      ) : leads.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-[13px] text-zinc-500">
          {totalSalvas === 0
            ? "Nenhuma loja salva ainda. Rode uma busca ao vivo para acumular o acervo."
            : `Nenhuma loja neste filtro. ${totalFiltrado.toLocaleString("pt-BR")} resultados.`}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {leads.map((lead) => (
            <li key={lead.id || lead.url} className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14px] font-semibold text-zinc-900">{lead.nome}</p>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                  Concorrente: {lead.concorrente}
                </span>
                {lead.whatsapp.replace(/\D/g, "").length >= 10 ? (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    WhatsApp Pronto
                  </span>
                ) : null}
                {lead.abordada ? (
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600">
                    Já abordada
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                    Não abordada
                  </span>
                )}
              </div>
              <p className="mt-1 text-[12px] text-zinc-500">
                {lead.cidade}
                {lead.uf ? ` · ${lead.uf}` : ""}
                {lead.whatsapp ? ` · ${lead.whatsapp}` : ""}
              </p>
              <p className="mt-1 truncate text-[12px] font-medium text-zinc-600">{lead.url}</p>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {/^https?:\/\//i.test(lead.url) && !/mynewstore\.local/i.test(lead.url) ? (
                  <a
                    href={lead.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btn} border border-zinc-300 bg-white text-zinc-950`}
                  >
                    Abrir Loja Original
                  </a>
                ) : (
                  <span className={`${btn} border border-zinc-200 bg-zinc-50 text-zinc-500`}>
                    Sem site próprio
                  </span>
                )}
                <button
                  type="button"
                  disabled={Boolean(props.previewBusyUrl)}
                  onClick={() => props.onPreview(lead)}
                  className={`${btn} bg-blue-600 text-white disabled:opacity-50`}
                >
                  {props.previewBusyUrl === lead.url ? "Gerando prévia…" : "Gerar Prévia 4K"}
                </button>
                <button
                  type="button"
                  onClick={() => props.onCopy(lead)}
                  className={`${btn} border border-zinc-300 bg-white text-zinc-950`}
                >
                  {props.copiedUrl === lead.url ? "Mensagem copiada" : "Copiar Mensagem"}
                </button>
                <button
                  type="button"
                  disabled={marcando === lead.url}
                  onClick={() => void marcar(lead)}
                  className={`${btn} bg-zinc-950 text-white disabled:opacity-50`}
                >
                  {lead.abordada ? "Marcar como Não Abordada" : "Marcar como Abordada"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {totalFiltrado > 50 ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-zinc-500">
            Página {pagina + 1} · {totalFiltrado.toLocaleString("pt-BR")} lojas neste filtro
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pagina === 0 || loading}
              onClick={() => setPagina((atual) => Math.max(0, atual - 1))}
              className={`${btn} border border-zinc-300 bg-white text-zinc-950 disabled:opacity-50`}
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={(pagina + 1) * 50 >= totalFiltrado || loading}
              onClick={() => setPagina((atual) => atual + 1)}
              className={`${btn} border border-zinc-300 bg-white text-zinc-950 disabled:opacity-50`}
            >
              Próxima
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

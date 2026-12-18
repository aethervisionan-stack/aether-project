"use client";

import { useEffect, useRef, useState } from "react";
import { AffiliateStudioCanvas } from "@/components/AffiliateStudioCanvas";

type Quota = {
  gratisTotal: number;
  gratisUsados: number;
  gratisRestantes: number;
  creditosPagos: number;
  podeGerar: boolean;
};

type TipoSaida = "arte" | "stories" | "video";
type Qualidade = "4k" | "fhd";
type Formato = "9:16" | "1:1";
type FormatoUi = Formato | "roteiro";

type StudioArt = {
  headline: string;
  subtitulo: string;
  oferta: string;
  nicho: string;
  formato: Formato;
  foto4kUrl: string;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  image?: string;
  storyboard?: string;
  tipo?: TipoSaida;
  studio?: StudioArt;
};

const CHIPS: Array<{
  label: string;
  tipo: TipoSaida;
  formato: Formato;
  text: string;
}> = [
  {
    label: "🍔 Arte 4K Hamburgueria · Implantação R$ 0 Grátis",
    tipo: "arte",
    formato: "1:1",
    text: "Crie uma arte 4K para hamburgueria com implantação grátis hoje, 30 dias para testar e 0% de comissão.",
  },
  {
    label: "🍕 Template Pizzaria · 30 Dias Grátis + 0% Taxa",
    tipo: "stories",
    formato: "9:16",
    text: "Crie um template 4K de pizzaria. Implantação grátis hoje, 30 dias para testar e 0% de taxa por pedido.",
  },
  {
    label: "🎥 Roteiro TikTok · Ganhe R$ 20/mês Eternos (Afiliados)",
    tipo: "video",
    formato: "9:16",
    text: "Escreva um roteiro de TikTok de 30 segundos para recrutar afiliados. Cada loja ativa rende R$ 20 por mês. O lojista começa com implantação R$ 0 e 30 dias para testar.",
  },
  {
    label: "⚡ Pix na Conta na Hora · Stories 9:16",
    tipo: "stories",
    formato: "9:16",
    text: "Crie um Stories 9:16 mostrando o Pix caindo na conta na hora, implantação R$ 0 hoje e 0% de comissão.",
  },
];

const FORMATOS: Array<{ id: FormatoUi; label: string }> = [
  { id: "9:16", label: "📱 Stories / TikTok (9:16)" },
  { id: "1:1", label: "🖼️ Feed Instagram (1:1)" },
  { id: "roteiro", label: "🎬 Roteiro Viral TikTok (30s)" },
];

export function AffiliateCreativeChatStudio({
  referralLink = "",
}: {
  referralLink?: string;
}) {
  const [quota, setQuota] = useState<Quota | null>(null);
  const [tipo, setTipo] = useState<TipoSaida>("arte");
  const [formato, setFormato] = useState<Formato>("1:1");
  const [qualidade, setQualidade] = useState<Qualidade>("4k");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [buying, setBuying] = useState<5 | 10 | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  async function loadQuota() {
    const res = await fetch("/api/ia/gerar-criativo");
    if (!res.ok) return;
    setQuota((await res.json()) as Quota);
  }

  useEffect(() => {
    void loadQuota();
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    if (params.get("creditos_ok") !== "1" || !sessionId) return;
    void fetch("/api/stripe/creditos-criativos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: sessionId }),
    })
      .then(async (res) => {
        const data = (await res.json()) as Quota & { error?: string; credited?: boolean };
        if (!res.ok) {
          setError(data.error || "Não foi possível confirmar a recarga.");
          return;
        }
        setQuota(data);
        setNotice(
          data.credited
            ? "Créditos de arte adicionados na sua conta."
            : "Essa recarga já estava na sua conta.",
        );
      })
      .catch(() => setError("Não foi possível confirmar a recarga."));
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  async function send(text: string) {
    const mensagem = text.trim();
    if (!mensagem || busy) return;
    if (quota && !quota.podeGerar) {
      setError("Suas 3 artes grátis acabaram. Recarregue créditos a R$ 2,00 por imagem.");
      return;
    }
    setBusy(true);
    setError(null);
    setDraft("");
    const userId = `u-${Date.now()}`;
    setMessages((prev) => [...prev, { id: userId, role: "user", text: mensagem, tipo }]);
    try {
      const res = await fetch("/api/ia/gerar-criativo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mensagemUsuario: mensagem,
          tipoSaida: tipo,
          qualidade,
          formato,
          link: referralLink,
        }),
      });
      const data = (await res.json()) as Quota & {
        error?: string;
        kind?: string;
        image?: string;
        storyboard?: string;
        legenda?: string;
        fallbackStudio?: boolean;
        headline?: string;
        subtitulo?: string;
        oferta?: string;
        nicho?: string;
        formato?: Formato;
        foto4kUrl?: string;
      };
      if (data.gratisRestantes != null) setQuota(data);
      if (res.status === 402) {
        setError(data.error || "Suas 3 artes grátis acabaram. Recarregue créditos a R$ 2,00 por imagem.");
        return;
      }
      const studio =
        data.fallbackStudio && data.headline && data.foto4kUrl
          ? {
              headline: data.headline,
              subtitulo: data.subtitulo || "Cardápio próprio com Pix direto. Taxa M Y N: R$ 0,00.",
              oferta: data.oferta || "0% de comissão",
              nicho: data.nicho || "",
              formato: data.formato === "9:16" ? "9:16" : formato,
              foto4kUrl: data.foto4kUrl,
            }
          : undefined;
      if (!data.image && !studio && !(data.storyboard || data.legenda)) {
        setError(data.error || "Envie o pedido mais uma vez.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          tipo,
          text: mensagem,
          image: data.image || "",
          storyboard: data.storyboard || data.legenda || "",
          studio,
        },
      ]);
    } catch {
      setError("Envie o pedido mais uma vez.");
    } finally {
      setBusy(false);
    }
  }

  async function comprar(pacote: 5 | 10) {
    setBuying(pacote);
    setError(null);
    try {
      const res = await fetch("/api/stripe/creditos-criativos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pacote }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error || "Não foi possível abrir a recarga.");
        setBuying(null);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Não foi possível abrir a recarga.");
      setBuying(null);
    }
  }

  function linkParceiro() {
    return referralLink.trim() || "https://mynewstore.com.br";
  }

  function legendaComMeuLink(extra?: string) {
    const link = linkParceiro();
    const oferta =
      "Implantação R$ 0 (Grátis) hoje, 30 dias para testar e depois R$ 70/mês. 0% de comissão por pedido. O Pix cai na conta do lojista.";
    const base = (extra || "").replace(/R\$\s*150[^\n.]*/gi, "implantação R$ 0 (Grátis) hoje").trim();
    const corpo = base.includes("R$ 0") ? base : [base, oferta].filter(Boolean).join("\n\n");
    return corpo.includes(link) ? corpo : `${corpo}\n\n${link}`;
  }

  function baixar(image: string, id: string) {
    const a = document.createElement("a");
    a.href = image;
    a.download = `myn-criativo-${id}.png`;
    a.click();
  }

  async function copiar(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="overflow-hidden rounded-[28px] border border-zinc-200 bg-white">
      <div className="border-b border-zinc-200 bg-zinc-950 px-4 py-4 text-white sm:px-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-300">
          Estúdio oficial
        </p>
        <h3 className="mt-1 text-2xl font-semibold tracking-tight">Gerar arte 4K com IA</h3>
        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <label className="min-w-0 flex-1 text-xs text-zinc-400">
              Tipo de saída
              <select
                value={tipo}
                onChange={(e) => {
                  const next = e.target.value as TipoSaida;
                  setTipo(next);
                  if (next === "video") setFormato("9:16");
                  if (next === "stories") setFormato("9:16");
                }}
                className="mt-1 h-11 w-full rounded-xl border border-white/10 bg-white px-3 text-sm font-medium text-zinc-950"
              >
                <option value="arte">🖼️ Arte / Template 4K</option>
                <option value="stories">📱 Stories / Reels 9:16</option>
                <option value="video">🎬 Roteiro Viral TikTok (30s)</option>
              </select>
            </label>
            <div className="min-w-0 flex-1 text-xs text-zinc-400">
              Formato
              <div className="mt-1 flex flex-wrap gap-2">
                {FORMATOS.map((item) => {
                  const active =
                    item.id === "roteiro" ? tipo === "video" : tipo !== "video" && formato === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === "roteiro") {
                          setTipo("video");
                          setFormato("9:16");
                          return;
                        }
                        setFormato(item.id);
                        if (tipo === "video") setTipo(item.id === "9:16" ? "stories" : "arte");
                      }}
                      className={`max-w-full whitespace-normal rounded-full px-3 py-2 text-left text-xs font-semibold leading-snug ${
                        active
                          ? "bg-white text-zinc-950"
                          : "border border-white/20 text-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
            <label className="text-xs text-zinc-400">
              Qualidade
              <select
                value={qualidade}
                onChange={(e) => setQualidade(e.target.value as Qualidade)}
                className="mt-1 h-11 w-full rounded-xl border border-white/10 bg-white px-3 text-sm font-medium text-zinc-950"
              >
                <option value="4k">4K Ultra HD</option>
                <option value="fhd">Full HD</option>
              </select>
            </label>
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <p className="text-sm font-medium text-zinc-200">
              {quota
                ? `${quota.gratisRestantes} grátis restantes · ${quota.creditosPagos} créditos pagos`
                : "Carregando sua cota"}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={buying != null}
                onClick={() => void comprar(5)}
                className="rounded-full border border-white/20 px-3 py-2 text-xs font-semibold"
              >
                {buying === 5 ? "Abrindo Stripe…" : "5 artes · R$ 10"}
              </button>
              <button
                type="button"
                disabled={buying != null}
                onClick={() => void comprar(10)}
                className="rounded-full border border-white/20 px-3 py-2 text-xs font-semibold"
              >
                {buying === 10 ? "Abrindo Stripe…" : "10 artes · R$ 20"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div ref={scroller} className="max-h-[34rem] space-y-4 overflow-y-auto bg-zinc-50 px-4 py-5 sm:px-6">
        {messages.length === 0 ? (
          <p className="text-sm leading-6 text-zinc-500">
            Escreva a arte como você falaria. A M Y N cuida da luz, do celular e do texto em português.
          </p>
        ) : null}
        {messages.map((message) =>
          message.role === "user" ? (
            <div key={message.id} className="flex justify-end">
              <p className="max-w-[36rem] rounded-2xl bg-zinc-950 px-4 py-3 text-sm leading-6 text-white">
                {message.text}
              </p>
            </div>
          ) : (
            <div key={message.id} className="max-w-[40rem] space-y-3">
              {message.studio ? (
                <AffiliateStudioCanvas
                  id={message.id}
                  {...message.studio}
                  link={linkParceiro()}
                  legenda={legendaComMeuLink(
                    [message.studio.headline, message.studio.subtitulo, message.studio.oferta, message.storyboard]
                      .filter(Boolean)
                      .join("\n"),
                  )}
                />
              ) : null}
              {message.image && !message.studio ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={message.image} alt="" className="w-full max-w-sm rounded-2xl bg-zinc-950" />
              ) : null}
              {message.storyboard ? (
                <pre className="whitespace-pre-wrap rounded-2xl border border-zinc-200 bg-white p-4 font-sans text-sm leading-6 text-zinc-800">
                  {message.storyboard}
                </pre>
              ) : null}
              {message.image && !message.studio ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => baixar(message.image || "", message.id)}
                    className="rounded-full bg-zinc-950 px-4 py-2 text-xs font-semibold text-white"
                  >
                    ⬇️ Baixar Arte 4K (PNG)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void copiar(
                        message.id,
                        legendaComMeuLink(message.storyboard || message.text),
                      )
                    }
                    className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900"
                  >
                    {copied === message.id
                      ? "Legenda copiada"
                      : "📋 Copiar Legenda com Meu Link"}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(legendaComMeuLink(message.storyboard || message.text))}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-center text-xs font-semibold text-zinc-900"
                  >
                    📲 Compartilhar no WhatsApp
                  </a>
                </div>
              ) : message.storyboard && !message.studio ? (
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      void copiar(message.id, legendaComMeuLink(message.storyboard))
                    }
                    className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900"
                  >
                    {copied === message.id
                      ? "Legenda copiada"
                      : "📋 Copiar Legenda com Meu Link"}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(legendaComMeuLink(message.storyboard))}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-center text-xs font-semibold text-zinc-900"
                  >
                    📲 Compartilhar no WhatsApp
                  </a>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(message.text);
                    field.current?.focus();
                  }}
                  className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900"
                >
                  🔄 Ajustar / Refazer
                </button>
              </div>
            </div>
          ),
        )}
        {busy ? <p className="text-sm text-zinc-500">Montando a peça…</p> : null}
      </div>

      <div className="border-t border-zinc-200 bg-white px-4 py-4 sm:px-6">
        <div className="mb-3 flex flex-wrap gap-2">
          {CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setTipo(chip.tipo);
                setFormato(chip.formato);
                setDraft(chip.text);
                field.current?.focus();
              }}
              className="max-w-full whitespace-normal rounded-full border border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-xs font-semibold leading-snug text-zinc-800"
            >
              {chip.label}
            </button>
          ))}
        </div>
        {error ? <p className="mb-2 text-sm text-red-600">{error}</p> : null}
        {notice ? <p className="mb-2 text-sm text-emerald-700">{notice}</p> : null}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void send(draft);
          }}
        >
          <textarea
            ref={field}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(draft);
              }
            }}
            rows={2}
            placeholder="Ex.: Crie uma arte 4K para hamburgueria com implantação grátis hoje, 30 dias para testar e 0% de comissão."
            className="min-h-12 min-w-0 flex-1 resize-none rounded-2xl border border-zinc-200 px-4 py-3 text-sm text-zinc-950 outline-none focus:border-zinc-400"
          />
          <button
            type="submit"
            disabled={busy || !draft.trim()}
            className="h-12 rounded-full bg-emerald-500 px-5 text-sm font-semibold text-zinc-950 disabled:opacity-50"
          >
            Enviar
          </button>
        </form>
        <p className="mt-2 text-xs text-zinc-500">3 gerações grátis. Depois, R$ 2,00 por peça.</p>
      </div>
    </div>
  );
}

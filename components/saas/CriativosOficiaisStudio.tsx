"use client";

import { useEffect, useState } from "react";

type Quota = {
  gratisTotal: number;
  gratisUsados: number;
  gratisRestantes: number;
  creditosPagos: number;
  podeGerar: boolean;
};

const OFICIAIS: Array<{
  file: string;
  title: string;
  ratio: "9/16" | "16/9";
  copy: string;
}> = [
  {
    file: "hamburgueria-9x16.png",
    title: "Hamburgueria",
    ratio: "9/16",
    copy: `HAMBURGUERIA: PARE DE PERDER 27% POR PEDIDO

Tenha seu cardápio próprio e venda sem taxas abusivas. 0% de comissão · Pix direto na conta. Vitrine 4K pronta em 2 min.

0–3s Gancho: “Vinte e sete por cento de cada pedido está indo embora.”
3–15s Demonstração: mostra o smash burger no celular e o Pix caindo com taxa zero.
15–25s Chamada: “Sua loja fica pronta em dois minutos. Link na bio.”

#hamburgueria #delivery #pix #semcomissao #MYN`,
  },
  {
    file: "pizzaria-9x16.png",
    title: "Pizzaria",
    ratio: "9/16",
    copy: `PIZZARIA: PARE DE PERDER 27% POR PEDIDO

Cardápio próprio, pizza 4K e o Pix na sua conta. Taxa M Y N: R$ 0,00.

0–3s Gancho: “Essa pizza não precisa pagar comissão de app.”
3–15s Demonstração: a calabresa no celular e o aviso de Pix recebido.
15–25s Chamada: “Crie sua loja agora. Link na bio.”

#pizzaria #delivery #pix #MYN`,
  },
  {
    file: "marmitaria-9x16.png",
    title: "Marmitaria",
    ratio: "9/16",
    copy: `MARMITARIA: PARE DE PERDER 27% POR PEDIDO

Marmita executiva no seu cardápio, pedido no WhatsApp e 0% de comissão.

0–3s Gancho: “Marmita boa não precisa dividir o lucro com aplicativo.”
3–15s Demonstração: o prato no celular e o Pix de R$ 53,80 sem taxa.
15–25s Chamada: “Sua vitrine fica pronta em dois minutos. Link na bio.”

#marmitaria #delivery #pix #MYN`,
  },
  {
    file: "banner-geral.png",
    title: "Banner geral",
    ratio: "16/9",
    copy: `Seu site e delivery próprio com IA. 0% de comissão por pedido. Pix direto na conta, cardápio 4K e sem taxas abusivas.

0–3s Gancho: “Sua loja, seu Pix, zero comissão.”
3–15s Demonstração: o celular com a vitrine 4K e os pedidos entrando.
15–25s Chamada: “Comece grátis agora em mynewstore.com.br.”

#delivery #lojaonline #pix #MYN #mynewstore`,
  },
];

const NICHOS = [
  "Hamburgueria",
  "Pizzaria",
  "Marmitaria",
  "Açaí",
  "Sushi",
  "Salão",
  "Barbearia",
  "Delivery",
];

export function CriativosOficiaisStudio({
  referralLink = "",
}: {
  referralLink?: string;
}) {
  const [quota, setQuota] = useState<Quota | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [nicho, setNicho] = useState("Hamburgueria");
  const [oferta, setOferta] = useState("R$ 150 hoje");
  const [formato, setFormato] = useState<"9:16" | "1:1">("9:16");
  const [gancho, setGancho] = useState("");
  const [busy, setBusy] = useState(false);
  const [buying, setBuying] = useState<5 | 10 | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [image, setImage] = useState("");

  async function loadQuota() {
    const res = await fetch("/api/ia/gerar-criativo");
    if (!res.ok) return;
    const data = (await res.json()) as Quota;
    setQuota(data);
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

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  }

  async function gerar() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ia/gerar-criativo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nicho,
          oferta,
          formato,
          gancho,
          link: referralLink,
        }),
      });
      const data = (await res.json()) as Quota & {
        error?: string;
        image?: string;
        code?: string;
      };
      if (!res.ok || !data.image) {
        if (data.gratisRestantes != null) setQuota(data);
        setError(data.error || "Não foi possível gerar a arte.");
        return;
      }
      setImage(data.image);
      setQuota(data);
    } catch {
      setError("Não foi possível gerar a arte.");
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

  function baixarGerada() {
    if (!image) return;
    const a = document.createElement("a");
    a.href = image;
    a.download = `myn-${nicho.toLowerCase()}-${formato.replace(":", "x")}.png`;
    a.click();
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">
          Galeria oficial
        </p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950">
          Pronta para baixar, grátis e ilimitada
        </h3>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {OFICIAIS.map((art) => (
          <article
            key={art.file}
            className="overflow-hidden rounded-[28px] border border-zinc-200 bg-white"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/criativos/${art.file}`}
              alt={art.title}
              className={`w-full bg-zinc-950 object-cover ${
                art.ratio === "9/16" ? "aspect-[9/16]" : "aspect-video"
              }`}
            />
            <div className="space-y-2 p-4">
              <h4 className="text-lg font-semibold text-zinc-950">{art.title}</h4>
              <a
                href={`/criativos/${art.file}`}
                download={art.file}
                className="flex w-full items-center justify-center rounded-full bg-zinc-950 px-4 py-3 text-sm font-semibold text-white"
              >
                ⬇️ Baixar Arte 4K (PNG)
              </a>
              <button
                type="button"
                onClick={() => void copy(art.file, art.copy)}
                className="w-full rounded-full border border-zinc-200 px-4 py-3 text-sm font-semibold text-zinc-800"
              >
                {copied === art.file
                  ? "Legenda copiada"
                  : "📋 Copiar Legenda & Roteiro"}
              </button>
            </div>
          </article>
        ))}
      </div>

      <div className="rounded-[28px] border border-zinc-200 bg-zinc-950 p-6 text-white sm:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-300">
          Estúdio oficial
        </p>
        <h3 className="mt-2 text-2xl font-semibold tracking-tight">
          Gerar arte 4K com IA
        </h3>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
          3 gerações grátis. Depois, R$ 2,00 por imagem.{" "}
          {quota
            ? `${quota.gratisRestantes} grátis restantes · ${quota.creditosPagos} créditos pagos.`
            : "Carregando sua cota."}
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-zinc-300">
            Nicho
            <select
              value={nicho}
              onChange={(e) => setNicho(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-white px-3 font-medium text-zinc-950"
            >
              {NICHOS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="text-sm text-zinc-300">
            Valor da oferta
            <input
              value={oferta}
              onChange={(e) => setOferta(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-white px-3 font-medium text-zinc-950"
            />
          </label>
          <label className="text-sm text-zinc-300">
            Formato
            <select
              value={formato}
              onChange={(e) => setFormato(e.target.value as "9:16" | "1:1")}
              className="mt-1.5 h-11 w-full rounded-xl border border-white/10 bg-white px-3 font-medium text-zinc-950"
            >
              <option value="9:16">9:16 Stories/TikTok</option>
              <option value="1:1">1:1 Feed/WhatsApp</option>
            </select>
          </label>
          <label className="text-sm text-zinc-300 sm:col-span-2">
            Descrição / gancho
            <textarea
              value={gancho}
              onChange={(e) => setGancho(e.target.value)}
              rows={3}
              placeholder="Ex.: Sua loja pronta em 2 minutos, sem comissão."
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-white px-3 py-2 font-medium text-zinc-950"
            />
          </label>
        </div>
        {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
        {notice ? <p className="mt-3 text-sm text-emerald-300">{notice}</p> : null}
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={busy || quota?.podeGerar === false}
            onClick={() => void gerar()}
            className="rounded-full bg-emerald-400 px-5 py-3 text-sm font-semibold text-zinc-950 disabled:opacity-50"
          >
            {busy ? "Gerando a arte…" : "Gerar arte 4K"}
          </button>
          <button
            type="button"
            disabled={buying != null}
            onClick={() => void comprar(5)}
            className="rounded-full border border-white/20 px-5 py-3 text-sm font-semibold"
          >
            {buying === 5 ? "Abrindo Stripe…" : "5 artes · R$ 10"}
          </button>
          <button
            type="button"
            disabled={buying != null}
            onClick={() => void comprar(10)}
            className="rounded-full border border-white/20 px-5 py-3 text-sm font-semibold"
          >
            {buying === 10 ? "Abrindo Stripe…" : "10 artes · R$ 20"}
          </button>
        </div>
        <p className="mt-3 text-xs text-zinc-500">R$ 2,00 por imagem extra.</p>
        {image ? (
          <div className="mt-6 max-w-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="Arte gerada" className="w-full rounded-2xl" />
            <button
              type="button"
              onClick={baixarGerada}
              className="mt-3 w-full rounded-full bg-white px-4 py-3 text-sm font-semibold text-zinc-950"
            >
              ⬇️ Baixar Arte 4K (PNG)
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

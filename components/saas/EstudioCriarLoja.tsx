"use client";

import { Copy, ExternalLink, Loader2, MessageCircle, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { vt } from "@/components/saas/VitrineShell";
import {
  VitrineRascunhoPreview,
  type VitrinePreview,
} from "@/components/saas/VitrineRascunhoPreview";

const NICHOS = [
  "Hamburgueria",
  "Pizzaria",
  "Açaí",
  "Sushi",
  "Marmitaria",
  "Salão & Beleza",
  "Barbearia",
];

type Mensagem = { papel: "afiliado" | "ia"; texto: string };

async function arquivoParaImagem(file: File): Promise<{ mediaType: string; data: string }> {
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
  const mediaType = data.slice(5, data.indexOf(";")) || "image/jpeg";
  return { mediaType, data: data.replace(/^data:[^;]+;base64,/, "") };
}

function itensDaVitrine(vitrine: VitrinePreview | null): number {
  return (vitrine?.categorias || []).reduce((total, cat) => total + cat.produtos.length, 0);
}

export function EstudioCriarLoja() {
  const [nicho, setNicho] = useState(NICHOS[0]);
  const [cidade, setCidade] = useState("");
  const [valor, setValor] = useState("300");
  const [texto, setTexto] = useState("");
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [status, setStatus] = useState("rascunho");
  const [vitrine, setVitrine] = useState<VitrinePreview | null>(null);
  const [restantes, setRestantes] = useState<number | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [stripeAviso, setStripeAviso] = useState<string | null>(null);
  const [chaveAtiva, setChaveAtiva] = useState<boolean | null>(null);

  const link =
    id && (status === "pronta_para_cliente" || status === "ativa")
      ? `https://www.mynewstore.com.br/ativar-loja/${id}`
      : "";

  useEffect(() => {
    void fetch("/api/afiliados/gemini-key")
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { ativa?: boolean };
        setChaveAtiva(Boolean(data.ativa));
      })
      .catch(() => setChaveAtiva(false));
  }, []);

  async function enviar() {
    setEnviando(true);
    setErro(null);
    const pedido = texto.trim();
    try {
      const imagens = [];
      for (const file of arquivos.slice(0, 4)) imagens.push(await arquivoParaImagem(file));
      const res = await fetch("/api/afiliado/estudio-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          nicho,
          cidade,
          valor: Number(valor.replace(",", ".")),
          texto: pedido,
          imagens,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        id?: string;
        status?: string;
        vitrine?: VitrinePreview;
        restantes?: number;
        precisaChave?: boolean;
      };
      if (!res.ok) {
        if (data.precisaChave) setChaveAtiva(false);
        throw new Error(data.error || "O Gemini não respondeu.");
      }
      const pronta = data.vitrine || null;
      const quantidade = itensDaVitrine(pronta);
      setId(data.id || null);
      setStatus(data.status || "rascunho");
      setVitrine(pronta);
      setRestantes(typeof data.restantes === "number" ? data.restantes : null);
      setMensagens((atual) => [
        ...atual,
        { papel: "afiliado", texto: pedido || "Fotos do cardápio anexadas." },
        {
          papel: "ia",
          texto: quantidade
            ? `Vitrine atualizada com ${quantidade} item(ns). Peça outro ajuste ou aplique o acabamento.`
            : "Li o pedido. Se faltar item, mande outra foto ou descreva o que faltou.",
        },
      ]);
      setTexto("");
      setArquivos([]);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao criar a loja.");
    } finally {
      setEnviando(false);
    }
  }

  async function finalizar() {
    if (!id) return;
    setFinalizando(true);
    setErro(null);
    try {
      const res = await fetch("/api/afiliado/finalizar-vitrine-claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, cidade }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        status?: string;
        vitrine?: VitrinePreview;
        restantes?: number;
      };
      if (!res.ok) throw new Error(data.error || "O acabamento não ficou pronto.");
      setStatus(data.status || "pronta_para_cliente");
      setVitrine(data.vitrine || null);
      setRestantes(typeof data.restantes === "number" ? data.restantes : null);
      setMensagens((atual) => [
        ...atual,
        { papel: "ia", texto: "Acabamento aplicado. O link do lojista está pronto para enviar." },
      ]);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha no acabamento.");
    } finally {
      setFinalizando(false);
    }
  }

  async function copiar() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  }

  function whatsapp() {
    if (!link || !vitrine?.nome) return;
    const msg = `Oi! Montei o site da ${vitrine.nome}. Dá uma olhada e publique quando quiser: ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  }

  async function conectarStripe() {
    setStripeAviso(null);
    const res = await fetch("/api/afiliado/stripe-connect", { method: "POST" });
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok) {
      setStripeAviso(data.error || "Não foi possível conectar o Stripe.");
      return;
    }
    if (data.url) window.location.href = data.url;
    else setStripeAviso("Conta Stripe registrada. Conclua o cadastro quando o link abrir.");
  }

  return (
    <section className="space-y-4">
      <div className={vt.card}>
        <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-zinc-500">
          <Sparkles className="size-3.5" strokeWidth={1.5} aria-hidden />
          Estúdio IA — Criar Site para Cliente
        </p>
        <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-zinc-950">
          Criar Loja com IA
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-zinc-600">
          O Gemini da sua chave gratuita lê o cardápio e monta a prévia. O acabamento profissional, com o link do lojista, usa o Claude e tem limite diário.
        </p>
        {chaveAtiva === false ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-[14px] font-semibold text-amber-950">
              Ative o Gemini grátis em 1 minuto
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-amber-900">
              Não precisa cadastrar cartão de crédito. Crie a chave no Google AI Studio e salve em Configurações de IA.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className={vt.btnDark}
              >
                <ExternalLink className="h-4 w-4" />
                Abrir Google AI Studio
              </a>
              <a href="/afiliados?aba=chave-gemini" className={vt.btnGhost}>
                Salvar minha chave
              </a>
            </div>
          </div>
        ) : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="block text-[13px] text-zinc-500">
            Valor de implantação (R$)
            <input
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              inputMode="decimal"
              className={`${vt.input} mt-1.5`}
            />
          </label>
          <label className="block text-[13px] text-zinc-500">
            Nicho
            <select
              value={nicho}
              onChange={(e) => setNicho(e.target.value)}
              className={`${vt.input} mt-1.5 bg-white`}
            >
              {NICHOS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="block text-[13px] text-zinc-500">
            Cidade
            <input
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Campinas, SP"
              className={`${vt.input} mt-1.5`}
            />
          </label>
        </div>
        <p className="mt-2 text-[12px] text-zinc-500">
          Mínimo R$ 150. Padrão R$ 300. Mensalidade do lojista: R$ 70 após 30 dias.
        </p>
        <button type="button" onClick={() => void conectarStripe()} className={`${vt.btnGhost} mt-3`}>
          Conectar Stripe para receber R$ 20/mês
        </button>
        {stripeAviso ? <p className="mt-2 text-[13px] text-amber-800">{stripeAviso}</p> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${vt.card} space-y-3`}>
          {mensagens.length > 0 ? (
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {mensagens.map((msg, index) => (
                <p
                  key={`${msg.papel}-${index}`}
                  className={`rounded-2xl px-4 py-3 text-[14px] leading-relaxed ${
                    msg.papel === "afiliado"
                      ? "bg-zinc-950 text-white"
                      : "bg-[#FAFAFA] text-zinc-700"
                  }`}
                >
                  {msg.texto}
                </p>
              ))}
            </div>
          ) : null}
          <label className="block text-[13px] text-zinc-500">
            Conversa
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={5}
              placeholder="Hamburgueria artesanal, tema escuro e dourado"
              className="mt-1.5 w-full rounded-xl border border-zinc-200 px-4 py-3 text-[15px] text-zinc-900 outline-none focus:border-zinc-400"
            />
          </label>
          <label className="block text-[13px] text-zinc-500">
            Fotos do cardápio ou tabela de preços
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="mt-1.5 block w-full text-[13px]"
              onChange={(e) => setArquivos(Array.from(e.target.files || []).slice(0, 4))}
            />
          </label>
          {arquivos.length > 0 ? (
            <p className="text-[12px] text-zinc-500">{arquivos.length} imagem(ns) pronta(s).</p>
          ) : null}
          <button
            type="button"
            onClick={() => void enviar()}
            disabled={enviando || chaveAtiva === false || (texto.trim().length < 2 && arquivos.length === 0)}
            className={`${vt.btnDark} w-full sm:w-auto`}
          >
            {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Ler cardápio com Gemini
          </button>
          <button
            type="button"
            onClick={() => void finalizar()}
            disabled={finalizando || !id || itensDaVitrine(vitrine) === 0}
            className={`${vt.btnDark} h-auto min-h-11 w-full whitespace-normal px-4 py-3 text-center`}
          >
            {finalizando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Aplicar Acabamento Profissional & Gerar Link do Cliente
          </button>
          <p className="text-[12px] text-zinc-500">
            {restantes !== null
              ? `${restantes} acabamentos com Claude restantes hoje (máximo 10).`
              : "O chat no Gemini é ilimitado na sua chave. O Claude entra só no acabamento, até 10 vezes por dia."}
          </p>
          {erro ? (
            <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-700">
              {erro}
            </p>
          ) : null}
          {link ? (
            <div className="rounded-2xl border border-zinc-200 bg-[#FAFAFA] p-4">
              <p className="text-[13px] font-semibold text-zinc-950">Link para o lojista fechar</p>
              <p className="mt-1 break-all text-[12px] text-zinc-600">{link}</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button type="button" onClick={() => void copiar()} className={vt.btnGhost}>
                  <Copy className="h-4 w-4" />
                  {copiado ? "Copiado" : "Copiar link"}
                </button>
                <button type="button" onClick={whatsapp} className={vt.btnDark}>
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </button>
              </div>
            </div>
          ) : null}
        </div>
        <VitrineRascunhoPreview vitrine={vitrine} />
      </div>
    </section>
  );
}

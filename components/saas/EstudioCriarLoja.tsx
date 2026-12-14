"use client";

import { Copy, Loader2, MessageCircle, Sparkles } from "lucide-react";
import { useState } from "react";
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

export function EstudioCriarLoja() {
  const [nicho, setNicho] = useState(NICHOS[0]);
  const [valor, setValor] = useState("300");
  const [texto, setTexto] = useState("");
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);
  const [vitrine, setVitrine] = useState<VitrinePreview | null>(null);
  const [restantes, setRestantes] = useState<number | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [stripeAviso, setStripeAviso] = useState<string | null>(null);

  const link = id ? `https://www.mynewstore.com.br/ativar-loja/${id}` : "";

  async function enviar() {
    setLoading(true);
    setErro(null);
    try {
      const imagens = [];
      for (const file of arquivos.slice(0, 4)) imagens.push(await arquivoParaImagem(file));
      const res = await fetch("/api/afiliado/criar-loja-claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          nicho,
          valor: Number(valor.replace(",", ".")),
          texto,
          imagens,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        id?: string;
        vitrine?: VitrinePreview;
        restantes?: number;
      };
      if (!res.ok) throw new Error(data.error || "O Claude não respondeu.");
      setId(data.id || null);
      setVitrine(data.vitrine || null);
      setRestantes(typeof data.restantes === "number" ? data.restantes : null);
      setTexto("");
      setArquivos([]);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falha ao criar a loja.");
    } finally {
      setLoading(false);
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
    const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string; simulado?: boolean };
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
          Defina o valor da implantação, descreva a loja e anexe o cardápio. O Claude monta a vitrine e você manda o link para o lojista fechar.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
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
        </div>
        <p className="mt-2 text-[12px] text-zinc-500">Mínimo R$ 150. Padrão R$ 300. Mensalidade do lojista: R$ 70 após 30 dias.</p>
        <button type="button" onClick={() => void conectarStripe()} className={`${vt.btnGhost} mt-3`}>
          Conectar Stripe para receber R$ 20/mês
        </button>
        {stripeAviso ? <p className="mt-2 text-[13px] text-amber-800">{stripeAviso}</p> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={`${vt.card} space-y-3`}>
          <label className="block text-[13px] text-zinc-500">
            Conversa
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={5}
              placeholder="Crie uma hamburgueria artesanal estilo premium com cores preto e dourado"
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
            disabled={loading || (texto.trim().length < 2 && arquivos.length === 0)}
            className={`${vt.btnDark} w-full sm:w-auto`}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Montar vitrine com Claude
          </button>
          {restantes !== null ? (
            <p className="text-[12px] text-zinc-500">{restantes} mensagens restantes hoje (máximo 30).</p>
          ) : null}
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
                  {copiado ? "Copiado" : "Gerar Link para o Lojista Fechar"}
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

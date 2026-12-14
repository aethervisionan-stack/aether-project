"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { vt } from "@/components/saas/VitrineShell";
import {
  VitrineRascunhoPreview,
  type VitrinePreview,
} from "@/components/saas/VitrineRascunhoPreview";

export function AtivarLojaClient(props: { id: string }) {
  const [vitrine, setVitrine] = useState<VitrinePreview | null>(null);
  const [valor, setValor] = useState(300);
  const [status, setStatus] = useState("");
  const [dominioPublicado, setDominioPublicado] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pagando, setPagando] = useState(false);
  const [whatsapp, setWhatsapp] = useState("");
  const [chavePix, setChavePix] = useState("");
  const [tipo, setTipo] = useState<"subdominio" | "proprio">("subdominio");
  const [endereco, setEndereco] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("pago") === "1") {
      setAviso("Pagamento recebido. A loja fica no ar em instantes.");
    }
    if (params.get("cancelado") === "1") {
      setErro("Pagamento cancelado. Você pode tentar de novo.");
    }
    void fetch(`/api/ativar-loja/${props.id}`)
      .then(async (res) => {
        const data = (await res.json()) as {
          error?: string;
          vitrine?: VitrinePreview;
          valor?: number;
          status?: string;
          dominio?: string;
        };
        if (!res.ok) throw new Error(data.error || "Proposta indisponível.");
        setVitrine(data.vitrine || null);
        setValor(Number(data.valor) || 300);
        setStatus(data.status || "");
        setDominioPublicado(data.dominio || "");
      })
      .catch((err: unknown) => {
        setErro(err instanceof Error ? err.message : "Proposta indisponível.");
      })
      .finally(() => setLoading(false));
  }, [props.id]);

  async function publicar() {
    setPagando(true);
    setErro(null);
    try {
      const res = await fetch("/api/checkout/ativar-loja-afiliado", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: props.id,
          whatsapp,
          chavePix,
          tipoDominio: tipo,
          endereco,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || "Não foi possível abrir o pagamento.");
      window.location.href = data.url;
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível abrir o pagamento.");
      setPagando(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-lg space-y-4 px-4 py-6 pb-28">
      <p className={vt.label}>M Y N</p>
      <h1 className="text-[26px] font-semibold tracking-tight text-zinc-950">
        Sua loja já está montada
      </h1>
      {aviso ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[14px] text-emerald-800">
          {aviso}
          {dominioPublicado ? ` Endereço: ${dominioPublicado}` : ""}
        </p>
      ) : null}
      {erro ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-700">
          {erro}
        </p>
      ) : null}
      <VitrineRascunhoPreview vitrine={vitrine} />
      {status === "ativa" ? null : (
        <div className={`${vt.card} space-y-3`}>
          <label className="block text-[13px] text-zinc-500">
            WhatsApp para pedidos e agendamentos
            <input
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              inputMode="tel"
              placeholder="11999999999"
              className={`${vt.input} mt-1.5`}
            />
          </label>
          <label className="block text-[13px] text-zinc-500">
            Chave Pix (você recebe 100% direto)
            <input
              value={chavePix}
              onChange={(e) => setChavePix(e.target.value)}
              className={`${vt.input} mt-1.5`}
            />
          </label>
          <fieldset className="space-y-2">
            <legend className="text-[13px] text-zinc-500">Endereço da loja</legend>
            <label className="flex min-h-11 items-center gap-2 text-[14px] text-zinc-900">
              <input type="radio" checked={tipo === "subdominio"} onChange={() => setTipo("subdominio")} />
              Subdomínio grátis
            </label>
            <label className="flex min-h-11 items-center gap-2 text-[14px] text-zinc-900">
              <input type="radio" checked={tipo === "proprio"} onChange={() => setTipo("proprio")} />
              Domínio próprio .com.br
            </label>
            <input
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder={tipo === "subdominio" ? "sualoja" : "sualoja.com.br"}
              className={vt.input}
            />
            {tipo === "subdominio" && endereco.trim() ? (
              <p className="text-[12px] text-zinc-500">{endereco.trim().toLowerCase()}.mynewstore.com.br</p>
            ) : null}
          </fieldset>
          <div className="rounded-2xl bg-[#FAFAFA] p-4 text-[14px] leading-relaxed text-zinc-800">
            <p>
              Implantação única hoje:{" "}
              <strong>
                {valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
              </strong>
            </p>
            <p className="mt-1">
              Mensalidade: <strong>R$ 0,00 hoje</strong> (30 dias grátis, depois R$ 70,00/mês no cartão, cancelamento livre).
            </p>
          </div>
          <button
            type="button"
            onClick={() => void publicar()}
            disabled={pagando}
            className={`${vt.btnDark} w-full`}
          >
            {pagando ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Publicar Minha Loja Agora
          </button>
        </div>
      )}
    </main>
  );
}

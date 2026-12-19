"use client";

import { Bot } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon3D } from "@/components/ui/Icon3D";

type Tom = "amigavel" | "direto";

type Resposta = {
  id: string;
  pergunta: string;
  resposta: string;
  em: string;
};

type Conexao = {
  conectado: boolean;
  ativo: boolean;
  tom: Tom;
  telefone: string;
  link: string;
  ultimas: Resposta[];
};

type SignupInfo = {
  phone_number_id?: string;
  waba_id?: string;
  event?: string;
};

type FbAuth = { authResponse?: { code?: string } };

declare global {
  interface Window {
    FB?: {
      init: (opts: {
        appId: string;
        cookie: boolean;
        xfbml: boolean;
        version: string;
      }) => void;
      login: (
        cb: (response: FbAuth) => void,
        opts: Record<string, unknown>,
      ) => void;
    };
  }
}

const APP_ID = process.env.NEXT_PUBLIC_META_APP_ID || "";
const CONFIG_ID = process.env.NEXT_PUBLIC_META_CONFIG_ID || "";

const PONTOS = [
  "1. Responde seus clientes 24h com seu cardápio real",
  "2. Envia o link 4K e fecha no Pix sem comissão",
  "3. Você continua usando seu WhatsApp Business normalmente no celular.",
];

const PERGUNTAS_RAPIDAS = [
  "Oi, qual o cardápio?",
  "Quero fazer um pedido",
  "Qual o horário de entrega?",
];

type Bolha = { de: "cliente" | "ia"; texto: string };

type Modelo = {
  id: string;
  name: string;
  status: string;
  language: string;
};

function sanitizarNomeModelo(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+/, "")
    .slice(0, 512);
}

function formatQuando(iso: string): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(time);
}

function waitForSignup(
  ref: { current: SignupInfo | null },
): Promise<SignupInfo | null> {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (ref.current?.phone_number_id || ref.current?.waba_id) {
        resolve(ref.current);
        return;
      }
      if (Date.now() - start > 2500) {
        resolve(ref.current);
        return;
      }
      window.setTimeout(tick, 80);
    };
    tick();
  });
}

export function WhatsappIaTab({
  siteId,
  storeName,
}: {
  siteId: string;
  storeName: string;
}) {
  const [conexao, setConexao] = useState<Conexao | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [destino, setDestino] = useState("");
  const [mensagem, setMensagem] = useState(
    "Olá! Seu pedido na Loja Teste 001 foi confirmado e já está em preparo.",
  );
  const [enviando, setEnviando] = useState(false);
  const [envio, setEnvio] = useState("");
  const [nomeModelo, setNomeModelo] = useState("pedido_confirmado_myn");
  const [textoModelo, setTextoModelo] = useState(
    "Olá! Recebemos seu pedido na nossa vitrine digital. Em breve sai para entrega!",
  );
  const [criando, setCriando] = useState(false);
  const [modeloAviso, setModeloAviso] = useState("");
  const [modelos, setModelos] = useState<Modelo[]>([]);
  const [listaPronta, setListaPronta] = useState(false);
  const [chat, setChat] = useState<Bolha[]>([]);
  const [rascunho, setRascunho] = useState("");
  const [simulando, setSimulando] = useState(false);
  const signupRef = useRef<SignupInfo | null>(null);

  const load = useCallback(async () => {
    const response = await fetch(
      `/api/whatsapp/conexao?siteId=${encodeURIComponent(siteId)}`,
      { cache: "no-store" },
    );
    const json = (await response.json().catch(() => ({}))) as {
      conexao?: Conexao;
      error?: string;
    };
    if (!response.ok) {
      setNotice(json.error || "Não foi possível ver o atendente agora.");
      return;
    }
    setConexao(json.conexao || null);
  }, [siteId]);

  const loadModelos = useCallback(async () => {
    const response = await fetch(
      `/api/whatsapp/criar-modelo?siteId=${encodeURIComponent(siteId)}`,
      { cache: "no-store" },
    );
    const json = (await response.json().catch(() => ({}))) as {
      modelos?: Modelo[];
      error?: string;
    };
    if (!response.ok) {
      const erro = json.error || "Não foi possível listar os modelos.";
      setListaPronta(false);
      setModeloAviso(
        /conecte o whatsapp/i.test(erro)
          ? "Não consegui listar os modelos agora. A loja continua conectada."
          : erro,
      );
      return;
    }
    setListaPronta(true);
    setModelos(json.modelos || []);
    setModeloAviso((atual) => (atual.startsWith("Modelo criado") ? atual : ""));
  }, [siteId]);

  useEffect(() => {
    let cancel = false;
    void load().finally(() => {
      if (!cancel) setLoading(false);
    });
    return () => {
      cancel = true;
    };
  }, [load]);

  useEffect(() => {
    if (!conexao?.conectado) return;
    const timer = window.setInterval(() => {
      void load();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [conexao?.conectado, load]);

  useEffect(() => {
    if (loading) return;
    void loadModelos();
  }, [loading, loadModelos]);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!String(event.origin || "").endsWith("facebook.com")) return;
      try {
        const data =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data?.type === "WA_EMBEDDED_SIGNUP") {
          const payload = (data.data || {}) as SignupInfo;
          signupRef.current = {
            ...payload,
            event: typeof data.event === "string" ? data.event : payload.event,
          };
        }
      } catch {
        /* evento de outro fluxo da Meta */
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function ensureSdk(): Promise<void> {
    if (!APP_ID) {
      return Promise.reject(
        new Error("A conexão em 1 clique ainda não está liberada."),
      );
    }
    if (window.FB) {
      window.FB.init({
        appId: APP_ID,
        cookie: true,
        xfbml: false,
        version: "v21.0",
      });
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const existing = document.getElementById("facebook-jssdk");
      const ready = () => {
        if (!window.FB) {
          reject(new Error("Não foi possível abrir a janela do WhatsApp."));
          return;
        }
        window.FB.init({
          appId: APP_ID,
          cookie: true,
          xfbml: false,
          version: "v21.0",
        });
        resolve();
      };
      if (existing) {
        existing.addEventListener("load", ready, { once: true });
        window.setTimeout(ready, 400);
        return;
      }
      const script = document.createElement("script");
      script.id = "facebook-jssdk";
      script.async = true;
      script.src = "https://connect.facebook.net/pt_BR/sdk.js";
      script.onload = ready;
      script.onerror = () =>
        reject(new Error("Não foi possível abrir a janela do WhatsApp."));
      document.body.appendChild(script);
    });
  }

  async function conectar() {
    setNotice("");
    setBusy(true);
    signupRef.current = null;
    try {
      await ensureSdk();
      if (!CONFIG_ID || !window.FB) {
        throw new Error("A conexão em 1 clique ainda não está liberada.");
      }
      const code = await new Promise<string>((resolve, reject) => {
        window.FB!.login(
          (response) => {
            const value = response.authResponse?.code || "";
            if (!value) {
              reject(new Error("A conexão foi cancelada. Pode tentar de novo."));
              return;
            }
            resolve(value);
          },
          {
            config_id: CONFIG_ID,
            response_type: "code",
            override_default_response_type: true,
            extras: {
              feature: "whatsapp_embedded_signup",
              featureType: "whatsapp_business_app_onboarding",
              version: "v4",
              sessionInfoVersion: "3",
            },
          },
        );
      });
      const info = await waitForSignup(signupRef);
      const response = await fetch("/api/whatsapp/conectar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          code,
          wabaId: info?.waba_id || "",
          phoneNumberId: info?.phone_number_id || "",
          featureType:
            info?.event === "FINISH"
              ? "whatsapp_embedded_signup"
              : "whatsapp_business_app_onboarding",
        }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        conexao?: Conexao;
        error?: string;
      };
      if (!response.ok || !json.conexao) {
        throw new Error(json.error || "Não foi possível conectar o WhatsApp.");
      }
      setConexao(json.conexao);
      setNotice("WhatsApp conectado. O atendente já pode responder.");
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Não foi possível conectar o WhatsApp.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function enviarMensagem() {
    setEnviando(true);
    setEnvio("");
    try {
      const response = await fetch("/api/whatsapp/enviar-teste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, to: destino, body: mensagem }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        id?: string;
        status?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(json.error || "A Meta não enviou a mensagem.");
      setEnvio(
        json.id
          ? `Mensagem enviada. Status: ${json.status || "sent"}. ID: ${json.id}`
          : `Mensagem enviada. Status: ${json.status || "sent"}.`,
      );
    } catch (err) {
      setEnvio(err instanceof Error ? err.message : "Não foi possível enviar a mensagem.");
    } finally {
      setEnviando(false);
    }
  }

  async function criarModelo() {
    setCriando(true);
    setModeloAviso("");
    try {
      const response = await fetch("/api/whatsapp/criar-modelo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId,
          name: sanitizarNomeModelo(nomeModelo).replace(/_+$/g, ""),
          text: textoModelo,
        }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        id?: string;
        status?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(json.error || "A Meta não criou o modelo.");
      await loadModelos();
      setModeloAviso(
        `Modelo criado. Status: ${json.status || "PENDING"}${json.id ? `. ID: ${json.id}` : ""}.`,
      );
    } catch (err) {
      setModeloAviso(err instanceof Error ? err.message : "Não foi possível criar o modelo.");
    } finally {
      setCriando(false);
    }
  }

  async function simular(texto: string) {
    const mensagemLivre = texto.trim();
    if (!mensagemLivre || simulando) return;
    const history = chat.map((bolha) => ({
      role: bolha.de === "ia" ? "assistant" : "user",
      text: bolha.texto,
    }));
    setChat((atual) => [...atual, { de: "cliente", texto: mensagemLivre }]);
    setRascunho("");
    setSimulando(true);
    try {
      const response = await fetch("/api/whatsapp/simular-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, message: mensagemLivre, history }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
      };
      if (!response.ok || !json.reply) {
        throw new Error(json.error || "O atendente não respondeu agora.");
      }
      setChat((atual) => [...atual, { de: "ia", texto: json.reply || "" }]);
    } catch (err) {
      setChat((atual) => [
        ...atual,
        {
          de: "ia",
          texto: err instanceof Error ? err.message : "O atendente não respondeu agora.",
        },
      ]);
    } finally {
      setSimulando(false);
    }
  }

  async function salvar(patch: { ativo?: boolean; tom?: Tom }) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/whatsapp/conexao", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId, ...patch }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        conexao?: Conexao;
        error?: string;
      };
      if (!response.ok || !json.conexao) {
        throw new Error(json.error || "Não foi possível salvar.");
      }
      setConexao(json.conexao);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="rounded-3xl border border-zinc-200 bg-white p-5 text-sm text-zinc-500">
        Carregando o atendente…
      </section>
    );
  }

  return (
    <section className="min-w-0 space-y-4">
      <div className="rounded-3xl border border-zinc-200 bg-white p-4 sm:p-6">
        <h2 className="inline-flex items-center gap-2 text-[18px] font-semibold tracking-tight text-zinc-950">
          <Icon3D icon={Bot} variant="emerald" />
          WhatsApp IA
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-600">
          O atendente da {storeName} responde no seu WhatsApp e manda o cliente
          fechar o pedido na vitrine.
        </p>

        <div className="mt-4 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex w-fit max-w-full items-center rounded-full bg-emerald-50 px-3 py-1.5 text-[13px] font-semibold text-emerald-800">
              Atendente IA Pronto para Teste
            </span>
            {conexao?.conectado ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void salvar({ ativo: !conexao.ativo })}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-zinc-200 px-4 text-[13px] font-semibold text-zinc-950 disabled:opacity-60"
              >
                {conexao.ativo ? "Pausar robô" : "Ativar robô"}
              </button>
            ) : null}
          </div>
          {!conexao?.conectado ? (
            <ul className="space-y-2">
              {PONTOS.map((ponto) => (
                <li
                  key={ponto}
                  className="rounded-2xl bg-[#F5F5F7] px-3 py-3 text-[14px] leading-snug text-zinc-800"
                >
                  {ponto}
                </li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void conectar()}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-emerald-600 px-4 text-center text-[15px] font-semibold leading-tight text-white disabled:opacity-60"
          >
            {busy ? "Abrindo o WhatsApp…" : "Conectar Meu WhatsApp Próprio em 1 Clique"}
          </button>
          {conexao?.conectado ? (
            <>
            {conexao.telefone ? (
              <p className="text-[13px] text-zinc-600">
                Número ligado: {conexao.telefone}
              </p>
            ) : null}
            <div>
              <p className="text-[12px] font-medium text-zinc-500">Estilo da conversa</p>
              <div className="mt-2 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                {(
                  [
                    ["amigavel", "Simpático & Ágil"],
                    ["direto", "Direto & Objetivo"],
                  ] as const
                ).map(([id, label]) => {
                  const active = conexao.tom === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={busy}
                      onClick={() => void salvar({ tom: id })}
                      className={`min-h-11 rounded-2xl px-3 text-[13px] font-semibold ${
                        active
                          ? "bg-zinc-950 text-white"
                          : "border border-zinc-200 bg-white text-zinc-950"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
            </>
          ) : null}
        </div>

        {notice ? (
          <p className="mt-3 text-[13px] leading-relaxed text-zinc-700">{notice}</p>
        ) : null}
      </div>

      <div className="rounded-3xl border border-zinc-200 bg-white p-4 sm:p-6">
        <h3 className="text-[15px] font-semibold text-zinc-950">
          Testar Atendente IA ao Vivo (Simulador Interativo)
        </h3>
        <p className="mt-1 text-[13px] leading-relaxed text-zinc-600">
          A resposta usa o cardápio real da {storeName} e o link da loja.
        </p>
        <div className="mt-3 flex flex-col gap-2">
          {PERGUNTAS_RAPIDAS.map((pergunta) => (
            <button
              key={pergunta}
              type="button"
              disabled={simulando}
              onClick={() => void simular(pergunta)}
              className="min-h-11 rounded-2xl border border-zinc-200 px-3 text-left text-[13px] font-semibold text-zinc-950 disabled:opacity-60"
            >
              {pergunta}
            </button>
          ))}
        </div>
        <div className="mt-3 max-h-80 space-y-2 overflow-y-auto">
          {chat.length === 0 ? (
            <p className="text-[13px] leading-relaxed text-zinc-500">
              Escolha uma pergunta ou escreva a sua. A resposta aparece aqui.
            </p>
          ) : (
            chat.map((bolha, index) => (
              <p
                key={`${bolha.de}-${index}`}
                className={`whitespace-pre-wrap break-words rounded-2xl px-3 py-3 text-[13px] leading-relaxed ${
                  bolha.de === "cliente"
                    ? "ml-8 bg-zinc-950 text-white"
                    : "mr-8 bg-[#F5F5F7] text-zinc-950"
                }`}
              >
                {bolha.texto}
              </p>
            ))
          )}
          {simulando ? (
            <p className="text-[13px] text-zinc-500">O atendente está digitando…</p>
          ) : null}
        </div>
        <form
          className="mt-3 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void simular(rascunho);
          }}
        >
          <input
            value={rascunho}
            onChange={(event) => setRascunho(event.target.value)}
            placeholder="Escreva uma mensagem"
            className="min-h-12 w-full rounded-2xl border border-zinc-200 px-3 text-[14px] text-zinc-950 outline-none"
          />
          <button
            type="submit"
            disabled={simulando || !rascunho.trim()}
            className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-emerald-600 px-4 text-[14px] font-semibold text-white disabled:opacity-60"
          >
            Enviar
          </button>
        </form>
      </div>

      <div className="rounded-3xl border border-zinc-200 bg-white p-4 sm:p-6">
          <h3 className="text-[15px] font-semibold text-zinc-950">
            Enviar Mensagem pelo Painel (API Oficial)
          </h3>
          <label className="mt-3 block text-[12px] font-medium text-zinc-500">
            Número de destino
            <input
              value={destino}
              onChange={(event) => setDestino(event.target.value)}
              inputMode="numeric"
              placeholder="5514998062317"
              className="mt-1 w-full rounded-2xl border border-zinc-200 px-3 py-3 text-[14px] text-zinc-950 outline-none"
            />
          </label>
          <label className="mt-3 block text-[12px] font-medium text-zinc-500">
            Mensagem
            <textarea
              value={mensagem}
              onChange={(event) => setMensagem(event.target.value)}
              rows={3}
              className="mt-1 w-full rounded-2xl border border-zinc-200 px-3 py-3 text-[14px] text-zinc-950 outline-none"
            />
          </label>
          <button
            type="button"
            disabled={enviando}
            onClick={() => void enviarMensagem()}
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-emerald-600 px-4 text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {enviando ? "Enviando…" : "Enviar Mensagem Agora"}
          </button>
          {envio ? (
            <p className="mt-3 break-all rounded-2xl bg-emerald-50 px-3 py-3 text-[13px] leading-relaxed text-emerald-900">
              {envio}
            </p>
          ) : null}
        </div>

      <div className="rounded-3xl border border-zinc-200 bg-white p-4 sm:p-6">
          <h3 className="text-[15px] font-semibold text-zinc-950">
            Gerenciar & Criar Modelos de Mensagem (Templates)
          </h3>
          <label className="mt-3 block text-[12px] font-medium text-zinc-500">
            Nome do modelo
            <input
              value={nomeModelo}
              onChange={(event) => setNomeModelo(sanitizarNomeModelo(event.target.value))}
              className="mt-1 w-full rounded-2xl border border-zinc-200 px-3 py-3 text-[14px] text-zinc-950 outline-none"
            />
          </label>
          <label className="mt-3 block text-[12px] font-medium text-zinc-500">
            Texto do modelo
            <textarea
              value={textoModelo}
              onChange={(event) => setTextoModelo(event.target.value)}
              rows={3}
              className="mt-1 w-full rounded-2xl border border-zinc-200 px-3 py-3 text-[14px] text-zinc-950 outline-none"
            />
          </label>
          <button
            type="button"
            disabled={criando}
            onClick={() => void criarModelo()}
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-zinc-950 px-4 text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {criando ? "Criando…" : "Criar Modelo na Meta"}
          </button>
          {modeloAviso ? (
            <p className="mt-3 break-all text-[13px] leading-relaxed text-zinc-700">{modeloAviso}</p>
          ) : null}
          {listaPronta && modelos.length === 0 ? (
            <p className="mt-3 text-[13px] leading-relaxed text-zinc-500">
              Nenhum modelo listado ainda.
            </p>
          ) : listaPronta ? (
            <ul className="mt-3 space-y-2">
              {modelos.map((modelo) => (
                <li
                  key={modelo.id || modelo.name}
                  className="rounded-2xl bg-[#F5F5F7] px-3 py-3 text-[13px] text-zinc-800"
                >
                  <span className="font-semibold text-zinc-950">{modelo.name}</span>
                  {" · "}
                  {modelo.status || "PENDING"}
                  {modelo.language ? ` · ${modelo.language}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </div>

      {conexao?.conectado ? (
        <div className="rounded-3xl border border-zinc-200 bg-white p-4 sm:p-6">
          <h3 className="text-[15px] font-semibold text-zinc-950">
            Últimas respostas
          </h3>
          {conexao.ultimas.length === 0 ? (
            <p className="mt-2 text-[13px] leading-relaxed text-zinc-500">
              Ainda não houve perguntas. Quando um cliente escrever, a resposta
              aparece aqui.
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {conexao.ultimas.map((item) => (
                <li
                  key={item.id || item.em}
                  className="rounded-2xl bg-[#F5F5F7] px-3 py-3"
                >
                  <p className="text-[11px] font-medium text-zinc-500">
                    {formatQuando(item.em)}
                  </p>
                  <p className="mt-1 break-words text-[13px] text-zinc-800">
                    {item.pergunta}
                  </p>
                  <p className="mt-1 break-words text-[13px] font-medium text-zinc-950">
                    {item.resposta}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}

"use client";

import { useEffect, useState } from "react";
import { askStoreManager } from "@/components/MerchantVoiceAssistant";
import {
  getVoiceSettings,
  isManagerVoiceEnabled,
  listPortugueseVoices,
  setManagerVoiceEnabled,
  unlockBrowserAudio,
  setVoiceSettings,
  subscribeManagerVoice,
  testStoreOrderVoice,
  type ListedVoice,
  type VoiceRate,
  type VoiceSettings,
} from "@/lib/voice-announcer";

const PLAYBOOK = [
  {
    emoji: "🍳",
    title: "Operação Mãos Livres na Cozinha",
    body: "Deixe o aparelho no balcão: a sirene toca e a IA lê itens, adicionais e endereço assim que o pagamento cai.",
    button: 'Testar: "Como usar a voz na cozinha?"',
    prompt:
      "Como usar a voz na cozinha? Quero deixar o aparelho no balcão para a sirene tocar e a leitura de itens, adicionais e endereço assim que o pagamento cair.",
  },
  {
    emoji: "💰",
    title: "Auditoria de Lucro na Hora",
    body: "Pergunte o faturamento de hoje e o que deixou de pagar em comissão de app.",
    button: 'Testar: "Quanto vendi hoje e quanto economizei?"',
    prompt: "Quanto vendi hoje e quanto economizei?",
  },
  {
    emoji: "📲",
    title: "Texto Pronto para Bombar o Movimento",
    body: "A IA escreve uma mensagem curta para você colar no WhatsApp e puxar pedido hoje.",
    button: 'Testar: "Crie uma mensagem de WhatsApp para atrair pedidos hoje"',
    prompt: "Crie uma mensagem de WhatsApp para atrair pedidos hoje",
  },
  {
    emoji: "🔁",
    title: "Plano de Migração dos Apps",
    body: "Um roteiro direto para o cliente que pedia no app passar a pedir no seu site.",
    button: 'Testar: "Como convencer meus clientes dos apps a pedir no meu site?"',
    prompt: "Como convencer meus clientes dos apps a pedir no meu site?",
  },
] as const;

type Props = {
  storeName: string;
  city?: string;
  sampleItemName?: string;
  sampleItemPrice?: number;
};

export function GerenteVozGuide({
  storeName,
  city,
  sampleItemName,
  sampleItemPrice,
}: Props) {
  const [enabled, setEnabled] = useState(true);
  const [settings, setSettings] = useState<VoiceSettings>({
    voiceURI: "",
    rate: "normal",
    readExtras: true,
  });
  const [voices, setVoices] = useState<ListedVoice[]>([]);

  useEffect(() => {
    const sync = () => {
      setEnabled(isManagerVoiceEnabled());
      setSettings(getVoiceSettings());
    };
    const loadVoices = () => setVoices(listPortugueseVoices());
    sync();
    loadVoices();
    const unsub = subscribeManagerVoice(sync);
    window.speechSynthesis?.addEventListener("voiceschanged", loadVoices);
    window.speechSynthesis?.getVoices();
    return () => {
      unsub();
      window.speechSynthesis?.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  function setRate(rate: VoiceRate) {
    setSettings(setVoiceSettings({ rate }));
  }

  const itemName = sampleItemName?.trim() || `pedido da ${storeName || "loja"}`;
  const price =
    sampleItemPrice && sampleItemPrice > 0 ? sampleItemPrice : 42.9;

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-zinc-950 p-5 text-white shadow-[0_18px_50px_-28px_rgba(0,0,0,0.65)] sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/55">
          Cozinha
        </p>
        <h2 className="mt-1 text-[1.45rem] font-semibold leading-tight">
          🎙️ Gerente IA &amp; Voz na Cozinha
        </h2>
        <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-white/75">
          Estes ajustes ficam neste aparelho. A sirene e a leitura usam a voz
          em português que o celular ou o computador já têm.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
          <div>
            <p className="text-[14px] font-semibold">
              Anunciar pedidos pagos em voz alta automaticamente
            </p>
            <p className="mt-0.5 text-[12px] text-white/60">
              {enabled ? "Ativo neste aparelho" : "Pausado neste aparelho"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              unlockBrowserAudio();
              setManagerVoiceEnabled(!enabled);
            }}
            className={`inline-flex h-11 min-w-28 items-center justify-center rounded-full px-4 text-[13px] font-semibold ${
              enabled ? "bg-white text-zinc-950" : "bg-white/10 text-white"
            }`}
          >
            {enabled ? "Ativo" : "Pausado"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-[13px] font-medium text-white/80">
            Voz em português deste aparelho
            <select
              value={settings.voiceURI}
              onChange={(event) =>
                setSettings(setVoiceSettings({ voiceURI: event.target.value }))
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-white/15 bg-white px-3 text-[14px] font-medium text-zinc-950"
            >
              <option value="">Automática (melhor pt-BR)</option>
              {voices.map((voice) => (
                <option key={voice.id} value={voice.id}>
                  {voice.label}
                </option>
              ))}
            </select>
            {voices.length === 0 ? (
              <span className="mt-1 block text-[12px] font-normal text-white/55">
                O navegador ainda não listou uma voz. O teste usa a padrão do aparelho.
              </span>
            ) : null}
          </label>

          <div>
            <p className="text-[13px] font-medium text-white/80">Velocidade</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(
                [
                  ["normal", "Normal"],
                  ["fast", "Rápida"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRate(id)}
                  className={`h-11 rounded-xl text-[13px] font-semibold ${
                    settings.rate === id
                      ? "bg-white text-zinc-950"
                      : "border border-white/15 bg-white/5 text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="mt-4 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-[14px]">
          <input
            type="checkbox"
            className="mt-1 size-4 accent-white"
            checked={settings.readExtras}
            onChange={(event) =>
              setSettings(setVoiceSettings({ readExtras: event.target.checked }))
            }
          />
          <span>
            <span className="font-semibold">Ler adicionais e observações em voz alta</span>
            <span className="mt-0.5 block text-[12px] text-white/60">
              Inclui observação do pedido e o endereço quando for entrega.
            </span>
          </span>
        </label>

        <button
          type="button"
          onClick={() =>
            testStoreOrderVoice({
              customerName: "Ana Souza",
              items: [{ nome: itemName, qty: 1 }],
              total: price,
              payMethod: "pix",
              fulfillment: "delivery",
              notes: "Adicional de queijo. Sem cebola.",
              address: city?.trim()
                ? `Rua das Flores, 120, ${city.trim()}`
                : "Rua das Flores, 120, Centro",
            })
          }
          className="mt-5 inline-flex h-12 items-center rounded-full bg-white px-5 text-[14px] font-semibold text-zinc-950"
        >
          ▶️ Testar Voz de Pedido Agora
        </button>
        <p className="mt-2 text-[12px] text-white/55">
          Simula um pedido pago de {itemName}, no Pix, para entrega.
        </p>
      </section>

      <section>
        <h3 className="text-[1.15rem] font-semibold text-zinc-950">
          Como Usar a IA para Vender e Lucrar Mais
        </h3>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-zinc-600">
          Cada botão abre o Gerente IA e já envia o comando.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PLAYBOOK.map((card) => (
            <article
              key={card.title}
              className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-4"
            >
              <h4 className="text-[15px] font-semibold text-zinc-950">
                {card.emoji} {card.title}
              </h4>
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-zinc-600">
                {card.body}
              </p>
              <button
                type="button"
                onClick={() => askStoreManager(card.prompt)}
                className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-zinc-950 px-4 py-2 text-left text-[13px] font-semibold text-white"
              >
                {card.button}
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

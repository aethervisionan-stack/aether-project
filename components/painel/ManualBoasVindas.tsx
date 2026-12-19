"use client";

import { BookOpen } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Icon3D } from "@/components/ui/Icon3D";

export type ManualShortcutTab =
  | "edicao"
  | "logistica"
  | "operacao"
  | "motoboy"
  | "whatsapp";

const CHECKLIST: { id: string; label: string; tab?: ManualShortcutTab }[] = [
  {
    id: "cardapio",
    label: "Conferir ou importar seu cardápio por print/foto com IA",
    tab: "edicao",
  },
  {
    id: "pagamentos",
    label: "Conectar recebimentos (Pix Automático / Cartão) e taxas de entrega",
    tab: "logistica",
  },
  {
    id: "cozinha",
    label: "Testar a cozinha (Simular Pedido Real + Voz + Impressora 58/80mm)",
    tab: "operacao",
  },
  {
    id: "motoboy",
    label: "Cadastrar ou enviar o link do Portal do Entregador para seu(s) motoboy(s)",
    tab: "motoboy",
  },
  {
    id: "bio",
    label: "Colocar o link da loja na Bio do Instagram e no WhatsApp",
  },
];

const BLOCKS: {
  index: string;
  title: string;
  lead: string;
  steps: string[];
  action: string;
  tab: ManualShortcutTab;
}[] = [
  {
    index: "01",
    title: "Vitrine 4K & Cardápio por Print/PDF (Sem Baixar App)",
    lead: "O cliente pede direto pelo link da loja no navegador. Sem baixar aplicativo e sem pagar taxa de app.",
    steps: [
      "Mande o link da loja na bio do Instagram, no status e no WhatsApp.",
      "Suba print, foto ou PDF do cardápio: a IA monta os itens, preços e fotos sozinha.",
      "Imprima o QR Code nas sacolas para puxar o cliente do aplicativo para o seu site.",
      "O pedido entra na cozinha com itens, endereço e pagamento, sem comissão de marketplace.",
    ],
    action: "Abrir Cardápio & Vitrine →",
    tab: "edicao",
  },
  {
    index: "02",
    title: "Recebimentos Diretos (0% de Comissão MYN)",
    lead: "O dinheiro cai na sua conta. A MYN não fica com comissão do pedido.",
    steps: [
      "Ative a conta bancária (Stripe Connect) para o checkout gerar o QR Code Pix automático.",
      "O Pix confirma na hora e o pedido chega quitado. Também dá para aceitar Cartão.",
      "Configure o frete por bairro e, se quiser, o frete grátis a partir de um valor.",
      "Se o pagamento ainda não caiu, a entrega mostra o valor a cobrar na porta.",
    ],
    action: "Configurar Pagamentos & Frete →",
    tab: "logistica",
  },
  {
    index: "03",
    title: "Cozinha Ao Vivo, Locutor de Voz & Impressão 58/80mm",
    lead: "A cozinha ouve o pedido na hora, vê cada etapa e pode imprimir a comanda sozinha.",
    steps: [
      "No primeiro acesso, toque em Simular Pedido Real Agora para testar a Sirene e o Locutor de Voz.",
      "Toque na tela uma vez se o navegador bloquear o áudio.",
      "Ative Auto-imprimir ao aceitar pedido e escolha a bobina 58mm ou 80mm.",
      "Ande o pedido: Novo, Preparo, Entrega e Concluído.",
    ],
    action: "Ir para Pedidos & Testar Agora →",
    tab: "operacao",
  },
  {
    index: "04",
    title: "Portal do Entregador & Frota Multi-Motoboy",
    lead: "Cadastre quantos motoboys a loja tiver e deixe cada um pegar a corrida no celular.",
    steps: [
      "Na aba Motoboy, cadastre o entregador ou mande o link de convite com o PIN.",
      "O motoboy entra em /entregador, vê a Fila Aberta e toca em Pegar Essa Entrega.",
      "O pedido trava só para ele. Os outros motoboys deixam de ver aquela corrida.",
      "Ele abre Waze ou Google Maps em 1 toque. No fim do turno, o painel calcula o Acerto Pix de cada um.",
    ],
    action: "Gerenciar Motoboys & Entregas →",
    tab: "motoboy",
  },
  {
    index: "05",
    title: "Atendente IA 24h no WhatsApp, Cupons & Recompra VIP",
    lead: "O WhatsApp responde sozinho, o cliente sumido volta e o caixa mostra o que a loja economizou.",
    steps: [
      "O Atendente IA responde o cliente no WhatsApp a qualquer hora, com o cardápio da loja.",
      "Crie Cupons Relâmpago como VOLTA10 e SEXTOU para puxar pedido no dia fraco.",
      "Na Recompra VIP, chame quem sumiu há mais de 15 dias.",
      "No Fechamento de Caixa, confira o faturamento e quanto a loja economizou em taxas de aplicativo.",
    ],
    action: "Abrir WhatsApp IA & Recompra →",
    tab: "whatsapp",
  },
];

function checklistKey(siteId: string) {
  return `myn-manual-checklist:${siteId || "loja"}`;
}

function ManualChecklist({
  siteId,
  onOpenTab,
}: {
  siteId: string;
  onOpenTab?: (tab: ManualShortcutTab) => void;
}) {
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(checklistKey(siteId));
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, boolean>;
      if (parsed && typeof parsed === "object") setDone(parsed);
    } catch {
      /* o checklist recomeça nesta visita */
    }
  }, [siteId]);

  function toggle(id: string) {
    setDone((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(checklistKey(siteId), JSON.stringify(next));
      } catch {
        /* o progresso fica só nesta visita */
      }
      return next;
    });
  }

  const completed = CHECKLIST.filter((item) => done[item.id]).length;
  const progress = Math.round((completed / CHECKLIST.length) * 100);

  return (
    <section className="manual-card rounded-3xl border border-emerald-500/40 bg-zinc-950/80 p-4 sm:p-5">
      <h3 className="text-[1.05rem] font-semibold leading-snug text-white sm:text-[1.15rem]">
        Checklist Rápido: Deixe Sua Loja Pronta em 10 Minutos
      </h3>
      <p className="mt-2 text-[13px] font-medium text-zinc-300">
        {completed} de {CHECKLIST.length} prontos · {progress}%
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{ width: `${progress}%` }}
        />
      </div>
      <ul className="mt-4 space-y-2">
        {CHECKLIST.map((item) => (
          <li key={item.id}>
            <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 px-3 py-3">
              <input
                type="checkbox"
                checked={done[item.id] === true}
                onChange={() => toggle(item.id)}
                className="mt-1 size-4 shrink-0 accent-emerald-500"
                aria-label={item.label}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-medium leading-relaxed text-zinc-100">
                  {item.label}
                </p>
                {item.tab && onOpenTab ? (
                  <button
                    type="button"
                    onClick={() => onOpenTab(item.tab!)}
                    className="manual-print-hide mt-2 text-[12px] font-semibold text-emerald-400"
                  >
                    Abrir esta etapa →
                  </button>
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function GuideBody({
  onOpenTab,
}: {
  onOpenTab?: (tab: ManualShortcutTab) => void;
}) {
  return (
    <div className="space-y-4">
      {BLOCKS.map((block) => (
        <article
          key={block.index}
          className="manual-card rounded-3xl border border-emerald-500/40 bg-zinc-950/80 p-4 sm:p-5"
        >
          <p className="text-[12px] font-semibold tracking-[0.14em] text-emerald-400">
            {block.index}
          </p>
          <h3 className="mt-1 text-[1.05rem] font-semibold leading-snug text-white sm:text-[1.15rem]">
            {block.title}
          </h3>
          <p className="mt-2 text-[14px] font-medium leading-relaxed text-zinc-300">
            {block.lead}
          </p>
          <ol className="mt-3 space-y-2">
            {block.steps.map((step) => (
              <li
                key={step}
                className="flex gap-2 text-[14px] font-medium leading-relaxed text-zinc-100"
              >
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                <span className="min-w-0 break-words">{step}</span>
              </li>
            ))}
          </ol>
          {onOpenTab ? (
            <button
              type="button"
              onClick={() => onOpenTab(block.tab)}
              className="manual-print-hide mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#10B981] px-4 text-center text-[13px] font-semibold text-[#052E22] sm:w-auto"
            >
              {block.action}
            </button>
          ) : null}
        </article>
      ))}
    </div>
  );
}

const PRINT_CSS = `
  @media print {
    body * { visibility: hidden !important; }
    .manual-boas-vindas-print,
    .manual-boas-vindas-print * { visibility: visible !important; }
    .manual-boas-vindas-print {
      position: absolute !important;
      left: 0 !important;
      top: 0 !important;
      width: 100% !important;
      border: 0 !important;
      background: #fff !important;
      color: #111 !important;
      padding: 0 !important;
    }
    .manual-boas-vindas-print .manual-card {
      break-inside: avoid;
      background: #fff !important;
      color: #111 !important;
      border-color: #10B981 !important;
    }
    .manual-boas-vindas-print h2,
    .manual-boas-vindas-print h3,
    .manual-boas-vindas-print p,
    .manual-boas-vindas-print li,
    .manual-boas-vindas-print span {
      color: #111 !important;
    }
    .manual-boas-vindas-print .manual-kicker,
    .manual-boas-vindas-print .manual-card > p:first-child {
      color: #047857 !important;
    }
    .manual-print-hide { display: none !important; }
  }
`;

export function ManualBoasVindas({
  siteId = "",
  onOpenTab,
}: {
  siteId?: string;
  onOpenTab?: (tab: ManualShortcutTab) => void;
}) {
  const storageId = useMemo(() => siteId || "loja", [siteId]);
  return (
    <section className="manual-boas-vindas-print w-full min-w-0 max-w-[1440px] rounded-3xl border border-emerald-500/30 bg-[#09090B] p-4 text-white sm:p-6">
      <style>{PRINT_CSS}</style>
      <p className="manual-kicker text-[12px] font-semibold tracking-[0.14em] text-emerald-400 uppercase">
        Manual oficial
      </p>
      <h2 className="mt-1 inline-flex items-center gap-2 text-[1.25rem] font-semibold tracking-tight text-white sm:text-[1.45rem]">
        <Icon3D icon={BookOpen} variant="emerald" />
        Boas-vindas & operação da loja
      </h2>
      <p className="mt-2 max-w-2xl text-[14px] font-medium leading-relaxed text-zinc-300">
        Guia rápido de balcão: cardápio, recebimento, cozinha, motoboy e WhatsApp. Cada passo abre a aba certa do painel.
      </p>
      <button
        type="button"
        onClick={() => window.print()}
        className="manual-print-hide mt-4 inline-flex min-h-11 items-center rounded-full bg-[#10B981] px-4 text-[13px] font-semibold text-[#052E22]"
      >
        Imprimir / Salvar Guia
      </button>
      <div className="mt-5 space-y-4">
        <ManualChecklist siteId={storageId} onOpenTab={onOpenTab} />
        <GuideBody onOpenTab={onOpenTab} />
      </div>
    </section>
  );
}

export function ManualBoasVindasModal({
  open,
  onConfirm,
  siteId = "",
  onOpenTab,
}: {
  open: boolean;
  onConfirm: () => void;
  siteId?: string;
  onOpenTab?: (tab: ManualShortcutTab) => void;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-zinc-950/70 p-3 sm:items-center"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-boas-vindas-titulo"
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-emerald-500/40 bg-[#09090B] text-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <p className="text-[12px] font-semibold tracking-[0.14em] text-emerald-400 uppercase">
            Primeira vez na loja
          </p>
          <h2 id="manual-boas-vindas-titulo" className="mt-1 inline-flex items-center gap-2 text-[1.25rem] font-semibold text-white sm:text-[1.45rem]">
            <Icon3D icon={BookOpen} variant="emerald" />
            Bem-vindo à sua loja
          </h2>
          <p className="mt-2 text-[14px] font-medium leading-relaxed text-zinc-300">
            Em 10 minutos a loja fica pronta para vender, receber, tocar a cozinha e chamar o motoboy.
          </p>
          <div className="mt-5 space-y-4">
            <ManualChecklist siteId={siteId || "loja"} onOpenTab={onOpenTab} />
            <GuideBody onOpenTab={onOpenTab} />
          </div>
        </div>
        <div className="shrink-0 border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#10B981] px-4 text-center text-[14px] font-semibold text-[#052E22]"
          >
            Entendi! Começar a Operar Minha Loja
          </button>
        </div>
      </div>
    </div>
  );
}

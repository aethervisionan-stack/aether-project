"use client";

const BLOCKS: {
  index: string;
  title: string;
  lead: string;
  steps: string[];
}[] = [
  {
    index: "01",
    title: "Vitrine 4K & Pedido Sem App",
    lead: "O cliente pede no seu site. Sem baixar iFood, 99Food nem outro aplicativo.",
    steps: [
      "Mande o link oficial na bio do Instagram, no status e no WhatsApp.",
      "Quem busca o nome da loja no Google cai na vitrine da cidade.",
      "O cartão QR da sacola abre o cardápio quando a pessoa aponta a câmera.",
      "O pedido entra em Ao Vivo com os itens, o endereço e o pagamento.",
    ],
  },
  {
    index: "02",
    title: "Pix Direto na Conta (0% de Comissão)",
    lead: "O Pix da loja cai na sua conta. A MYN não fica com comissão desse pagamento.",
    steps: [
      "Cadastre a chave, o titular e a cidade em Logística & Pagamentos.",
      "No checkout o cliente vê o QR Code e pode copiar o código Pix.",
      "Pedido pago no Pix chega na esteira como quitado: o motoboy não cobra na porta.",
      "Se o Pix ainda não caiu, o despacho mostra o valor a cobrar na entrega.",
    ],
  },
  {
    index: "03",
    title: "Cozinha Ao Vivo & Gerente IA por Voz",
    lead: "A cozinha ouve o pedido na hora e acompanha cada etapa na aba Ao Vivo.",
    steps: [
      "Pedido novo dispara o aviso falado. Toque na tela uma vez se o navegador bloquear o áudio.",
      "Ande o status: Novo, Em Preparo, Saiu para Entrega e Concluído.",
      "Imprima a comanda 80mm para a cozinha não depender da tela.",
      "O Gerente, no canto, responde por voz sobre vendas, Pix e WhatsApp.",
    ],
  },
  {
    index: "04",
    title: "Despacho Rápido (🛵 Chamar Entregador)",
    lead: "Em cada pedido de entrega, um clique monta a rota e chama o motoboy da hora.",
    steps: [
      "Copie nome, WhatsApp, endereço e valor com Copiar Dados da Entrega.",
      "iFood Entrega Fácil abre o Gestor. Cole o endereço e pague só a corrida, sem comissão no pedido.",
      "Uber Flash / Uber Direct e 99 Entrega abrem o app da corrida avulsa.",
      "Salve o WhatsApp do motoboy fixo e envie a rota com o link do Google Maps.",
    ],
  },
  {
    index: "05",
    title: "Multiplicador de Lucros (🔁 Recompra VIP + Cartão QR + Métricas)",
    lead: "Quem já comprou volta pelo WhatsApp. Quem veio do app passa a pedir no seu site.",
    steps: [
      "Em Recompra VIP, filtre os sumidos há mais de 15 dias e mande o convite no WhatsApp.",
      "VIPs são quem já fez 3 ou mais pedidos. A receita recuperável usa o ticket médio da loja.",
      "Imprima o cartãozinho da sacola. O QR abre a loja oficial e tira o cliente do aplicativo.",
      "Métricas mostra o calendário do faturamento e a hora em que o dia vira.",
    ],
  },
];

function GuideBody() {
  return (
    <div className="space-y-4">
      {BLOCKS.map((block) => (
        <article
          key={block.index}
          className="manual-card rounded-3xl border border-emerald-500/40 bg-zinc-950/80 p-5"
        >
          <p className="text-[12px] font-semibold tracking-[0.14em] text-emerald-400">
            {block.index}
          </p>
          <h3 className="mt-1 text-[1.15rem] font-semibold text-white">{block.title}</h3>
          <p className="mt-2 text-[14px] font-medium leading-relaxed text-zinc-300">
            {block.lead}
          </p>
          <ol className="mt-3 space-y-2">
            {block.steps.map((step) => (
              <li key={step} className="flex gap-2 text-[14px] font-medium leading-relaxed text-zinc-100">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </article>
      ))}
    </div>
  );
}

export function ManualBoasVindas() {
  return (
    <section className="manual-boas-vindas-print rounded-3xl border border-emerald-500/30 bg-[#09090B] p-5 text-white sm:p-6">
      <style>{`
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
      `}</style>
      <p className="manual-kicker text-[12px] font-semibold tracking-[0.14em] text-emerald-400 uppercase">
        Manual oficial
      </p>
      <h2 className="mt-1 text-[1.45rem] font-semibold tracking-tight text-white">
        Boas-vindas & operação da loja
      </h2>
      <p className="mt-2 max-w-2xl text-[14px] font-medium leading-relaxed text-zinc-300">
        Cinco passos para vender no site próprio, receber no Pix, tocar a cozinha, chamar o motoboy e trazer o cliente de volta.
      </p>
      <button
        type="button"
        onClick={() => window.print()}
        className="manual-print-hide mt-4 inline-flex h-10 items-center rounded-full bg-[#10B981] px-4 text-[13px] font-semibold text-[#052E22]"
      >
        🖨️ Imprimir / Salvar Guia
      </button>
      <div className="mt-5">
        <GuideBody />
      </div>
    </section>
  );
}

export function ManualBoasVindasModal({
  open,
  onConfirm,
}: {
  open: boolean;
  onConfirm: () => void;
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
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
        <p className="text-[12px] font-semibold tracking-[0.14em] text-emerald-400 uppercase">
          Primeira vez na loja
        </p>
        <h2 id="manual-boas-vindas-titulo" className="mt-1 text-[1.45rem] font-semibold text-white">
          Bem-vindo à sua loja
        </h2>
        <p className="mt-2 text-[14px] font-medium leading-relaxed text-zinc-300">
          Este é o caminho do pedido, do Pix, da cozinha e da recompra. O mesmo guia fica na aba Manual de Boas-Vindas.
        </p>
        <div className="mt-5">
          <GuideBody />
        </div>
        </div>
        <div className="shrink-0 border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onConfirm}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#10B981] px-4 text-center text-[14px] font-semibold text-[#052E22]"
        >
          ✅ Entendi! Começar a Operar Minha Loja
        </button>
        </div>
      </div>
    </div>
  );
}

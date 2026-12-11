"use client";

import { useState } from "react";
import { HelpCircle } from "lucide-react";
import { VibrantIconBadge } from "@/components/VibrantIconBadge";
import { vt } from "@/components/saas/VitrineShell";

const FAQ_ITEMS = [
  {
    q: "Quanto tempo leva para criar minha loja ou agenda?",
    a: "Menos de 2 minutos. Você digita o nome do seu negócio e o nicho, e nossa IA já monta a vitrine completa em 4K com produtos, descrições e cores prontas para você divulgar no Instagram e WhatsApp.",
  },
  {
    q: "Pago alguma comissão ou taxa por pedido?",
    a: "Zero. Na M Y N você não paga comissão por venda nem por agendamento: o cliente paga via Pix ou Cartão direto na sua conta bancária, e você fica com 100% do valor de cada venda.",
  },
  {
    q: "Preciso abandonar o iFood ou 99Food para usar a M Y N?",
    a: "Não. Você mantém sua loja nos aplicativos para atrair clientes novos e usa nosso Plano Inteligente de Migração (cartãozinho na sacola + link da bio com desconto exclusivo) para trazer esses compradores recorrentes para o seu site próprio, onde você economiza os ~27% de taxa.",
  },
  {
    q: "Como meus clientes vão me encontrar fora dos aplicativos?",
    a: "Além de compartilhar o link direto na bio do Instagram, status e WhatsApp, sua loja já nasce configurada com SEO para aparecer nas buscas do Google da sua cidade — e você ainda conta com ferramentas de recompra para trazer o cliente de volta.",
  },
  {
    q: "Preciso ter conhecimento técnico ou computador?",
    a: "Nenhum. Todo o painel foi desenhado para ser usado direto pelo celular: você troca preços, altera fundos em 4K e ainda tira foto do prato ou procedimento para a nossa IA escrever o nome e a legenda automaticamente.",
  },
  {
    q: "Posso testar antes de decidir?",
    a: "Sim! Você pode abrir agora mesmo uma loja demonstração real do seu nicho aqui na página, editar fotos e textos ao vivo e ainda conta com 30 dias de garantia e carência na mensalidade ao ativar.",
  },
  {
    q: "Funciona bem no celular para mim e para meus clientes?",
    a: "Sim, 100% otimizado para celular. Seus clientes navegam, pedem no Pix ou agendam horário em segundos sem precisar baixar nenhum aplicativo, e você gerencia tudo na palma da mão.",
  },
] as const;

/** Interactive FAQ — above pricing plans (no plan prices here). */
export function HomeFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <section
      id="faq"
      aria-label="Perguntas frequentes"
      className={`${vt.section} scroll-mt-24 bg-white`}
    >
      <div className={`${vt.container} ${vt.sectionPad}`}>
        <div className="mx-auto max-w-3xl text-center">
          <span className={`${vt.glassBadge} group mx-auto`}>
            <VibrantIconBadge icon={HelpCircle} theme="sky" size="xs" />
            Perguntas Frequentes
          </span>
          <h2 className={`mt-4 ${vt.sectionHeading}`}>
            Dúvidas sobre a M Y N? Nós temos as respostas
          </h2>
          <p className={vt.sectionLead}>
            Respostas diretas às objeções que mais travam a decisão — sem preços
            aqui.
          </p>
        </div>

        <ul className="mx-auto mt-12 max-w-3xl space-y-3">
          {FAQ_ITEMS.map((item, index) => {
            const open = openIndex === index;
            return (
              <li key={item.q}>
                <div
                  className={`overflow-hidden rounded-3xl border border-zinc-200/80 bg-white transition duration-200 ${
                    open
                      ? "shadow-[0_8px_28px_-18px_rgba(24,24,27,0.28)]"
                      : "shadow-[0_1px_0_rgba(255,255,255,0.8)_inset]"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`faq-panel-${index}`}
                    id={`faq-trigger-${index}`}
                    onClick={() => setOpenIndex(open ? null : index)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
                  >
                    <span className="text-[15px] font-semibold tracking-tight text-zinc-900">
                      {item.q}
                    </span>
                    <span
                      aria-hidden
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full border border-zinc-200/80 bg-[#FAFAFA] text-[18px] font-medium leading-none text-zinc-700 transition duration-200 ${
                        open
                          ? "border-zinc-950 bg-zinc-950 text-white"
                          : ""
                      }`}
                    >
                      {open ? "×" : "+"}
                    </span>
                  </button>
                  <div
                    id={`faq-panel-${index}`}
                    role="region"
                    aria-labelledby={`faq-trigger-${index}`}
                    className={`grid transition-[grid-template-rows] duration-300 ease-out ${
                      open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="border-t border-zinc-200/80 px-5 pb-5 pt-3 text-[14px] leading-relaxed text-zinc-500 sm:px-6 sm:pb-6">
                        {item.a}
                      </p>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
